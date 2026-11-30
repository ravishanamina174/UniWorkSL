package lk.uniwork.notification;

import lk.uniwork.common.ApiException;
import lk.uniwork.user.UserIdentityService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {
    private final JdbcTemplate db; private final UserIdentityService identities;
    public NotificationService(JdbcTemplate db, UserIdentityService identities) { this.db=db; this.identities=identities; }
    @Transactional
    public void create(UUID recipient, String eventKey, String type, String title, String message, String resourceType, String resourceId) {
        db.update("insert into user_notifications(notification_id,recipient_user_id,event_key,notification_type,title,message,resource_type,resource_id) values(?,?,?,?,?,?,?,?) on conflict(recipient_user_id,event_key) do nothing", UUID.randomUUID(),recipient,eventKey,type,title,message,resourceType,resourceId);
    }
    @Transactional(readOnly=true)
    public List<NotificationResponse> list(String subject) {
        var user=identities.requireKnownUser(subject);
        return db.query("select notification_id,notification_type,title,message,resource_type,resource_id,created_at,read_at from user_notifications where recipient_user_id=? order by created_at desc limit 50", (rs,n)->new NotificationResponse(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3),rs.getString(4),rs.getString(5),rs.getString(6),rs.getTimestamp(7).toInstant(),rs.getTimestamp(8)==null?null:rs.getTimestamp(8).toInstant()),user.getId());
    }
    @Transactional(readOnly=true)
    public List<NotificationResponse> pendingCritical(String subject) {
        var user=identities.requireKnownUser(subject);
        return db.query("select notification_id,notification_type,title,message,resource_type,resource_id,created_at,read_at from user_notifications where recipient_user_id=? and notification_type='TASK_CANCELLATION' and acknowledged_at is null order by created_at asc",
            (rs,n)->new NotificationResponse(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3),rs.getString(4),rs.getString(5),rs.getString(6),rs.getTimestamp(7).toInstant(),rs.getTimestamp(8)==null?null:rs.getTimestamp(8).toInstant()),user.getId());
    }
    @Transactional
    public void acknowledge(String subject, UUID id) {
        var user=identities.requireKnownUser(subject);
        int changed=db.update("update user_notifications set acknowledged_at=now() where notification_id=? and recipient_user_id=? and notification_type='TASK_CANCELLATION' and acknowledged_at is null",id,user.getId());
        if(changed==0 && !Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from user_notifications where notification_id=? and recipient_user_id=? and notification_type='TASK_CANCELLATION')",Boolean.class,id,user.getId())))
            throw new ApiException(HttpStatus.NOT_FOUND,"NOTIFICATION_NOT_FOUND","Notification not found.");
    }
    @Transactional(readOnly=true)
    public long unread(String subject) { return unread(subject,null); }
    @Transactional(readOnly=true)
    public long unread(String subject,String type) { var user=identities.requireKnownUser(subject); return type==null?db.queryForObject("select count(*) from user_notifications where recipient_user_id=? and read_at is null",Long.class,user.getId()):db.queryForObject("select count(*) from user_notifications where recipient_user_id=? and read_at is null and notification_type=?",Long.class,user.getId(),type); }
    @Transactional(readOnly=true)
    public java.util.Map<String,Long> unreadCounts(String subject) { var user=identities.requireKnownUser(subject); return db.query("select notification_type,count(*) from user_notifications where recipient_user_id=? and read_at is null group by notification_type",rs->{var counts=new java.util.HashMap<String,Long>();while(rs.next())counts.put(rs.getString(1),rs.getLong(2));return counts;},user.getId()); }
    @Transactional
    public void markRead(String subject, UUID id) { var user=identities.requireKnownUser(subject); int changed=db.update("update user_notifications set read_at=now() where notification_id=? and recipient_user_id=? and read_at is null",id,user.getId()); if(changed==0 && !db.queryForObject("select exists(select 1 from user_notifications where notification_id=? and recipient_user_id=?)",Boolean.class,id,user.getId())) throw new ApiException(HttpStatus.NOT_FOUND,"NOTIFICATION_NOT_FOUND","Notification not found."); }
    @Transactional
    public void markAllRead(String subject) { var user=identities.requireKnownUser(subject); db.update("update user_notifications set read_at=now() where recipient_user_id=? and read_at is null",user.getId()); }
}
