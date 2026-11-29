package lk.uniwork.identity;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.net.URI;

/** Public profile images use their own bucket credentials; NIC storage remains isolated. */
@Component
public class R2ProfileImageStorage {
    private final String accountId, accessKey, secret, bucket, endpoint, baseUrl;
    public R2ProfileImageStorage(@Value("${uniwork.identity.r2-account-id:}") String accountId,
            @Value("${uniwork.profile-images.r2-access-key-id:}") String accessKey,
            @Value("${uniwork.profile-images.r2-secret-access-key:}") String secret,
            @Value("${uniwork.profile-images.r2-bucket-name:uniworksl}") String bucket,
            @Value("${uniwork.identity.r2-endpoint:}") String endpoint,
            @Value("${uniwork.profile-images.r2-base-url:}") String baseUrl) {
        this.accountId=accountId; this.accessKey=accessKey; this.secret=secret; this.bucket=bucket; this.endpoint=endpoint; this.baseUrl=baseUrl;
    }
    private S3Client client() {
        if (accountId.isBlank() || accessKey.isBlank() || secret.isBlank()) throw new IllegalStateException("Public profile image storage is not configured.");
        String url=endpoint.isBlank()?"https://"+accountId+".r2.cloudflarestorage.com":endpoint;
        return S3Client.builder().endpointOverride(URI.create(url)).region(Region.of("auto"))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey,secret))).forcePathStyle(true).build();
    }
    public void put(String key, byte[] bytes) {
        try (S3Client s3=client()) { s3.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType("image/jpeg").cacheControl("public, max-age=31536000, immutable").build(), RequestBody.fromBytes(bytes)); }
    }
    public void delete(String key) { if (key==null || !key.startsWith("student-profiles/")) return; try(S3Client s3=client()) { s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build()); } }
    public String publicUrl(String key) { return key==null || key.isBlank() || baseUrl.isBlank()?null:baseUrl.replaceAll("/$","")+"/"+key; }
}
