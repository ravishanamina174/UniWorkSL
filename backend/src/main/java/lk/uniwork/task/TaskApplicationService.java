package lk.uniwork.task;

import lk.uniwork.common.ApiException;
import lk.uniwork.common.PageResponse;
import lk.uniwork.user.StudentProfile;
import lk.uniwork.user.StudentProfileRepository;
import lk.uniwork.user.UniWorkUser;
import lk.uniwork.user.UserIdentityService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import java.util.UUID;

@Service
public class TaskApplicationService {
    @PersistenceContext private EntityManager entityManager;
    private final TaskRepository tasks;
    private final TaskApplicationRepository applications;
    private final StudentProfileRepository profiles;
    private final UserIdentityService identities;
    private final TaskExecutionRepository executions;
    private final lk.uniwork.identity.IdentityVerificationService verification;
    private final lk.uniwork.notification.NotificationService notifications;
    @Autowired
    public TaskApplicationService(TaskRepository tasks, TaskApplicationRepository applications,
                                  StudentProfileRepository profiles, UserIdentityService identities, TaskExecutionRepository executions,
                                  lk.uniwork.identity.IdentityVerificationService verification, lk.uniwork.notification.NotificationService notifications) {
        this.tasks = tasks; this.applications = applications; this.profiles = profiles; this.identities = identities; this.executions = executions; this.verification=verification; this.notifications=notifications;
    }
    public TaskApplicationService(TaskRepository tasks, TaskApplicationRepository applications, StudentProfileRepository profiles, UserIdentityService identities, TaskExecutionRepository executions, lk.uniwork.identity.IdentityVerificationService verification) {
        this(tasks,applications,profiles,identities,executions,verification,null);
    }

