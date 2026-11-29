package lk.uniwork.user;

import lk.uniwork.common.ApiException;
import lk.uniwork.identity.R2ProfileImageStorage;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.UUID;

@Service
public class StudentProfileImageService {
    private static final long MAX_BYTES=5L*1024*1024;
    private static final int MAX_DIMENSION=6000, OUTPUT_SIZE=512;
    private final UserIdentityService identities;
    private final StudentProfileRepository profiles;
    private final R2ProfileImageStorage storage;
    public StudentProfileImageService(UserIdentityService identities, StudentProfileRepository profiles, R2ProfileImageStorage storage) { this.identities=identities; this.profiles=profiles; this.storage=storage; }

    @Transactional
    public String upload(String subject, MultipartFile file) {
        var student=identities.requireStudent(subject);
        var profile=profiles.findById(student.getId()).orElseThrow(()->new ApiException(HttpStatus.FORBIDDEN,"STUDENT_PROFILE_REQUIRED","Complete your Student profile before adding a picture."));
        if (file==null || file.isEmpty() || file.getSize()>MAX_BYTES) throw invalid();
        try (var input=ImageIO.createImageInputStream(file.getInputStream())) {
            if (input==null) throw invalid();
            var readers=ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalid();
            var reader=readers.next();
            try {
                reader.setInput(input, true, true);
                String format=reader.getFormatName().toLowerCase();
                if (!format.equals("jpeg") && !format.equals("jpg") && !format.equals("png") && !format.equals("webp")) throw invalid();
                int width=reader.getWidth(0), height=reader.getHeight(0);
                if (width<64 || height<64 || width>MAX_DIMENSION || height>MAX_DIMENSION || (long)width*height>20_000_000L) throw invalid();
                BufferedImage source=reader.read(0);
                int side=Math.min(source.getWidth(),source.getHeight()), x=(source.getWidth()-side)/2, y=(source.getHeight()-side)/2;
                BufferedImage output=new BufferedImage(OUTPUT_SIZE,OUTPUT_SIZE,BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics=output.createGraphics();
                graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                graphics.setRenderingHint(RenderingHints.KEY_RENDERING,RenderingHints.VALUE_RENDER_QUALITY);
                graphics.drawImage(source,0,0,OUTPUT_SIZE,OUTPUT_SIZE,x,y,x+side,y+side,Color.WHITE,null); graphics.dispose();
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                if (!ImageIO.write(output,"jpeg",bytes)) throw invalid();
                String key="student-profiles/"+student.getId()+"/"+UUID.randomUUID()+".jpg";
                try { storage.put(key,bytes.toByteArray()); }
                catch (RuntimeException failure) { throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"PROFILE_IMAGE_STORAGE_UNAVAILABLE","Your picture could not be saved. Please try again later."); }
                String publicUrl=storage.publicUrl(key);
                if (publicUrl==null) { try { storage.delete(key); } catch (RuntimeException ignored) { } throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"PROFILE_IMAGE_PUBLIC_URL_NOT_CONFIGURED","Profile image storage is not fully configured. Please try again later."); }
                String previous=profile.getProfileImageKey(); profile.setProfileImageKey(key);
                if (previous!=null) deleteAfterCommit(previous);
                return publicUrl;
            } finally { reader.dispose(); }
        } catch (ApiException exception) { throw exception; }
        catch (Exception exception) { throw invalid(); }
    }
    @Transactional
    public void remove(String subject) {
        var student=identities.requireStudent(subject);
        var profile=profiles.findById(student.getId()).orElseThrow(()->new ApiException(HttpStatus.FORBIDDEN,"STUDENT_PROFILE_REQUIRED","Complete your Student profile before changing your picture."));
        String previous=profile.getProfileImageKey(); profile.setProfileImageKey(null);
        if (previous!=null) deleteAfterCommit(previous);
    }
    private void deleteAfterCommit(String key) {
        Runnable delete=()->{try{storage.delete(key);}catch(RuntimeException ignored){/* A failed deletion leaves only an orphan in the owned prefix. */}};
        if (org.springframework.transaction.support.TransactionSynchronizationManager.isSynchronizationActive()) org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(new org.springframework.transaction.support.TransactionSynchronization(){@Override public void afterCommit(){delete.run();}});
        else delete.run();
    }
    private ApiException invalid() { return new ApiException(HttpStatus.BAD_REQUEST,"INVALID_PROFILE_IMAGE","Choose a JPG, PNG or WebP image under 5 MB with dimensions between 64 and 6000 pixels."); }
}
