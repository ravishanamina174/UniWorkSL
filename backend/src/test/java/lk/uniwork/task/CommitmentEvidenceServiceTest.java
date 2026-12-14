package lk.uniwork.task;
import lk.uniwork.common.ApiException;
import lk.uniwork.notification.NotificationService;
import lk.uniwork.user.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
class CommitmentEvidenceServiceTest {
 final JdbcTemplate db=mock(JdbcTemplate.class);
 final UserIdentityService identities=mock(UserIdentityService.class);
 final NotificationService notifications=mock(NotificationService.class);
 final TaskRepository tasks=mock(TaskRepository.class);
 final TaskService taskService=mock(TaskService.class);
 final CommitmentEvidenceService service=new CommitmentEvidenceService(db,identities,notifications,tasks,taskService);
 @Test void unrelatedUserCannotReadPrivateEvidence(){
  var user=new UniWorkUser("outsider",UserRole.STUDENT);when(identities.requireKnownUser("outsider")).thenReturn(user);
  when(db.queryForObject(anyString(),eq(Boolean.class),any(),any(),any())).thenReturn(false);
  assertThrows(ApiException.class,()->service.participantEvidence("outsider",UUID.randomUUID()));
  verify(db,never()).queryForList(anyString(),any(UUID.class));
 }
 @Test void staleDecisionCannotOverwriteCorrection(){
  UUID id=UUID.randomUUID();when(db.queryForList(anyString(),eq(Integer.class),eq(id))).thenReturn(List.of(2));
  assertThrows(ApiException.class,()->service.decide("admin",id,new CommitmentEvidenceService.Decision(CommitmentEvidenceService.Responsibility.STUDENT,"Recorded evidence",1)));
  verify(db,never()).update(anyString(),any(Object[].class));
 }
 @Test void unknownCancellationHasNoDecision(){
  UUID id=UUID.randomUUID();when(db.queryForList(anyString(),eq(Integer.class),eq(id))).thenReturn(List.of());
  assertThrows(ApiException.class,()->service.decide("admin",id,new CommitmentEvidenceService.Decision(CommitmentEvidenceService.Responsibility.EXTERNAL,"External evidence",0)));
 }
 @Test void decisionAppendsHistoryAndNotifiesBothParticipants(){
  UUID id=UUID.randomUUID(),poster=UUID.randomUUID(),student=UUID.randomUUID();
  when(db.queryForList(anyString(),eq(Integer.class),eq(id))).thenReturn(List.of(1));
  when(db.queryForList(anyString(),eq(UUID.class),eq(id),eq(id))).thenReturn(List.of(poster,student));
  service.decide("admin",id,new CommitmentEvidenceService.Decision(CommitmentEvidenceService.Responsibility.INSUFFICIENT_EVIDENCE,"Both accounts were reviewed; evidence is inconclusive",1));
  verify(db).update(startsWith("insert into commitment_decisions"),any(),eq(id),eq(2),eq("INSUFFICIENT_EVIDENCE"),anyString(),eq("admin"));
  verify(notifications).create(eq(poster),anyString(),eq("COMMITMENT"),anyString(),anyString(),eq("TASK"),eq(id.toString()));
  verify(notifications).create(eq(student),anyString(),eq("COMMITMENT"),anyString(),anyString(),eq("TASK"),eq(id.toString()));
 }
 @Test void repeatedRepublishReturnsExistingNewTask(){
  UUID id=UUID.randomUUID(),newId=UUID.randomUUID();var poster=new UniWorkUser("poster",UserRole.TASK_POSTER);Task original=mock(Task.class);
  when(identities.requireTaskPoster("poster")).thenReturn(poster);when(tasks.findByIdForUpdate(id)).thenReturn(Optional.of(original));when(original.getPoster()).thenReturn(poster);when(original.getStatus()).thenReturn(TaskStatus.CANCELLED);
  when(db.queryForList(anyString(),eq(UUID.class),eq(id))).thenReturn(List.of(newId));
  service.republish("poster",id,null);verify(taskService).getMine("poster",newId);verify(taskService,never()).create(anyString(),any());
 }
 @Test void activeTaskCannotBeRepublished(){
  UUID id=UUID.randomUUID();var poster=new UniWorkUser("poster",UserRole.TASK_POSTER);Task original=mock(Task.class);
  when(identities.requireTaskPoster("poster")).thenReturn(poster);when(tasks.findByIdForUpdate(id)).thenReturn(Optional.of(original));when(original.getPoster()).thenReturn(poster);when(original.getStatus()).thenReturn(TaskStatus.ACCEPTED);
  assertThrows(ApiException.class,()->service.republish("poster",id,null));verifyNoInteractions(taskService);
 }
}
