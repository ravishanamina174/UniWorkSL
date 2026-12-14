package lk.uniwork.task;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
public record TaskCancellationRequest(@NotBlank @Size(max=1000) String reason, CancellationCategory category) {
 public TaskCancellationRequest(String reason) { this(reason, CancellationCategory.OTHER); }
 public CancellationCategory effectiveCategory() { return category == null ? CancellationCategory.OTHER : category; }
}
