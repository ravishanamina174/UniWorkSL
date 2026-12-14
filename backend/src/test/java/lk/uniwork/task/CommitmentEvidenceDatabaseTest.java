package lk.uniwork.task;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import java.sql.*;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
/** Requires a disposable database migrated through V25. Every test rolls back its fixtures. */
@EnabledIfEnvironmentVariable(named="UNIWORK_EVIDENCE_TEST_DB_URL",matches=".+")
class CommitmentEvidenceDatabaseTest {
 @Test void capturesWithdrawalAcceptanceAndCompletionWithoutCancellingPublishedTask() throws Exception {
  try(Connection c=DriverManager.getConnection(System.getenv("UNIWORK_EVIDENCE_TEST_DB_URL"),"uniwork_test","")){
   c.setAutoCommit(false);
   try{
    UUID poster=UUID.randomUUID(),student=UUID.randomUUID(),task=UUID.randomUUID(),app=UUID.randomUUID();
    execute(c,"insert into uniwork_users(user_id,clerk_user_id,role) values(?,?,'TASK_POSTER'),(?,?,'STUDENT')",poster,"p"+poster,student,"s"+student);
    execute(c,"insert into tasks(task_id,poster_user_id,title,description,amount_lkr,scheduled_at,location_address,latitude,longitude,status) values(?,?,'Fixture','Fixture',500,now()+interval '1 day','Fixture',6.9,79.8,'PUBLISHED')",task,poster);
    execute(c,"insert into task_applications(application_id,task_id,student_user_id) values(?,?,?)",app,task,student);
    execute(c,"update task_applications set status='WITHDRAWN' where application_id=?",app);
    execute(c,"update task_applications set status='PENDING' where application_id=?",app);
    execute(c,"update task_applications set status='WITHDRAWN' where application_id=?",app);
    assertEquals(2,count(c,"select count(*) from application_withdrawals where application_id=?",app));
    assertEquals(1,count(c,"select count(*) from tasks where task_id=? and status='PUBLISHED'",task));
    execute(c,"update task_applications set status='ACCEPTED' where application_id=?",app);
    execute(c,"update tasks set status='ACCEPTED' where task_id=?",task);
    execute(c,"insert into task_executions(execution_id,task_id,application_id,student_user_id) values(?,?,?,?)",UUID.randomUUID(),task,app,student);
    execute(c,"set constraints capture_task_commitment immediate");
    assertEquals(1,count(c,"select count(*) from task_commitments where task_id=? and accepted_at is not null and amount_lkr=500 and acceptance_source='POSTER_APPLICATION_ACCEPTED'",task));
    Savepoint beforeDuplicate=c.setSavepoint();
    assertThrows(SQLException.class,()->execute(c,"insert into task_commitments select * from task_commitments where task_id=?",task));
    c.rollback(beforeDuplicate);
    Savepoint beforeEdit=c.setSavepoint();
    assertThrows(SQLException.class,()->execute(c,"update tasks set amount_lkr=1000 where task_id=?",task));
    c.rollback(beforeEdit);
    execute(c,"update task_executions set completed_at=now(),payment_received=false where task_id=?",task);
    assertEquals(1,count(c,"select count(*) from task_completion_evidence where task_id=? and student_reported_at is not null and poster_response is null",task));
   }finally{c.rollback();}
  }
 }
 @Test void deferredDirectAcceptanceCapturesFinalLinkAndCounterSource() throws Exception {
  try(Connection c=DriverManager.getConnection(System.getenv("UNIWORK_EVIDENCE_TEST_DB_URL"),"uniwork_test","")){
   c.setAutoCommit(false);
   try{
    UUID poster=UUID.randomUUID(),student=UUID.randomUUID(),task=UUID.randomUUID(),app=UUID.randomUUID();
    execute(c,"insert into uniwork_users(user_id,clerk_user_id,role) values(?,?,'TASK_POSTER'),(?,?,'STUDENT')",poster,"p"+poster,student,"s"+student);
    execute(c,"insert into tasks(task_id,poster_user_id,title,description,amount_lkr,scheduled_at,location_address,latitude,longitude,status) values(?,?,'Direct','Fixture',700,now()+interval '1 day','Fixture',6.9,79.8,'ACCEPTED')",task,poster);
    execute(c,"insert into task_applications(application_id,task_id,student_user_id,status) values(?,?,?,'ACCEPTED')",app,task,student);
    execute(c,"insert into task_executions(execution_id,task_id,application_id,student_user_id) values(?,?,?,?)",UUID.randomUUID(),task,app,student);
    execute(c,"insert into direct_tasks(direct_task_id,task_id,poster_user_id,student_user_id,description,scheduled_at,amount_lkr,counter_amount_lkr,location_address,latitude,longitude,status) values(?,?,?,?,'Fixture',now()+interval '1 day',700,700,'Fixture',6.9,79.8,'ACCEPTED')",UUID.randomUUID(),task,poster,student);
    execute(c,"set constraints capture_task_commitment immediate");
    assertEquals(1,count(c,"select count(*) from task_commitments where task_id=? and task_type='DIRECT' and acceptance_source='POSTER_COUNTER_ACCEPTED'",task));
    execute(c,"insert into task_cancellations(task_id,cancelled_by_user_id,reason) values(?,?,'Fixture')",task,student);
    execute(c,"insert into commitment_reviews(task_id) values(?)",task);
    assertEquals(1,count(c,"select count(*) from commitment_reviews where task_id=? and responsibility='UNRESOLVED' and revision=0",task));
    var jdbc=new org.springframework.jdbc.core.JdbcTemplate(new org.springframework.jdbc.datasource.SingleConnectionDataSource(c,true));
    var evidence=new CommitmentEvidenceService(jdbc,org.mockito.Mockito.mock(lk.uniwork.user.UserIdentityService.class),org.mockito.Mockito.mock(lk.uniwork.notification.NotificationService.class),org.mockito.Mockito.mock(TaskRepository.class),org.mockito.Mockito.mock(TaskService.class));
    evidence.decide("fixture-admin",task,new CommitmentEvidenceService.Decision(CommitmentEvidenceService.Responsibility.EXTERNAL,"Fixture evidence",0));
    evidence.decide("fixture-admin",task,new CommitmentEvidenceService.Decision(CommitmentEvidenceService.Responsibility.INSUFFICIENT_EVIDENCE,"Fixture correction",1));
    assertEquals(2,evidence.evidence(task).decisions().size());
    assertEquals(1,count(c,"select count(*) from commitment_reviews where task_id=? and responsibility='INSUFFICIENT_EVIDENCE' and revision=2",task));
    assertEquals(2,count(c,"select count(*) from commitment_decisions where task_id=?",task));
   }finally{c.rollback();}
  }
 }
 private void execute(Connection c,String sql,Object... args)throws SQLException{try(PreparedStatement s=c.prepareStatement(sql)){for(int i=0;i<args.length;i++)s.setObject(i+1,args[i]);s.execute();}}
 private long count(Connection c,String sql,Object arg)throws SQLException{try(PreparedStatement s=c.prepareStatement(sql)){s.setObject(1,arg);try(ResultSet r=s.executeQuery()){r.next();return r.getLong(1);}}}
}
