package lk.uniwork.notification;

import lk.uniwork.user.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class NotificationServiceTest {
    @Test void eventInsertionUsesAnIdempotencyKeyScopedToTheRecipient() {
        var db=mock(JdbcTemplate.class); var identities=mock(UserIdentityService.class); var service=new NotificationService(db,identities);
        var recipient=java.util.UUID.randomUUID(); service.create(recipient,"task:1:STARTED:STUDENT","TASK","Task started","Task started.","TASK","1");
        var sql=org.mockito.ArgumentCaptor.forClass(String.class);
        verify(db).update(sql.capture(),any(),any(),any(),any(),any(),any(),any(),any());
        assertTrue(sql.getValue().contains("on conflict(recipient_user_id,event_key) do nothing"));
    }

    @Test void unreadQueriesAreScopedToTheAuthenticatedRecipient() {
        var db=mock(JdbcTemplate.class); var identities=mock(UserIdentityService.class); var user=new UniWorkUser("clerk-student",UserRole.STUDENT);
        when(identities.requireKnownUser("clerk-student")).thenReturn(user);
        when(db.queryForObject(anyString(),eq(Long.class),eq(user.getId()))).thenReturn(2L);
        var service=new NotificationService(db,identities);
        assertEquals(2,service.unread("clerk-student"));
        var sql=org.mockito.ArgumentCaptor.forClass(String.class);
        verify(db).queryForObject(sql.capture(),eq(Long.class),eq(user.getId()));
        assertTrue(sql.getValue().contains("recipient_user_id=? and read_at is null"));
    }
}
