package lk.uniwork.feedback;

import lk.uniwork.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;

@Component
public class FeedbackRateLimiter {
    private static final long HOUR_MS = 3_600_000;
    private static final long MIN_INTERVAL_MS = 30_000;
    private final Map<String, ArrayDeque<Long>> recent = new HashMap<>();
    private final byte[] salt = new byte[32];
    private final Clock clock;

    public FeedbackRateLimiter() { this(Clock.systemUTC()); }

    FeedbackRateLimiter(Clock clock) {
        this.clock = clock;
        new SecureRandom().nextBytes(salt);
    }

    public synchronized void check(String subject) {
        long now = clock.millis();
        recent.values().removeIf(times -> { prune(times, now); return times.isEmpty(); });
        String key = key(subject);
        ArrayDeque<Long> times = recent.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        if ((!times.isEmpty() && now - times.getLast() < MIN_INTERVAL_MS) || times.size() >= 5) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "FEEDBACK_RATE_LIMITED", "Please wait before sending more feedback.");
        }
        times.addLast(now);
    }

    private static void prune(ArrayDeque<Long> times, long now) {
        while (!times.isEmpty() && now - times.getFirst() >= HOUR_MS) times.removeFirst();
    }

    private String key(String subject) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(salt);
            return HexFormat.of().formatHex(digest.digest(subject.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }
}
