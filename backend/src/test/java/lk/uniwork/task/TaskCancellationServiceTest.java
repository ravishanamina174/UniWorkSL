package lk.uniwork.task;

import lk.uniwork.common.ApiException;
import lk.uniwork.notification.NotificationService;
import lk.uniwork.user.UniWorkUser;
import lk.uniwork.user.UserIdentityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@org.mockito.junit.jupiter.MockitoSettings(strictness = org.mockito.quality.Strictness.LENIENT)
class TaskCancellationServiceTest {
    @Mock TaskRepository tasks;
    @Mock TaskExecutionRepository executions;
    @Mock SafeTaskRepository sessions;
    @Mock SafetyReportRepository reports;
    @Mock UserIdentityService identities;
    @Mock NotificationService notifications;
    @Mock JdbcTemplate db;
    @Mock TaskService taskService;
    @Mock DirectTaskRepository directTasks;
    @Mock Task task;
    @Mock TaskExecution execution;
    @Mock UniWorkUser poster;
    @Mock UniWorkUser student;
    TaskCancellationService service;
    UUID taskId = UUID.randomUUID();
    UUID posterId = UUID.randomUUID();
    UUID studentId = UUID.randomUUID();

    @BeforeEach void setUp() {
        service = new TaskCancellationService(tasks, executions, sessions, reports, identities, notifications, db, taskService, directTasks);
    }

    private void assigned(TaskStatus status) {
        when(tasks.findByIdForUpdate(taskId)).thenReturn(Optional.of(task));
        when(executions.findByTaskId(taskId)).thenReturn(Optional.of(execution));
        when(task.getPoster()).thenReturn(poster);
        when(poster.getId()).thenReturn(posterId);
        when(execution.getStudent()).thenReturn(student);
        when(student.getId()).thenReturn(studentId);
        when(task.getStatus()).thenReturn(status);
        when(task.getScheduledAt()).thenReturn(java.time.Instant.parse("2027-01-01T09:00:00Z"));
    }

    @Test void posterCancelsAcceptedDirectTaskAndNotifiesOnlyStudent() {
        assigned(TaskStatus.ACCEPTED);
        when(identities.requireTaskPoster("poster")).thenReturn(poster);
        when(student.getClerkUserId()).thenReturn("student");
        DirectTask direct = mock(DirectTask.class);
        when(directTasks.findByLinkedTaskId(taskId)).thenReturn(Optional.of(direct));
        service.cancel("poster", taskId, new TaskCancellationRequest("Schedule changed"), true);
        verify(task).cancel();
        verify(direct).cancel();
        verify(execution).cancelPin();
        verify(notifications).create(eq(studentId), anyString(), eq("TASK_CANCELLATION"), anyString(), contains("Schedule changed"), eq("TASK"), eq(taskId.toString()));
        verify(notifications, never()).create(eq(posterId), anyString(), anyString(), anyString(), anyString(), anyString(), anyString());
        verifyNoInteractions(reports);
    }

    @Test void studentCancelsStartedTaskStopsSafeTaskAndEscalates() {
        assigned(TaskStatus.STARTED);
        when(identities.requireStudent("student")).thenReturn(student);
        when(student.getClerkUserId()).thenReturn("student");
        SafeTaskSession session = mock(SafeTaskSession.class);
        when(sessions.findByExecutionTaskIdAndExecutionStudentClerkUserId(taskId, "student")).thenReturn(Optional.of(session));
        service.cancel("student", taskId, new TaskCancellationRequest("Unable to continue"), false);
        verify(session).revoke(any());
        verify(reports).save(any(SafetyReport.class));
        verify(notifications).create(eq(posterId), anyString(), eq("TASK_CANCELLATION"), anyString(), contains("Unable to continue"), eq("TASK"), eq(taskId.toString()));
    }

    @Test void studentCancelsAcceptedRegularTaskAndNotifiesPoster() {
        assigned(TaskStatus.ACCEPTED);
        when(identities.requireStudent("student")).thenReturn(student);
        when(student.getClerkUserId()).thenReturn("student");
        service.cancel("student", taskId, new TaskCancellationRequest("Exam conflict"), false);
        verify(task).cancel();
        verify(notifications).create(eq(posterId), anyString(), eq("TASK_CANCELLATION"), anyString(), contains("Exam conflict"), eq("TASK"), eq(taskId.toString()));
        verifyNoInteractions(reports);
    }

    @Test void completedTaskCannotBeCancelled() {
        assigned(TaskStatus.COMPLETED);
        when(identities.requireTaskPoster("poster")).thenReturn(poster);
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class,
            () -> service.cancel("poster", taskId, new TaskCancellationRequest("Too late"), true)).getStatus());
        verifyNoInteractions(notifications);
        verify(task, never()).cancel();
    }

    @Test void rejectsOutsiderAndCompletedTaskWithoutNotification() {
        assigned(TaskStatus.ACCEPTED);
        when(identities.requireStudent("outsider")).thenReturn(mock(UniWorkUser.class));
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class,
            () -> service.cancel("outsider", taskId, new TaskCancellationRequest("No"), false)).getStatus());
        verifyNoInteractions(notifications);
    }
}
