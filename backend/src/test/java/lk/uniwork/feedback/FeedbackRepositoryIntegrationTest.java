package lk.uniwork.feedback;

import lk.uniwork.user.UserRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Run only against a disposable, empty PostgreSQL database. All changes are rolled back. */
@EnabledIfEnvironmentVariable(named = "UNIWORK_FEEDBACK_TEST_DB_URL", matches = ".+")
class FeedbackRepositoryIntegrationTest {
    @Test void migrationAndRepositoryPersistOnlyAnonymousFields() throws Exception {
        String url = System.getenv("UNIWORK_FEEDBACK_TEST_DB_URL");
        String user = System.getenv().getOrDefault("UNIWORK_FEEDBACK_TEST_DB_USER", "postgres");
        try (var connection = DriverManager.getConnection(url, user, "")) {
            connection.setAutoCommit(false);
            try {
                var db = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
                db.execute(Files.readString(Path.of("src/main/resources/db/migration/V23__anonymous_platform_feedback.sql")));
                var feedback = new FeedbackRepository(db, new ObjectMapper());
                UUID id = UUID.randomUUID();
                feedback.save(id, UserRole.STUDENT, List.of(FeedbackArea.SAFETY_TRUST), "Improve safety guidance");
                var record = db.queryForMap("select user_type, selected_areas::text as areas, feedback_text, submitted_at from platform_feedback where feedback_id = ?", id);
                assertEquals("STUDENT", record.get("user_type"));
                assertEquals("[\"SAFETY_TRUST\"]", record.get("areas"));
                assertEquals("Improve safety guidance", record.get("feedback_text"));
                assertEquals(5, db.queryForObject("select count(*) from information_schema.columns where table_name = 'platform_feedback'", Integer.class));
            } finally {
                connection.rollback();
            }
        }
    }
}
