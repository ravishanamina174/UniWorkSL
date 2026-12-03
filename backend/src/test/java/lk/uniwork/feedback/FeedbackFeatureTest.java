package lk.uniwork.feedback;

import jakarta.validation.Validation;
import lk.uniwork.common.ApiException;
import lk.uniwork.user.UniWorkUser;
import lk.uniwork.user.UserIdentityService;
import lk.uniwork.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FeedbackFeatureTest {
    private final UserIdentityService identities = mock(UserIdentityService.class);
    private final FeedbackRepository repository = mock(FeedbackRepository.class);
    private final FeedbackRateLimiter limiter = new FeedbackRateLimiter(Clock.fixed(Instant.parse("2026-12-03T00:00:00Z"), ZoneOffset.UTC));
    private final FeedbackService service = new FeedbackService(identities, limiter, repository);

    @Test void acceptsOptionsOnlyAndDoesNotPersistIdentity() {
        when(identities.requireKnownUser("clerk-poster")).thenReturn(new UniWorkUser("clerk-poster", UserRole.TASK_POSTER));
        service.submit("clerk-poster", new FeedbackRequest(List.of(FeedbackArea.UI_UX_DESIGN, FeedbackArea.UI_UX_DESIGN), null));
        verify(repository).save(any(UUID.class), eq(UserRole.TASK_POSTER), eq(List.of(FeedbackArea.UI_UX_DESIGN)), isNull());
    }

    @Test void acceptsWrittenFeedbackOnlyAndTrimsIt() {
        when(identities.requireKnownUser("clerk-student")).thenReturn(new UniWorkUser("clerk-student", UserRole.STUDENT));
        service.submit("clerk-student", new FeedbackRequest(null, "  Better search  "));
        verify(repository).save(any(UUID.class), eq(UserRole.STUDENT), eq(List.of()), eq("Better search"));
    }

    @Test void rejectsEmptyFeedbackAndUnknownUser() {
        when(identities.requireKnownUser("clerk-student")).thenReturn(new UniWorkUser("clerk-student", UserRole.STUDENT));
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class,
                () -> service.submit("clerk-student", new FeedbackRequest(List.of(), "  "))).getStatus());
        when(identities.requireKnownUser("unknown")).thenThrow(new ApiException(HttpStatus.FORBIDDEN, "USER_PROFILE_REQUIRED", "Unknown"));
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> service.submit("unknown", new FeedbackRequest(List.of(FeedbackArea.OTHER), null))).getStatus());
        verifyNoInteractions(repository);
    }

    @Test void enforcesWordAndAreaLimitsAtApiBoundary() {
        var validator = Validation.buildDefaultValidatorFactory().getValidator();
        assertTrue(validator.validate(new FeedbackRequest(List.of(), "word ".repeat(200))).isEmpty());
        assertTrue(validator.validate(new FeedbackRequest(List.of(), "word ".repeat(201))).stream()
                .anyMatch(violation -> violation.getPropertyPath().toString().equals("thoughts")));
        assertTrue(validator.validate(new FeedbackRequest(Arrays.asList((FeedbackArea) null), "ok")).stream()
                .anyMatch(violation -> violation.getPropertyPath().toString().contains("areas")));
    }

    @Test void limitsRepeatedSubmissionsWithoutWritingFeedback() {
        when(identities.requireKnownUser("clerk-student")).thenReturn(new UniWorkUser("clerk-student", UserRole.STUDENT));
        var request = new FeedbackRequest(List.of(FeedbackArea.OTHER), null);
        service.submit("clerk-student", request);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, assertThrows(ApiException.class,
                () -> service.submit("clerk-student", request)).getStatus());
        verify(repository, times(1)).save(any(UUID.class), any(UserRole.class), anyList(), any());
    }
}
