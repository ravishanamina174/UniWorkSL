package lk.uniwork.user;

import lk.uniwork.common.ApiException;
import lk.uniwork.task.TaskStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.sql.Timestamp;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class WorkspaceExtrasController {
    private static final Logger log = LoggerFactory.getLogger(WorkspaceExtrasController.class);
    public record CalendarEvent(UUID taskId, UUID directTaskId, String title, Instant scheduledAt, String locationAddress, String status, boolean direct) {}
    private final UserIdentityService identities;
    private final PublicStudentService publicStudents;
    private final JdbcTemplate db;
    public WorkspaceExtrasController(UserIdentityService identities, PublicStudentService publicStudents, JdbcTemplate db) {
        this.identities = identities; this.publicStudents = publicStudents; this.db = db;
    }
    @GetMapping("/poster/saved-students")
    public List<PublicStudentProfile> saved(@AuthenticationPrincipal Jwt jwt) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        return db.queryForList("select student_user_id from saved_students where poster_user_id=? order by saved_at desc", UUID.class, poster)
                .stream().map(id -> {
                    try { return publicStudents.get(id); } catch (ApiException unavailable) { return null; }
                }).filter(java.util.Objects::nonNull).toList();
    }
    @PutMapping("/poster/saved-students/{studentId}")
    public void save(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID studentId) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        publicStudents.get(studentId);
        db.update("insert into saved_students(poster_user_id,student_user_id) values(?,?) on conflict do nothing", poster, studentId);
    }
    @DeleteMapping("/poster/saved-students/{studentId}")
    public void unsave(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID studentId) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        db.update("delete from saved_students where poster_user_id=? and student_user_id=?", poster, studentId);
    }
    @GetMapping("/poster/achievement") public StudentAchievement posterAchievement(@AuthenticationPrincipal Jwt jwt) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        long count = db.queryForObject("select count(*) from task_executions e join tasks t on t.task_id=e.task_id where t.poster_user_id=? and t.status='COMPLETED'", Long.class, poster);
        return new StudentAchievement(count, StudentAchievement.level(count));
    }
    @GetMapping("/student/achievement") public StudentAchievement studentAchievement(@AuthenticationPrincipal Jwt jwt) {
        UUID student = identities.requireStudent(jwt.getSubject()).getId();
        return achievement(student);
    }
    @GetMapping("/poster/students/{studentId}/achievement") public StudentAchievement associatedStudentAchievement(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID studentId) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        boolean associated = Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from task_applications a join tasks t on t.task_id=a.task_id where t.poster_user_id=? and a.student_user_id=? union select 1 from direct_tasks d where d.poster_user_id=? and d.student_user_id=?)", Boolean.class, poster, studentId, poster, studentId));
        if (!associated) throw new ApiException(HttpStatus.NOT_FOUND, "STUDENT_NOT_FOUND", "Student task association not found.");
        return achievement(studentId);
    }
    public StudentAchievement achievement(UUID student) {
        long count = db.queryForObject("select count(*) from task_executions e join tasks t on t.task_id=e.task_id where e.student_user_id=? and t.status='COMPLETED'", Long.class, student);
        return new StudentAchievement(count, StudentAchievement.level(count));
    }
    @GetMapping("/poster/calendar") public List<CalendarEvent> posterCalendar(@AuthenticationPrincipal Jwt jwt, @RequestParam int year, @RequestParam int month) {
        UUID poster = identities.requireTaskPoster(jwt.getSubject()).getId();
        validateMonth(year, month);
        return calendar(poster, true, year, month);
    }
    @GetMapping("/student/calendar") public List<CalendarEvent> studentCalendar(@AuthenticationPrincipal Jwt jwt, @RequestParam int year, @RequestParam int month) {
        UUID student = identities.requireStudent(jwt.getSubject()).getId();
        validateMonth(year, month);
        return calendar(student, false, year, month);
    }
    private static void validateMonth(int year, int month) {
        if (year < 2000 || year > 2100 || month < 1 || month > 12) throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_MONTH","Choose a valid calendar month.");
    }
    private List<CalendarEvent> calendar(UUID userId, boolean poster, int year, int month) {
        try {
            return loadCalendar(userId, poster, year, month);
        } catch (DataAccessException exception) {
            Throwable cause = exception;
            while (cause.getCause() != null) cause = cause.getCause();
            String sqlState = cause instanceof java.sql.SQLException sqlException ? sqlException.getSQLState() : "unknown";
            log.error("Calendar database query failed: SQLState={}, cause={}", sqlState, cause.getClass().getSimpleName());
            throw exception;
        }
    }
    private List<CalendarEvent> loadCalendar(UUID userId, boolean poster, int year, int month) {
        var start = java.time.LocalDate.of(year, month, 1).atStartOfDay(java.time.ZoneId.of("Asia/Colombo")).toInstant();
        var end = java.time.LocalDate.of(year, month, 1).plusMonths(1).atStartOfDay(java.time.ZoneId.of("Asia/Colombo")).toInstant();
        String owner = poster ? "t.poster_user_id=?" : "exists(select 1 from task_applications a where a.task_id=t.task_id and a.student_user_id=? and a.status='ACCEPTED')";
        // JdbcTemplate passes varargs through setObject; PostgreSQL JDBC does not bind Instant.
        var from = Timestamp.from(start);
        var until = Timestamp.from(end);
        var tasks = db.query("select t.task_id,d.direct_task_id,t.title,t.scheduled_at,t.location_address,t.status,d.direct_task_id is not null from tasks t left join direct_tasks d on d.task_id=t.task_id where " + owner + " and t.scheduled_at>=? and t.scheduled_at<? order by t.scheduled_at", (rs,n) -> new CalendarEvent(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),rs.getString(3),rs.getTimestamp(4).toInstant(),rs.getString(5),rs.getString(6),rs.getBoolean(7)), userId,from,until);
        String directOwner = poster ? "d.poster_user_id=?" : "d.student_user_id=?";
        tasks.addAll(db.query("select d.direct_task_id,d.description,d.scheduled_at,d.location_address,d.status from direct_tasks d where " + directOwner + " and d.task_id is null and d.scheduled_at>=? and d.scheduled_at<? order by d.scheduled_at", (rs,n) -> new CalendarEvent(null,rs.getObject(1,UUID.class),rs.getString(2),rs.getTimestamp(3).toInstant(),rs.getString(4),rs.getString(5),true), userId,from,until));
        return tasks.stream().sorted(Comparator.comparing(CalendarEvent::scheduledAt)).toList();
    }
}
