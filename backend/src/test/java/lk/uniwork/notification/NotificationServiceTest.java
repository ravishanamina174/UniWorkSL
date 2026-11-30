package lk.uniwork.notification;

import lk.uniwork.common.ApiException;
import lk.uniwork.user.UniWorkUser;
import lk.uniwork.user.UserIdentityService;
import lk.uniwork.user.UserRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {
    @Mock JdbcTemplate db;
    @Mock UserIdentityService identities;
    @Mock UniWorkUser user;

    @Test void eventInsertionUsesAnIdempotencyKeyScopedToTheRecipient() {
        var localDb=mock(JdbcTemplate.class); var localIdentities=mock(UserIdentityService.class); var service=new NotificationService(localDb,localIdentities);
        var recipient=UUID.randomUUID(); service.create(recipient,"task:1:STARTED:STUDENT","TASK","Task started","Task started.","TASK","1");
        var sql=org.mockito.ArgumentCaptor.forClass(String.class);
        verify(localDb).update(sql.capture(),any(),any(),any(),any(),any(),any(),any(),any());
        assertTrue(sql.getValue().contains("on conflict(recipient_user_id,event_key) do nothing"));
    }

    @Test void unreadQueriesAreScopedToTheAuthenticatedRecipient() {
        var localDb=mock(JdbcTemplate.class); var localIdentities=mock(UserIdentityService.class); var localUser=new UniWorkUser("clerk-student",UserRole.STUDENT);
        when(localIdentities.requireKnownUser("clerk-student")).thenReturn(localUser);
        when(localDb.queryForObject(anyString(),eq(Long.class),eq(localUser.getId()))).thenReturn(2L);
        var service=new NotificationService(localDb,localIdentities);
        assertEquals(2,service.unread("clerk-student"));
        var sql=org.mockito.ArgumentCaptor.forClass(String.class);
        verify(localDb).queryForObject(sql.capture(),eq(Long.class),eq(localUser.getId()));
        assertTrue(sql.getValue().contains("recipient_user_id=? and read_at is null"));
    }

    @Test void acknowledgementIsScopedToRecipientAndCriticalType() {
        UUID id = UUID.randomUUID(), recipient = UUID.randomUUID();
        when(identities.requireKnownUser("student")).thenReturn(user);
        when(user.getId()).thenReturn(recipient);
        when(db.update(anyString(), eq(id), eq(recipient))).thenReturn(1);
        new NotificationService(db, identities).acknowledge("student", id);
        verify(db).update(contains("recipient_user_id=? and notification_type='TASK_CANCELLATION'"), eq(id), eq(recipient));
    }

    @Test void anotherUsersNotificationCannotBeAcknowledged() {
        UUID id = UUID.randomUUID(), recipient = UUID.randomUUID();
        when(identities.requireKnownUser("student")).thenReturn(user);
        when(user.getId()).thenReturn(recipient);
        when(db.queryForObject(anyString(), eq(Boolean.class), eq(id), eq(recipient))).thenReturn(false);
        assertThrows(ApiException.class, () -> new NotificationService(db, identities).acknowledge("student", id));
    }
}
