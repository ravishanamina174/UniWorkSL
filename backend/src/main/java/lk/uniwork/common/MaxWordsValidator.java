package lk.uniwork.common;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class MaxWordsValidator implements ConstraintValidator<MaxWords, String> {
    private static final java.util.regex.Pattern SPACES = java.util.regex.Pattern.compile("\\s+", java.util.regex.Pattern.UNICODE_CHARACTER_CLASS);
    private int limit;

    @Override
    public void initialize(MaxWords constraint) {
        limit = constraint.value();
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) return true;
        return SPACES.split(value.strip()).length <= limit;
    }
}
