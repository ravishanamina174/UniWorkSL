package lk.uniwork.user;

import lk.uniwork.identity.R2ProfileImageStorage;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Optional;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class StudentProfileImageServiceTest {
    @Test void replacesAndRemovesOnlyTheOwnedProfileObject() throws Exception {
        var identities=mock(UserIdentityService.class); var profiles=mock(StudentProfileRepository.class); var storage=mock(R2ProfileImageStorage.class);
        var student=new UniWorkUser("student",UserRole.STUDENT); var profile=mock(StudentProfile.class);
        when(identities.requireStudent("student")).thenReturn(student); when(profiles.findById(student.getId())).thenReturn(Optional.of(profile));
        when(profile.getProfileImageKey()).thenReturn("student-profiles/old.jpg","student-profiles/new.jpg"); when(storage.publicUrl(anyString())).thenReturn("https://images.example/student-profiles/new.jpg");
        var service=new StudentProfileImageService(identities,profiles,storage);
        var input=new ByteArrayOutputStream(); ImageIO.write(new BufferedImage(128,128,BufferedImage.TYPE_INT_RGB),"jpeg",input);
        var file=new MockMultipartFile("file","portrait.jpg","image/jpeg",input.toByteArray());
        assertTrue(service.upload("student",file).endsWith("new.jpg"));
        verify(storage).put(startsWith("student-profiles/"),any()); verify(storage).delete("student-profiles/old.jpg");
        service.remove("student"); verify(profile).setProfileImageKey(null); verify(storage).delete("student-profiles/new.jpg");
    }
}
