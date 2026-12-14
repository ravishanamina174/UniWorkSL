package lk.uniwork.reliability;

import java.util.*;
import java.util.concurrent.*;
import lk.uniwork.user.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

// Dedicated disposable V26 database only. Exercises actual commits, including deferred V25 triggers.
@EnabledIfEnvironmentVariable(named="UNIWORK_RELIABILITY_TEST_DB_URL",matches=".+")
class ReliabilityDatabaseTest {
    @Test void concurrentRefreshAndCorrection() throws Exception {
        var ds=new DriverManagerDataSource(System.getenv("UNIWORK_RELIABILITY_TEST_DB_URL"),"uniwork_test","");
        var db=new JdbcTemplate(ds);
        var tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
        var model=new Caup(24,3);
        var worker=new ReliabilityWorker(db,model,tx);
        var poster=new UniWorkUser("poster",UserRole.TASK_POSTER);
        var student=new UniWorkUser("student",UserRole.STUDENT);
        UUID p=poster.getId(),s=student.getId();
        db.update("insert into uniwork_users(user_id,clerk_user_id,role) values(?,?,'TASK_POSTER'),(?,?,'STUDENT')",p,p.toString(),s,s.toString());
        var users=mock(UserIdentityService.class);
        when(users.requireTaskPoster("poster")).thenReturn(poster);
        var api=new ReliabilityController(db,users,model,true);
        var jwt=Jwt.withTokenValue("fixture").header("alg","test").subject("poster").build();
        var request=new ReliabilityController.Batch(ReliabilityController.Scope.STUDENT,List.of(s));
        assertTrue(api.summaries(jwt,request).isEmpty());
        List<UUID> cancelled=new ArrayList<>();
        for(int i=0;i<10;i++) {
            UUID t=UUID.randomUUID(),a=UUID.randomUUID();
            db.update("insert into tasks(task_id,poster_user_id,title,description,amount_lkr,scheduled_at,location_address,latitude,longitude,status) values(?,?,'Test','Test',100,now()+interval '1 hour','Test',0,0,'ACCEPTED')",t,p);
            db.update("insert into task_applications(application_id,task_id,student_user_id,status) values(?,?,?,'WITHDRAWN')",a,t,s);
            if(i==0) assertNull(api.summaries(jwt,request).get(s).low());
            db.update("update task_applications set status='ACCEPTED' where application_id=?",a);
            if(i%2==1) db.update("insert into direct_tasks(direct_task_id,task_id,poster_user_id,student_user_id,description,scheduled_at,amount_lkr,location_address,latitude,longitude,status) values(?,?,?,?,'Test',now(),100,'Test',0,0,'ACCEPTED')",UUID.randomUUID(),t,p,s);
            db.update("insert into task_executions(execution_id,task_id,application_id,student_user_id) values(?,?,?,?)",UUID.randomUUID(),t,a,s);
            if(i<8) db.update("insert into task_completion_evidence(task_id,student_reported_at,poster_response) values(?,now(),'CONFIRMED')",t);
            else {
                cancelled.add(t);
                db.update("insert into task_cancellations(task_id,cancelled_by_user_id,reason,execution_stage) values(?,?,'Private','ACCEPTED')",t,p);
                db.update("insert into commitment_reviews(task_id) values(?)",t);
            }
        }
        assertEquals("UPDATING",api.summaries(jwt,request).get(s).status());
        tx.executeWithoutResult(status -> {
            worker.drain();
            status.setRollbackOnly();
        });
        assertEquals("UPDATING",api.summaries(jwt,request).get(s).status());
        CompletableFuture.allOf(CompletableFuture.runAsync(worker::drain),CompletableFuture.runAsync(worker::drain)).get(20,TimeUnit.SECONDS);
        assertEquals(new ReliabilityController.Summary("RANGE",75d,90d),api.summaries(jwt,request).get(s));
        var studentJwt=Jwt.withTokenValue("fixture").header("alg","test").subject("student").build();
        when(users.requireStudent("student")).thenReturn(student);
        when(users.requireKnownUser("student")).thenReturn(student);
        assertTrue(api.own(studentJwt,0).assessments().isEmpty());
        var offer=db.queryForObject("select direct_task_id from direct_tasks where student_user_id=? limit 1",UUID.class,s);
        for(var scope:List.of(ReliabilityController.Scope.TASK,ReliabilityController.Scope.OFFER)) {
            UUID ref=scope==ReliabilityController.Scope.TASK?cancelled.getFirst():offer;
            var batch=new ReliabilityController.Batch(scope,List.of(ref,UUID.randomUUID()));
            assertEquals(Map.of(ref,new ReliabilityController.Summary("RANGE",75d,90d)),api.summaries(studentJwt,batch));
            when(users.requireStudent("stranger")).thenReturn(new UniWorkUser("stranger",UserRole.STUDENT));
            assertTrue(api.summaries(Jwt.withTokenValue("fixture").header("alg","test").subject("stranger").build(),batch).isEmpty());
        }
        assertEquals("DISABLED",new ReliabilityController(db,users,model,false).summaries(jwt,request).get(s).status());
        var counted=spy(db);
        var ids=new ArrayList<UUID>();
        ids.add(s);
        while(ids.size()<200) ids.add(UUID.randomUUID());
        assertEquals(1,new ReliabilityController(counted,users,model,true).summaries(jwt,
            new ReliabilityController.Batch(ReliabilityController.Scope.STUDENT,ids)).size());
        verify(counted,times(1)).query(anyString(),any(org.springframework.jdbc.core.RowCallbackHandler.class),any(Object[].class));
        db.update("insert into reliability_queue(user_id) values(?)",s);
        worker.drain();
        assertEquals(10,api.admin(s,0).changes().size());
        int revision=0;
        for(String finding:List.of("STUDENT","EXTERNAL")) {
            revision++;
            for(UUID t:cancelled) {
                db.update("insert into commitment_decisions(decision_id,task_id,revision,responsibility,reason,admin_clerk_id) values(?,?,?,?,'Private','fixture')",UUID.randomUUID(),t,revision,finding);
                db.update("update commitment_reviews set revision=?,responsibility=? where task_id=?",revision,finding,t);
            }
            worker.drain();
            assertEquals(revision==1?75d:90d,api.admin(s,0).summary().low());
            assertEquals(90d,api.admin(p,0).summary().low());
        }
        assertEquals(14,api.admin(s,0).changes().size());
        assertFalse(api.admin(s,0).toString().contains("Private"));
    }
}
