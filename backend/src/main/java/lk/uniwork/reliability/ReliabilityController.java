package lk.uniwork.reliability;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;
import lk.uniwork.user.UserIdentityService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
public class ReliabilityController {
    private final JdbcTemplate db;
    private final UserIdentityService users;
    private final Caup model;
    private final boolean visible;
    public ReliabilityController(JdbcTemplate db,UserIdentityService users,Caup model,@Value("${reliability.visible:true}") boolean visible) {
        this.db=db; this.users=users; this.model=model; this.visible=visible;
    }
    public enum Scope { STUDENT, TASK, OFFER }
    public record Batch(@NotNull Scope scope,@NotEmpty @Size(max=200) List<@NotNull UUID> ids) {}
    public record Summary(String status,Double low,Double high) {}
    public record Change(UUID task,String reason,double s,double f,double u,UUID source,long revision,Instant changed,String version) {}
    public record Assessment(Instant calculated,String version,double s,double f,double u,Summary summary) {}
    public record Detail(Summary summary,int completed,int attributable,int unresolved,String version,Instant calculated,
                         List<Change> changes,List<Assessment> assessments) {}

    private Summary summary(boolean pending,String version,String status,double low,double high) {
        if(!visible) return new Summary("DISABLED",null,null);
        if(pending || version!=null&&!model.version().equals(version)) return new Summary("UPDATING",null,null);
        if(status==null || status.equals("BUILDING")) return new Summary("BUILDING",null,null);
        return new Summary(status,low,high);
    }

    @PostMapping("/reliability/summaries")
    public Map<UUID,Summary> summaries(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Batch batch) {
        boolean poster=batch.scope()==Scope.STUDENT;
        UUID me=(poster?users.requireTaskPoster(jwt.getSubject()):users.requireStudent(jwt.getSubject())).getId();
        String access=switch(batch.scope()) {
            case STUDENT -> """
                select user_id ref,user_id from uniwork_users p where role='STUDENT' and
                (exists(select 1 from student_professional_profiles where user_id=p.user_id and discoverable)
                or exists(select 1 from task_applications a join tasks t using(task_id) where a.student_user_id=p.user_id and t.poster_user_id=?)
                or exists(select 1 from direct_tasks where student_user_id=p.user_id and poster_user_id=?))
                """;
            case TASK -> """
                select task_id ref,poster_user_id user_id from tasks t where status='PUBLISHED'
                or exists(select 1 from task_applications a where a.task_id=t.task_id and a.student_user_id=?)
                """;
            case OFFER -> "select direct_task_id ref,poster_user_id user_id from direct_tasks where student_user_id=?";
        };
        var args=new ArrayList<Object>(); args.add(me); if(poster) args.add(me); args.addAll(batch.ids());
        Map<UUID,Summary> result=new HashMap<>();
        db.query("select ref,q.user_id is not null,a.version,a.status,a.lower_bound,a.upper_bound from ("+access+
            ") p left join reliability_assessments a using(user_id) left join reliability_queue q using(user_id) where ref in ("+
            String.join(",",Collections.nCopies(batch.ids().size(),"?"))+")",rs->{
                result.put(rs.getObject(1,UUID.class),summary(rs.getBoolean(2),rs.getString(3),rs.getString(4),rs.getDouble(5),rs.getDouble(6)));
            },args.toArray());
        return result;
    }

    @GetMapping("/reliability/me")
    public Detail own(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="0") int page) {
        return detail(users.requireKnownUser(jwt.getSubject()).getId(),page,false);
    }
    @GetMapping("/admin/reliability/{id}")
    public Detail admin(@PathVariable UUID id,@RequestParam(defaultValue="0") int page) {
        return detail(id,page,true);
    }
    private Detail detail(UUID id,int page,boolean admin) {
        long offset=Math.max(0L,page)*20;
        var rows=db.query("""
            select q.user_id is not null,a.version,a.status,a.lower_bound,a.upper_bound,a.s,a.attributable,a.unresolved,a.calculated_at
            from uniwork_users p left join reliability_assessments a using(user_id) left join reliability_queue q using(user_id)
            where p.user_id=?
            """,(rs,n)->{
                var value=summary(rs.getBoolean(1),rs.getString(2),rs.getString(3),rs.getDouble(4),rs.getDouble(5));
                boolean ready=visible&&!value.status().equals("UPDATING");
                return new Detail(value,ready?rs.getInt(6):0,ready?rs.getInt(7):0,ready?rs.getInt(8):0,model.version(),
                    ready&&rs.getTimestamp(9)!=null?rs.getTimestamp(9).toInstant():null,List.of(),List.of());
            },id);
        if(rows.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);
        var info=rows.getFirst();
        if(!visible || info.summary().status().equals("UPDATING")) return info;
        var changes=db.query("""
            select snapshot->>'task_id',snapshot->>'reason',snapshot->>'s',snapshot->>'f',snapshot->>'u',
            snapshot->>'source_id',snapshot->>'revision',(snapshot->>'changed_at')::timestamptz,snapshot->>'version'
            from reliability_history where user_id=? and kind='evidence' order by id desc limit 20 offset ?
            """,(rs,n)->new Change(UUID.fromString(rs.getString(1)),rs.getString(2),rs.getDouble(3),rs.getDouble(4),rs.getDouble(5),
                rs.getString(6)==null?null:UUID.fromString(rs.getString(6)),rs.getLong(7),rs.getTimestamp(8).toInstant(),rs.getString(9)),id,offset);
        List<Assessment> history=admin?db.query("""
            select (snapshot->>'calculated_at')::timestamptz,snapshot->>'version',
                   snapshot->>'s',snapshot->>'f',snapshot->>'u',snapshot->>'status',
                   snapshot->>'lower_bound',snapshot->>'upper_bound'
            from reliability_history where user_id=? and kind='assessment' order by id desc limit 20 offset ?
            """,(rs,n)->new Assessment(rs.getTimestamp(1).toInstant(),rs.getString(2),rs.getDouble(3),
                rs.getDouble(4),rs.getDouble(5),summary(false,null,rs.getString(6),rs.getDouble(7),rs.getDouble(8))),
                id,offset):List.of();
        return new Detail(info.summary(),info.completed(),info.attributable(),info.unresolved(),info.version(),info.calculated(),changes,history);
    }
}
