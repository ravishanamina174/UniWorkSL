package lk.uniwork.feedback;

import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import lk.uniwork.common.MaxWords;

import java.util.List;

public record FeedbackRequest(
        @Size(max = 9) List<@NotNull FeedbackArea> areas,
        @Size(max = 4000) @MaxWords(value = 200, message = "Your thoughts must be 200 words or fewer.") String thoughts
) {}
