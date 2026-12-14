package lk.uniwork.user;

import lk.uniwork.identity.IdentityVerificationService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Service
public class PublicStudentService {
    private final StudentProfileRepository profiles;
    private final StudentProfessionalProfileRepository professional;
    private final IdentityVerificationService verification;
    private final JdbcTemplate db;
    private final lk.uniwork.identity.R2ProfileImageStorage imageStorage;
    public PublicStudentService(StudentProfileRepository profiles, StudentProfessionalProfileRepository professional,
                                IdentityVerificationService verification, JdbcTemplate db, lk.uniwork.identity.R2ProfileImageStorage imageStorage) {
        this.profiles = profiles; this.professional = professional; this.verification = verification; this.db = db; this.imageStorage=imageStorage;
    }
    @Transactional(readOnly = true)
    public List<PublicStudentProfile> byCategory(StudentCategory category) {
        return professional.findTop200ByDiscoverableTrue().stream()
                .map(value -> toPublic(value.getUserId())).filter(value -> value.primaryCategory() == category).toList();
    }
    @Transactional(readOnly = true)
    public PublicStudentProfile get(UUID id) {
        var value = professional.findByUserId(id).filter(StudentProfessionalProfile::isDiscoverable)
                .orElseThrow(() -> new lk.uniwork.common.ApiException(org.springframework.http.HttpStatus.NOT_FOUND, "STUDENT_NOT_FOUND", "This student profile is not available."));
        return toPublic(value.getUserId());
    }
    private PublicStudentProfile toPublic(UUID id) {
        var profile = profiles.findById(id).orElseThrow();
        var details = professional.findByUserId(id).orElseThrow();
        long completed = db.queryForObject("select count(*) from task_executions e join tasks t on t.task_id=e.task_id where e.student_user_id=? and t.status='COMPLETED'", Long.class, id);
        return new PublicStudentProfile(id, profile.getFullName(), details.getPrimaryLocation(), details.getProfessionalSummary(), profile.getPrimaryCategory(), 0, 0, verification.status(id).status().equals("VERIFIED"), imageStorage.publicUrl(profile.getProfileImageKey()), completed, StudentAchievement.level(completed));
    }
}
