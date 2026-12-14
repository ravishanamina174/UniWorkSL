package lk.uniwork.task;

import lk.uniwork.common.ApiException;
import lk.uniwork.notification.NotificationService;
import lk.uniwork.user.UserIdentityService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class TaskCancellationService {
    private final TaskRepository tasks;
    private final TaskExecutionRepository executions;
    private final SafeTaskRepository sessions;
    private final SafetyReportRepository reports;
    private final UserIdentityService identities;
    private final NotificationService notifications;
    private final JdbcTemplate db;
    private final TaskService taskService;
    private final DirectTaskRepository directTasks;

    public TaskCancellationService(TaskRepository tasks, TaskExecutionRepository executions, SafeTaskRepository sessions,
            SafetyReportRepository reports, UserIdentityService identities, NotificationService notifications,
            JdbcTemplate db, TaskService taskService, DirectTaskRepository directTasks) {
        this.tasks = tasks; this.executions = executions; this.sessions = sessions; this.reports = reports;
        this.identities = identities; this.notifications = notifications; this.db = db; this.taskService = taskService; this.directTasks = directTasks;
    }

    @Transactional
    public TaskResponse cancel(String subject, UUID taskId, TaskCancellationRequest request, boolean poster) {
        var actor = poster ? identities.requireTaskPoster(subject) : identities.requireStudent(subject);
        Task task = tasks.findByIdForUpdate(taskId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found."));
        TaskExecution execution = executions.findByTaskId(taskId).orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "TASK_NOT_ACCEPTED", "This task has no accepted student."));
        if (poster ? !task.getPoster().getId().equals(actor.getId()) : !execution.getStudent().getId().equals(actor.getId()))
            throw new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found.");
        if (task.getStatus() != TaskStatus.ACCEPTED && task.getStatus() != TaskStatus.STARTED && task.getStatus() != TaskStatus.ONGOING)
            throw new ApiException(HttpStatus.CONFLICT, "TASK_CANCELLATION_UNAVAILABLE", "This task can no longer be cancelled.");
        String reason = request.reason().trim();
        if (reason.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "CANCELLATION_REASON_REQUIRED", "Enter a cancellation reason.");
        boolean started = task.getStatus() == TaskStatus.STARTED || task.getStatus() == TaskStatus.ONGOING;
        db.update("insert into task_cancellations(task_id,cancelled_by_user_id,reason,category,scheduled_at,execution_stage,student_user_id,poster_user_id) values(?,?,?,?,?,?,?,?)", taskId, actor.getId(), reason, request.effectiveCategory().name(), java.sql.Timestamp.from(task.getScheduledAt()), task.getStatus().name(), execution.getStudent().getId(), task.getPoster().getId());
        db.update("insert into commitment_reviews(task_id) values(?) on conflict do nothing",taskId);
        sessions.findByExecutionTaskIdAndExecutionStudentClerkUserId(taskId, execution.getStudent().getClerkUserId())
                .ifPresent(session -> session.revoke(Instant.now()));
        execution.cancelPin();
        task.cancel();
        directTasks.findByLinkedTaskId(taskId).ifPresent(DirectTask::cancel);
        if (started) reports.save(new SafetyReport(task, actor, SafetyReportCategory.OTHER,
                "Task cancelled after start. Review any unresolved safety or direct payment concerns. Cancellation reason: " + reason));
        UUID recipient = poster ? execution.getStudent().getId() : task.getPoster().getId();
        notifications.create(recipient, "task:" + taskId + ":cancelled", "TASK_CANCELLATION", "Task cancelled",
                (poster ? "The Task Poster" : "The Student") + " cancelled “" + task.getTitle() + "”. Reason: " + reason,
                "TASK", taskId.toString());
        return poster ? taskService.getMine(subject, taskId) : taskService.getStudent(subject, taskId);
    }
}
