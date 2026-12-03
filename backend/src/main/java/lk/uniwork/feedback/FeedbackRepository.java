package lk.uniwork.feedback;

import lk.uniwork.user.UserRole;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

@Repository
public class FeedbackRepository {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    public FeedbackRepository(JdbcTemplate db, ObjectMapper mapper) {
        this.db = db;
        this.mapper = mapper;
    }

    public void save(UUID id, UserRole role, List<FeedbackArea> areas, String thoughts) {
        String selectedAreas = mapper.writeValueAsString(areas.stream().map(Enum::name).toList());
        db.update("insert into platform_feedback(feedback_id,user_type,selected_areas,feedback_text) values(?,?,?::jsonb,?)",
                id, role.name(), selectedAreas, thoughts);
    }
}
