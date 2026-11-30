package lk.uniwork.notification;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
@RestController @RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationService service;
    public NotificationController(NotificationService service){this.service=service;}
    @GetMapping public List<NotificationResponse> list(@AuthenticationPrincipal Jwt jwt){return service.list(jwt.getSubject());}
    @GetMapping("/critical") public List<NotificationResponse> critical(@AuthenticationPrincipal Jwt jwt){return service.pendingCritical(jwt.getSubject());}
    @PostMapping("/{id}/acknowledge") public void acknowledge(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){service.acknowledge(jwt.getSubject(),id);}
    @GetMapping("/unread-count") public Map<String,Long> unread(@AuthenticationPrincipal Jwt jwt,@RequestParam(required=false) String type){return Map.of("count",service.unread(jwt.getSubject(),type));}
    @GetMapping("/unread-counts") public Map<String,Long> unreadCounts(@AuthenticationPrincipal Jwt jwt){return service.unreadCounts(jwt.getSubject());}
    @PostMapping("/{id}/read") public void read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){service.markRead(jwt.getSubject(),id);}
    @PostMapping("/read-all") public void readAll(@AuthenticationPrincipal Jwt jwt){service.markAllRead(jwt.getSubject());}
}
