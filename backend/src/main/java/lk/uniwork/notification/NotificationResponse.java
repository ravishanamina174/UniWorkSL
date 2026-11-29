package lk.uniwork.notification;
import java.time.Instant;
import java.util.UUID;
public record NotificationResponse(UUID notificationId, String type, String title, String message, String resourceType, String resourceId, Instant createdAt, Instant readAt) { }
