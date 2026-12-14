package lk.uniwork.task;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lk.uniwork.common.ApiException;
import lk.uniwork.notification.NotificationService;
import lk.uniwork.user.UserIdentityService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

/** Participant evidence and human decisions; no reliability computation. */
@Service
public class CommitmentEvidenceService {
    public enum Responsibility { UNRESOLVED, STUDENT, TASK_POSTER, EXTERNAL, SHARED, INSUFFICIENT_EVIDENCE }
    public record Statement(@NotBlank @Size(max=2000) String explanation, boolean requestReview) {}
    public record Decision(@NotNull Responsibility responsibility, @NotBlank @Size(max=2000) String reason, @Min(0) int expectedRevision) {}
    public record Completion(boolean confirmed, @Size(max=2000) String explanation) {}
    public record Evidence(List<Map<String,Object>> commitment, List<Map<String,Object>> cancellation,
                           List<Map<String,Object>> review, List<Map<String,Object>> statements,
                           List<Map<String,Object>> decisions, List<Map<String,Object>> completion, List<Map<String,Object>> completionDecisions) {}
    private final JdbcTemplate db;
    private final UserIdentityService identities;
    private final NotificationService notifications;
    private final TaskRepository tasks;
    private final TaskService taskService;
    public CommitmentEvidenceService(JdbcTemplate db, UserIdentityService identities, NotificationService notifications, TaskRepository tasks, TaskService taskService) {
        this.db=db; this.identities=identities; this.notifications=notifications; this.tasks=tasks; this.taskService=taskService;
    }
    private ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT,"EVIDENCE_CONFLICT",message); }
    private UUID participant(String subject,UUID taskId) {
        var user=identities.requireKnownUser(subject);
        if(!Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from tasks t where t.task_id=? and (t.poster_user_id=? or exists(select 1 from task_executions e where e.task_id=t.task_id and e.student_user_id=?)))",Boolean.class,taskId,user.getId(),user.getId())))
            throw new ApiException(HttpStatus.NOT_FOUND,"TASK_NOT_FOUND","Task not found.");
        return user.getId();
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> withdrawals(String subject,UUID applicationId) {
        var user=identities.requireKnownUser(subject);
        if(!Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from task_applications a join tasks t on t.task_id=a.task_id where a.application_id=? and (a.student_user_id=? or t.poster_user_id=?))",Boolean.class,applicationId,user.getId(),user.getId())))
            throw new ApiException(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND","Application unavailable.");
        return db.queryForList("select withdrawal_id,withdrawn_at from application_withdrawals where application_id=? order by withdrawn_at",applicationId);
    }
    @Transactional(readOnly=true)
    public Evidence participantEvidence(String subject,UUID id) { participant(subject,id); return evidence(id); }
    @Transactional(readOnly=true)
    public Evidence evidence(UUID id) {
        return new Evidence(db.queryForList("select task_id,student_user_id,poster_user_id,accepted_at,scheduled_at,amount_lkr,task_type,acceptance_source,historical,conditions::text conditions from task_commitments where task_id=?",id),db.queryForList("select * from task_cancellations where task_id=?",id),db.queryForList("select * from commitment_reviews where task_id=?",id),db.queryForList("select s.*,u.role author_role from commitment_statements s join uniwork_users u on u.user_id=s.user_id where s.task_id=? order by s.created_at",id),db.queryForList("select * from commitment_decisions where task_id=? order by revision",id),db.queryForList("select *,case when poster_response='CONFIRMED' then 'MUTUALLY_CONFIRMED' when poster_response='DISAGREED' then 'DISPUTED' else 'STUDENT_REPORTED' end evidence_state from task_completion_evidence where task_id=?",id),db.queryForList("select * from completion_review_decisions where task_id=? order by created_at",id));
    }
    @Transactional
    public void statement(String subject,UUID id,Statement request) {
        UUID actor=participant(subject,id);
        tasks.findByIdForUpdate(id).orElseThrow(()->conflict("Task unavailable."));
        if(db.queryForObject("select count(*) from task_cancellations where task_id=?",Long.class,id)==0) throw conflict("Explanations require a cancelled commitment.");
        UUID event=UUID.randomUUID();
        db.update("insert into commitment_statements(statement_id,task_id,user_id,kind,explanation) values(?,?,?,?,?)",event,id,actor,request.requestReview()?"REVIEW_REQUEST":"EXPLANATION",request.explanation().trim());
        if(request.requestReview()) db.update("update commitment_reviews set review_requested=true where task_id=?",id);
        notifyBoth(id,event.toString(),"Commitment review updated","A participant submitted an explanation or requested review.");
    }
    @Transactional
    public void decide(String admin,UUID id,Decision request) {
        var rows=db.queryForList("select revision from commitment_reviews where task_id=? for update",Integer.class,id);
        if(rows.isEmpty() || rows.getFirst()!=request.expectedRevision()) throw conflict("The case changed. Refresh before recording a decision.");
        int revision=rows.getFirst()+1; UUID decision=UUID.randomUUID();
        db.update("insert into commitment_decisions(decision_id,task_id,revision,responsibility,reason,admin_clerk_id) values(?,?,?,?,?,?)",decision,id,revision,request.responsibility().name(),request.reason().trim(),admin);
        db.update("update commitment_reviews set responsibility=?,review_requested=false,revision=? where task_id=?",request.responsibility().name(),revision,id);
        db.update("insert into admin_audit_events(audit_id,admin_clerk_id,action,target_type,target_id,before_state,after_state,reason) values(?,?,'COMMITMENT_DECISION','COMMITMENT',?,?,?,?)",UUID.randomUUID(),admin,id,String.valueOf(revision-1),request.responsibility().name(),request.reason().trim());
        notifyBoth(id,decision.toString(),"Commitment decision recorded","An administrator recorded or corrected a decision. Open the task to review it.");
    }
    @Transactional
    public void completion(String subject,UUID id,Completion request) {
        UUID poster=identities.requireTaskPoster(subject).getId(); participant(subject,id);
        Task task=tasks.findByIdForUpdate(id).orElseThrow(()->conflict("Task unavailable."));
        if(!task.getPoster().getId().equals(poster)) throw conflict("Only the Task Poster may confirm work.");
        if(!request.confirmed() && (request.explanation()==null || request.explanation().isBlank())) throw conflict("Explain the completion disagreement.");
        int updated=db.update("update task_completion_evidence set poster_response=?,poster_responded_at=now(),explanation=? where task_id=? and poster_response is null",request.confirmed()?"CONFIRMED":"DISAGREED",request.explanation(),id);
        if(updated!=1) throw conflict("Completion is not reported or a response is already recorded.");
        if(!request.confirmed()) db.update("insert into commitment_statements(statement_id,task_id,user_id,kind,explanation) values(?,?,?,'COMPLETION_DISAGREEMENT',?)",UUID.randomUUID(),id,poster,request.explanation().trim());
        notifyBoth(id,"completion-response","Completion response recorded","The Task Poster responded to work completion. Payment remains separate.");
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> cases(String state,int page) {
        return db.queryForList("select t.task_id,t.title,r.responsibility,r.review_requested,r.revision,c.cancelled_at from commitment_reviews r join tasks t using(task_id) join task_cancellations c using(task_id) where (?='ALL' or (?='PENDING' and (r.responsibility='UNRESOLVED' or r.review_requested)) or (?='RESOLVED' and r.responsibility<>'UNRESOLVED' and not r.review_requested)) order by c.cancelled_at desc limit 30 offset ?",state,state,state,page*30);
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> completionDisagreements(int page) {
        return db.queryForList("select t.task_id,t.title,e.poster_responded_at,e.explanation from task_completion_evidence e join tasks t using(task_id) where e.poster_response='DISAGREED' order by e.poster_responded_at desc limit 30 offset ?",page*30);
    }
    public record Republication(boolean eligible, UUID republishedTaskId, String reason) {}
    @Transactional(readOnly=true)
    public Republication republication(String subject,UUID id) {
        var poster=identities.requireTaskPoster(subject);
        var task=tasks.findByIdAndPosterClerkUserId(id,subject).orElseThrow(()->conflict("Task unavailable."));
        var copies=db.queryForList("select task_id from tasks where republished_from_task_id=?",UUID.class,id);
        boolean direct=db.queryForObject("select count(*) from direct_tasks where task_id=?",Long.class,id)>0;
        return new Republication(task.getStatus()==TaskStatus.CANCELLED&&!direct&&copies.isEmpty(),copies.isEmpty()?null:copies.getFirst(),direct?"Send a new Direct Task offer to establish another agreement.":"Republishing creates a new task.");
    }
    @Transactional
    public TaskResponse republish(String subject,UUID original,TaskRequest request) {
        var poster=identities.requireTaskPoster(subject);
        Task old=tasks.findByIdForUpdate(original).orElseThrow(()->conflict("Task unavailable."));
        if(!old.getPoster().getId().equals(poster.getId()) || old.getStatus()!=TaskStatus.CANCELLED) throw conflict("Only your cancelled task can be republished.");
        var existing=db.queryForList("select task_id from tasks where republished_from_task_id=?",UUID.class,original);
        if(!existing.isEmpty()) return taskService.getMine(subject,existing.getFirst());
        if(db.queryForObject("select count(*) from direct_tasks where task_id=?",Long.class,original)>0) throw conflict("Send a new direct offer to establish a new agreement.");
        TaskResponse created=taskService.create(subject,request);
        tasks.findById(created.taskId()).orElseThrow().setRepublishedFromTaskId(original);
        return taskService.publish(subject,created.taskId());
    }
    public record CompletionDecision(@Pattern(regexp="UNRESOLVED|CONFIRMED|DISPUTED|INSUFFICIENT_EVIDENCE") @NotNull String outcome, @NotBlank @Size(max=2000) String reason) {}
    @Transactional
    public void reviewCompletion(String admin, UUID id, CompletionDecision request) {
        var rows=db.queryForList("select poster_response from task_completion_evidence where task_id=? for update",String.class,id);
        if(rows.isEmpty() || !"DISAGREED".equals(rows.getFirst())) throw conflict("No completion disagreement to review.");
        UUID decision=UUID.randomUUID();
        db.update("insert into completion_review_decisions(decision_id,task_id,outcome,reason,admin_clerk_id,created_at) values(?,?,?,?,?,clock_timestamp())",decision,id,request.outcome(),request.reason().trim(),admin);
        db.update("insert into admin_audit_events(audit_id,admin_clerk_id,action,target_type,target_id,after_state,reason) values(?,?,'COMPLETION_DECISION','COMPLETION',?,?,?)",decision,admin,id,request.outcome(),request.reason().trim());
        notifyBoth(id,decision.toString(),"Completion review updated","An administrator recorded a completion review outcome.");
    }
    private void notifyBoth(UUID task,String event,String title,String message) {
        var users=db.queryForList("select poster_user_id from tasks where task_id=? union select student_user_id from task_executions where task_id=?",UUID.class,task,task);
        for(UUID user:users) notifications.create(user,"commitment:"+task+":"+event,"COMMITMENT",title,message,"TASK",task.toString());
    }
}
