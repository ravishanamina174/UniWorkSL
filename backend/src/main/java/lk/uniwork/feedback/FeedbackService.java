package lk.uniwork.feedback;

import lk.uniwork.common.ApiException;
import lk.uniwork.user.UserIdentityService;
import lk.uniwork.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

@Service
public class FeedbackService {
    private final UserIdentityService identities;
    private final FeedbackRateLimiter limiter;
    private final FeedbackRepository repository;

    public FeedbackService(UserIdentityService identities, FeedbackRateLimiter limiter, FeedbackRepository repository) {
        this.identities = identities;
        this.limiter = limiter;
        this.repository = repository;
    }

    @Transactional
    public void submit(String subject, FeedbackRequest request) {
        var user = identities.requireKnownUser(subject);
        if (user.getRole() != UserRole.STUDENT && user.getRole() != UserRole.TASK_POSTER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FEEDBACK_ROLE_REQUIRED", "Feedback is available to Students and Task Posters only.");
        }
        List<FeedbackArea> areas = request.areas() == null ? List.of() : List.copyOf(new LinkedHashSet<>(request.areas()));
        String thoughts = request.thoughts() == null ? null : request.thoughts().trim();
        if (thoughts != null && thoughts.isEmpty()) thoughts = null;
        if (areas.isEmpty() && thoughts == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FEEDBACK_EMPTY", "Select an improvement area or write your thoughts.");
        }
        limiter.check(subject);
        repository.save(UUID.randomUUID(), user.getRole(), areas, thoughts);
    }
}
