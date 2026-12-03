package lk.uniwork.task;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RequestWordLimitTest {
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test void taskTitleAndDescriptionHaveWordLimits() {
        TaskRequest request = new TaskRequest(words(21), words(201), BigDecimal.valueOf(2500),
                LocalDateTime.now().plusDays(1), "Colombo", BigDecimal.valueOf(6.9), BigDecimal.valueOf(79.8), Set.of("help"));
        var violations = validator.validate(request);
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("title")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("description")));
    }

    @Test void directQuoteDescriptionHasWordLimit() {
        DirectTaskDtos.Create request = new DirectTaskDtos.Create("student", words(201), Instant.now().plusSeconds(3600),
                BigDecimal.valueOf(2500), "Colombo", BigDecimal.valueOf(6.9), BigDecimal.valueOf(79.8), null);
        assertTrue(validator.validate(request).stream().anyMatch(v -> v.getPropertyPath().toString().equals("description")));
    }

    @Test void acceptsSinhalaAndEnglishAtLimit() {
        TaskRequest request = new TaskRequest(words(20), String.join(" ", Collections.nCopies(200, "වැඩ")),
                BigDecimal.valueOf(2500), LocalDateTime.now().plusDays(1), "Colombo",
                BigDecimal.valueOf(6.9), BigDecimal.valueOf(79.8), Set.of("help"));
        assertTrue(validator.validate(request).isEmpty());
    }

    private static String words(int count) { return String.join(" ", Collections.nCopies(count, "work")); }
}
