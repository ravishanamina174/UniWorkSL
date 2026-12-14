package lk.uniwork.reliability;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration(proxyBeanMethods=false)
class ResearchSettings {
    @Bean Caup caup(@Value("${reliability.hours:24}") int hours,@Value("${reliability.minimum:3}") int minimum) {
        return new Caup(hours,minimum);
    }
}

@Service
public class ReliabilityWorker {
    private final JdbcTemplate db;
    private final Caup model;
    private final TransactionTemplate tx;
    public ReliabilityWorker(JdbcTemplate db,Caup model,TransactionTemplate tx) {
        this.db=db; this.model=model; this.tx=tx;
    }

    @Scheduled(fixedDelay=60000,initialDelay=1000)
    public void reconcile() {
        db.update("""
            insert into reliability_queue(user_id)
            select user_id from reliability_assessments a where version<>?
            and not exists(select 1 from reliability_queue q where q.user_id=a.user_id)
            order by user_id limit 100 on conflict do nothing
            """,model.version());
    }

    @Scheduled(fixedDelayString="${reliability.poll-ms:3000}")
    public void drain() {
        for(int i=0;i<12;i++) {
            UUID[] current=new UUID[1];
            try {
                tx.executeWithoutResult(status->{
                    var jobs=db.queryForList("select user_id from reliability_queue where due_at<=now() order by due_at limit 1 for update skip locked",UUID.class);
                    if(jobs.isEmpty()) return;
                    current[0]=jobs.getFirst();
                    rebuild(current[0]);
                    db.update("delete from reliability_queue where user_id=?",current[0]);
                });
                if(current[0]==null) return;
            } catch(RuntimeException failure) {
                LoggerFactory.getLogger(getClass()).warn("Reliability refresh deferred ({})",failure.getClass().getSimpleName());
                if(current[0]==null) return;
                db.update("update reliability_queue set due_at=now()+interval '30 seconds' where user_id=?",current[0]);
            }
        }
    }

    private static Instant time(Timestamp value) { return value==null?null:value.toInstant(); }
    private record Row(UUID task,String role,Caup.Contribution value) {}
    private void rebuild(UUID id) {
        var rows=db.query("""
            select c.task_id,c.student_user_id,coalesce(c.scheduled_at,k.scheduled_at) schedule,
              k.cancelled_at,k.execution_stage,d.responsibility,d.decision_id,
              e.student_reported_at,e.poster_response,h.outcome,h.decision_id review_id
            from task_commitments c left join task_cancellations k using(task_id)
            left join commitment_reviews r using(task_id)
            left join commitment_decisions d on d.task_id=c.task_id and d.revision=r.revision
            left join task_completion_evidence e on e.task_id=c.task_id
            left join lateral (select outcome,decision_id from completion_review_decisions
                where task_id=c.task_id order by created_at desc,decision_id desc limit 1) h on true
            where c.student_user_id=? or c.poster_user_id=?
            """,(rs,n)->{
                String role=id.equals(rs.getObject("student_user_id"))?"STUDENT":"TASK_POSTER";
                var facts=new Caup.Facts(time(rs.getTimestamp("schedule")),time(rs.getTimestamp("cancelled_at")),
                    rs.getString("execution_stage"),rs.getString("responsibility"),rs.getObject("decision_id",UUID.class),
                    rs.getTimestamp("student_reported_at")!=null,rs.getString("poster_response"),rs.getString("outcome"),
                    rs.getObject("review_id",UUID.class));
                return new Row(rs.getObject("task_id",UUID.class),role,model.classify(role,facts));
            },id,id);
        if(!rows.isEmpty()) db.batchUpdate("""
            insert into reliability_evidence as a(user_id,task_id,participant_role,reason,s,f,u,source_id,version)
            values(?,?,?,?,?,?,?,?,?) on conflict(user_id,task_id) do update set
            reason=excluded.reason,s=excluded.s,f=excluded.f,u=excluded.u,source_id=excluded.source_id,
            version=excluded.version,revision=a.revision+1,changed_at=clock_timestamp()
            where (a.reason,a.s,a.f,a.u,a.source_id,a.version) is distinct from
            (excluded.reason,excluded.s,excluded.f,excluded.u,excluded.source_id,excluded.version)
            """,rows,100,(ps,row)->{
                var v=row.value();
                ps.setObject(1,id); ps.setObject(2,row.task()); ps.setString(3,row.role()); ps.setString(4,v.reason());
                ps.setDouble(5,v.s()); ps.setDouble(6,v.f()); ps.setDouble(7,v.u());
                ps.setObject(8,v.source()); ps.setString(9,model.version());
            });
        double s=0,f=0,u=0;
        int failures=0,unknown=0;
        for(var row:rows) {
            var v=row.value();
            s+=v.s(); f+=v.f(); u+=v.u();
            if(v.f()>0) failures++;
            if(v.u()>0) unknown++;
        }
        var result=model.calculate(s,f,u,failures);
        db.update("""
            insert into reliability_assessments as a(user_id,s,f,u,lower_bound,upper_bound,uncertainty,attributable,unresolved,status,version)
            values(?,?,?,?,?,?,?,?,?,?,?) on conflict(user_id) do update set
            s=excluded.s,f=excluded.f,u=excluded.u,lower_bound=excluded.lower_bound,upper_bound=excluded.upper_bound,
            uncertainty=excluded.uncertainty,attributable=excluded.attributable,unresolved=excluded.unresolved,
            status=excluded.status,version=excluded.version,calculated_at=clock_timestamp()
            where (a.s,a.f,a.u,a.attributable,a.unresolved,a.version) is distinct from
            (excluded.s,excluded.f,excluded.u,excluded.attributable,excluded.unresolved,excluded.version)
            """,id,s,f,u,result.low(),result.high(),result.uncertainty(),failures,unknown,result.status(),model.version());
    }
}
