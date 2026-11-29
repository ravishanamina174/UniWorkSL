package lk.uniwork.user;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/student/profile/image")
public class StudentProfileImageController {
    private final StudentProfileImageService service;
    public StudentProfileImageController(StudentProfileImageService service) { this.service=service; }
    @PostMapping(consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String,String> upload(@AuthenticationPrincipal Jwt jwt, @RequestPart("file") MultipartFile file) { return Map.of("profileImageUrl",service.upload(jwt.getSubject(),file)); }
    @DeleteMapping public void remove(@AuthenticationPrincipal Jwt jwt) { service.remove(jwt.getSubject()); }
}
