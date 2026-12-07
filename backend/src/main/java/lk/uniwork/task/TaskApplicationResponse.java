package lk.uniwork.task;

import java.time.Instant;
import java.util.UUID;

public record TaskApplicationResponse(UUID applicationId, UUID taskId, String taskTitle,
                                      TaskApplicationStatus status, Instant submittedAt,
                                      UUID studentId, String studentName, String university, String faculty, String introduction) {
    static TaskApplicationResponse from(TaskApplication application, lk.uniwork.user.StudentProfile profile) {
        return new TaskApplicationResponse(application.getId(), application.getTask().getId(), application.getTask().getTitle(),
                application.getStatus(), application.getCreatedAt(), profile.getUser().getId(), profile.getFullName(), profile.getUniversity(), profile.getFaculty(), application.getIntroduction());
    }
}
