package lk.uniwork.task;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TaskCancellationRequest(@NotBlank @Size(max = 1000) String reason) { }
