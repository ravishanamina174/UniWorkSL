package lk.uniwork.user;

import lk.uniwork.common.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.oauth2.jwt.Jwt;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class WorkspaceExtrasTest {
    private final UserIdentityService identities = mock(UserIdentityService.class);
    private final PublicStudentService students = mock(PublicStudentService.class);
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final WorkspaceExtrasController controller = new WorkspaceExtrasController(identities, students, db);
    private final Jwt jwt = Jwt.withTokenValue("test").header("alg", "none").subject("clerk-test").build();

    @Test void achievementThresholds() {
        assertEquals("New Member", StudentAchievement.level(2));
        assertEquals("Starter", StudentAchievement.level(3));
        assertEquals("Bronze", StudentAchievement.level(10));
        assertEquals("Silver", StudentAchievement.level(15));
        assertEquals("Gold", StudentAchievement.level(20));
        assertEquals("Platinum", StudentAchievement.level(30));
        assertEquals("Top Contributor", StudentAchievement.level(50));
    }
    @Test void completedCountUsesExistingExecutionAndCompletedStatus() {
        when(identities.requireStudent("clerk-test")).thenReturn(new UniWorkUser("clerk-test",UserRole.STUDENT));
        when(db.queryForObject(contains("task_executions e join tasks t"),eq(Long.class),any(UUID.class))).thenReturn(10L);
        var result = controller.studentAchievement(jwt);
        assertEquals(10, result.completedTasks());
        assertEquals("Bronze", result.achievement());
        verify(db).queryForObject(contains("t.status='COMPLETED'"),eq(Long.class),any(UUID.class));
    }
    @Test void calendarRequiresCorrectRoleAndValidMonth() {
        when(identities.requireTaskPoster("clerk-test")).thenThrow(new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,"ROLE","Wrong role"));
        assertThrows(ApiException.class, () -> controller.posterCalendar(jwt,2026,12));
        verifyNoInteractions(db);
        when(identities.requireStudent("clerk-test")).thenReturn(new UniWorkUser("clerk-test",UserRole.STUDENT));
        assertThrows(ApiException.class, () -> controller.studentCalendar(jwt,2026,13));
        verifyNoInteractions(db);
    }
    @Test void calendarBindsColomboMonthAsJdbcTimestampsForBothRoles() {
        var user = new UniWorkUser("clerk-test", UserRole.TASK_POSTER);
        when(identities.requireTaskPoster("clerk-test")).thenReturn(user);
        when(identities.requireStudent("clerk-test")).thenReturn(user);
        when(db.query(anyString(), any(RowMapper.class), any(UUID.class), any(Timestamp.class), any(Timestamp.class)))
                .thenAnswer(invocation -> new ArrayList<WorkspaceExtrasController.CalendarEvent>());

        assertTrue(controller.posterCalendar(jwt, 2026, 12).isEmpty());
        assertTrue(controller.studentCalendar(jwt, 2026, 12).isEmpty());
        var from = Timestamp.from(Instant.parse("2026-11-30T18:30:00Z"));
        var until = Timestamp.from(Instant.parse("2026-12-31T18:30:00Z"));
        verify(db, times(4)).query(anyString(), any(RowMapper.class), eq(user.getId()), eq(from), eq(until));
        verify(db, times(2)).query(contains("left join direct_tasks d on d.task_id=t.task_id"), any(RowMapper.class), eq(user.getId()), eq(from), eq(until));
        verify(db, times(2)).query(contains("d.task_id is null"), any(RowMapper.class), eq(user.getId()), eq(from), eq(until));
    }
    @Test void savingRequiresDiscoverableProfileAndScopedPoster() {
        UUID student = UUID.randomUUID();
        when(identities.requireTaskPoster("clerk-test")).thenReturn(new UniWorkUser("clerk-test",UserRole.TASK_POSTER));
        when(students.get(student)).thenThrow(new ApiException(org.springframework.http.HttpStatus.NOT_FOUND,"STUDENT_NOT_FOUND","Unavailable"));
        assertThrows(ApiException.class, () -> controller.save(jwt,student));
        verifyNoInteractions(db);
    }
}