    @Transactional
    public TaskApplicationResponse apply(String subject, UUID taskId, String introduction) {
        if (introduction == null || introduction.isBlank() || introduction.trim().split("\\s+").length > 200)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APPLICATION_INTRODUCTION", "Write a short introduction of no more than 200 words.");
        UniWorkUser student = identities.requireStudent(subject);
        StudentProfile profile = profiles.findById(student.getId()).orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN,
                "STUDENT_PROFILE_REQUIRED", "Complete your Student profile before applying."));
        Task task = tasks.findByIdForUpdate(taskId).orElseThrow(() -> notFound("TASK_NOT_FOUND", "This task is unavailable."));
        if (task.getStatus() != TaskStatus.PUBLISHED) throw conflict("Only published tasks accept applications.");
        if (task.getPoster().getId().equals(student.getId())) throw new ApiException(HttpStatus.FORBIDDEN, "OWN_TASK_APPLICATION", "You cannot apply to your own task.");
        verification.requireVerified(student.getId(), "NIC_VERIFICATION_REQUIRED", "Complete NIC matching in your profile before applying for tasks.");
        TaskApplication existing = applications.findByTaskIdAndStudentClerkUserId(taskId, subject).orElse(null);
        if (existing != null) {
            if (existing.getStatus() != TaskApplicationStatus.WITHDRAWN) throw conflict("You already have an active application for this task.");
            existing.changeStatus(TaskApplicationStatus.PENDING);
            existing.setIntroduction(introduction.trim());
            notifyPoster(task, existing, true);
            return TaskApplicationResponse.from(existing, profile);
        }
        TaskApplication application = new TaskApplication(task, student); application.setIntroduction(introduction.trim());
        TaskApplication saved = applications.save(application);
        notifyPoster(task, saved, false);
        return TaskApplicationResponse.from(saved, profile);
    }
    @Transactional
    public TaskApplicationResponse apply(String subject, UUID taskId) { return apply(subject, taskId, "I can help with this task and will follow the agreed schedule."); }

    @Transactional(readOnly = true)
    public PageResponse<TaskApplicationResponse> mine(String subject, int page, int size, TaskApplicationStatus status) {
        identities.requireStudent(subject);
        var paging = PageRequest.of(page, size);
        var result = status == null ? applications.pageForStudent(subject, paging)
                : applications.pageForStudentStatus(subject, status, paging);
        return PageResponse.from(result);
    }

    @Transactional
    public TaskApplicationResponse withdraw(String subject, UUID applicationId) {
        identities.requireStudent(subject);
        TaskApplication application = applications.findById(applicationId)
                .filter(value -> value.getStudent().getClerkUserId().equals(subject))
                .orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "This application could not be found."));
        tasks.findByIdForUpdate(application.getTask().getId()).orElseThrow(() -> notFound("TASK_NOT_FOUND", "This task could not be found."));
        entityManager.refresh(application);
        if (application.getStatus() != TaskApplicationStatus.PENDING) throw conflict("Only pending applications can be withdrawn.");
        application.withdraw();
        if(notifications!=null) notifications.create(application.getTask().getPoster().getId(), "withdrawal:"+applicationId+":"+UUID.randomUUID(), "APPLICATION_WITHDRAWAL", "Application withdrawn", "A Student withdrew their pending application. The task remains published.", "TASK_APPLICATION", application.getTask().getId()+":"+applicationId);
        return withStudentProfile(application);
    }

    @Transactional
    public TaskApplicationResponse accept(String subject, UUID applicationId) {
        identities.requireTaskPoster(subject);
        TaskApplication selected = applications.findByIdAndTaskPosterClerkUserId(applicationId, subject)
                .orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "This application could not be found."));
        Task task = tasks.findByIdForUpdate(selected.getTask().getId())
                .orElseThrow(() -> notFound("TASK_NOT_FOUND", "This task could not be found."));
        entityManager.refresh(selected);
        if (task.getStatus() != TaskStatus.PUBLISHED) throw conflict("A student can only be selected for a published task.");
        if (selected.getStatus() != TaskApplicationStatus.PENDING) throw conflict("This application is no longer pending.");
        if (notifications!=null) for (TaskApplication other : applications.findAllByTaskIdAndStatus(task.getId(),TaskApplicationStatus.PENDING)) if (!other.getId().equals(selected.getId()))
            notifications.create(other.getStudent().getId(),"application:"+other.getId()+":REJECTED","APPLICATION","Application update","Another student was selected for “"+task.getTitle()+"”.","TASK",task.getId().toString());
        applications.updatePendingStatuses(task.getId(), TaskApplicationStatus.PENDING, TaskApplicationStatus.REJECTED);
        selected.changeStatus(TaskApplicationStatus.ACCEPTED);
        if (notifications!=null) notifications.create(selected.getStudent().getId(),"application:"+selected.getId()+":ACCEPTED","APPLICATION","Application accepted","Your application for “"+task.getTitle()+"” was accepted.","TASK",task.getId().toString());
        task.acceptStudent();
        executions.save(new TaskExecution(task, selected, selected.getStudent()));
        return withStudentProfile(selected);
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskApplicationResponse> listPoster(String subject, UUID taskId, int page, int size) {
        return listPoster(subject,taskId,page,size,true);
    }
    @Transactional(readOnly = true)
    public PageResponse<TaskApplicationResponse> listPoster(String subject, UUID taskId, int page, int size, boolean pendingOnly) {
        identities.requireTaskPoster(subject);
        if (taskId != null && tasks.findByIdAndPosterClerkUserId(taskId, subject).isEmpty())
            throw notFound("TASK_NOT_FOUND", "This task could not be found.");
        var paging = PageRequest.of(page, size);
        var result = taskId == null ? applications.pageForPosterGroup(subject, pendingOnly, paging)
                : applications.pageForPosterTaskGroup(subject, taskId, pendingOnly, paging);
        return PageResponse.from(result);
    }

    @Transactional
    public TaskApplicationResponse reject(String subject, UUID applicationId) {
        identities.requireTaskPoster(subject);
        TaskApplication application = applications.findByIdAndTaskPosterClerkUserId(applicationId, subject)
                .orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "This application could not be found."));
        tasks.findByIdForUpdate(application.getTask().getId()).orElseThrow(() -> notFound("TASK_NOT_FOUND", "This task could not be found."));
        entityManager.refresh(application);
        if (application.getTask().getStatus() != TaskStatus.PUBLISHED || application.getStatus() != TaskApplicationStatus.PENDING)
            throw conflict("Only pending applications for published tasks can be rejected.");
        application.changeStatus(TaskApplicationStatus.REJECTED);
        if (notifications!=null) notifications.create(application.getStudent().getId(),"application:"+application.getId()+":REJECTED","APPLICATION","Application update","Your application for “"+application.getTask().getTitle()+"” was declined.","TASK",application.getTask().getId().toString());
        return withStudentProfile(application);
    }

    @Transactional(readOnly = true)
    public TaskApplicationResponse selected(String subject, UUID taskId) {
        identities.requireTaskPoster(subject);
        if (tasks.findByIdAndPosterClerkUserId(taskId, subject).isEmpty()) throw notFound("TASK_NOT_FOUND", "This task could not be found.");
        TaskApplication selected = applications.findByTaskIdAndStatus(taskId, TaskApplicationStatus.ACCEPTED)
                .orElseThrow(() -> notFound("SELECTED_STUDENT_NOT_FOUND", "No student has been selected for this task."));
        return withStudentProfile(selected);
    }

    @Transactional(readOnly=true)
    public TaskApplicationResponse getPosterApplication(String subject, UUID id) {
        identities.requireTaskPoster(subject);
        return withStudentProfile(applications.findByIdAndTaskPosterClerkUserId(id,subject).orElseThrow(()->notFound("APPLICATION_NOT_FOUND","Application unavailable.")));
    }
    private TaskApplicationResponse withStudentProfile(TaskApplication application) {
        StudentProfile profile = profiles.findById(application.getStudent().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "STUDENT_PROFILE_MISSING", "The applicant profile is unavailable."));
        return TaskApplicationResponse.from(application, profile);
    }
    private void notifyPoster(Task task, TaskApplication application, boolean reapplication) {
        if (notifications!=null) notifications.create(task.getPoster().getId(),"application:"+application.getId()+":NEW"+(reapplication?":"+java.time.Instant.now().toEpochMilli():""),"APPLICATION","New task application","A student applied for “"+task.getTitle()+"”.","APPLICATION",application.getId().toString());
    }
    private ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT, "INVALID_APPLICATION_TRANSITION", message); }
    private ApiException notFound(String code, String message) { return new ApiException(HttpStatus.NOT_FOUND, code, message); }
}
