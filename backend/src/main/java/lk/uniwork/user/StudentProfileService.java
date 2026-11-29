package lk.uniwork.user;

import lk.uniwork.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StudentProfileService {
    private final UserRepository users;
    private final StudentProfileRepository profiles;
    private final PiiEncryptionService encryption;
    private final lk.uniwork.identity.IdentityVerificationService verification;
    private final lk.uniwork.identity.R2ProfileImageStorage imageStorage;
    public StudentProfileService(UserRepository users, StudentProfileRepository profiles, PiiEncryptionService encryption,
            lk.uniwork.identity.IdentityVerificationService verification, lk.uniwork.identity.R2ProfileImageStorage imageStorage) {
        this.users = users; this.profiles = profiles; this.encryption = encryption; this.verification=verification; this.imageStorage=imageStorage;
    }
    @Transactional
    public StudentProfileResponse save(String subject, StudentProfileRequest request) {
        UniWorkUser user = users.findByClerkUserId(subject).orElse(null);
        if (request.primaryCategory() == null) throw new ApiException(HttpStatus.BAD_REQUEST, "PRIMARY_CATEGORY_REQUIRED", "Choose your primary work category.");
        if (user != null && user.getRole() != UserRole.STUDENT) throw new ApiException(HttpStatus.FORBIDDEN, "STUDENT_ROLE_REQUIRED", "This account cannot become a Student.");
        if (user == null) user = users.save(new UniWorkUser(subject, UserRole.STUDENT));
        String address = encryption.encrypt(request.address().trim());
        String nic = encryption.encrypt(request.nic().trim().toUpperCase());
        StudentProfile profile = profiles.findById(user.getId()).orElse(null);
        if (profile != null) verification.requireNicUnchanged(user.getId(), encryption.decrypt(profile.getNicCiphertext()), request.nic());
        if (profile == null) profile = profiles.save(new StudentProfile(user, clean(request.fullName()), request.age(), request.gender(), address,
                clean(request.phoneNumber()), nic, clean(request.university()), clean(request.faculty()), request.primaryCategory()));
        else profile.update(clean(request.fullName()), request.age(), request.gender(), address, clean(request.phoneNumber()), nic,
                clean(request.university()), clean(request.faculty()), request.primaryCategory());
        return response(profile);
    }
    @Transactional(readOnly = true)
    public StudentProfileResponse get(String subject) {
        UniWorkUser user = users.findByClerkUserId(subject).orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN,
                "STUDENT_PROFILE_REQUIRED", "Complete Student onboarding before accessing this profile."));
        if (user.getRole() != UserRole.STUDENT) throw new ApiException(HttpStatus.FORBIDDEN, "STUDENT_ROLE_REQUIRED", "This feature is available to Students only.");
        StudentProfile profile = profiles.findByUserClerkUserId(subject)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "STUDENT_PROFILE_INCOMPLETE", "Complete your Student profile to continue."));
        return response(profile);
    }
    private StudentProfileResponse response(StudentProfile p) {
        return new StudentProfileResponse(p.getId(), p.getFullName(), p.getAge(), p.getGender(), encryption.decrypt(p.getAddressCiphertext()),
                p.getPhoneNumber(), encryption.decrypt(p.getNicCiphertext()), p.getUniversity(), p.getFaculty(), p.getCreatedAt(), p.getUpdatedAt(),
                verification.status(p.getId()).status(), p.getPrimaryCategory(), imageStorage.publicUrl(p.getProfileImageKey()));
    }
    private String clean(String value) { return value.trim(); }
}
