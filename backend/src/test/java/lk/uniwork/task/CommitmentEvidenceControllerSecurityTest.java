package lk.uniwork.task;
import lk.uniwork.security.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
@WebMvcTest(CommitmentEvidenceController.class) @Import(SecurityConfig.class)
class CommitmentEvidenceControllerSecurityTest {
 @Autowired MockMvc mvc;
 @MockitoBean AdminAuthorization admin;
 @MockitoBean CommitmentEvidenceService service;
 @Test void evidenceRequiresAuthenticationAndAdminQueueRequiresAdmin() throws Exception {
  String id="10000000-0000-0000-0000-000000000001";
  mvc.perform(get("/api/v1/tasks/"+id+"/evidence")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/v1/admin/commitment-reviews").with(jwt())).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/admin/commitment-reviews/"+id+"/decisions").with(jwt()).contentType("application/json").content("{\"responsibility\":\"STUDENT\",\"reason\":\"test\",\"expectedRevision\":0}")).andExpect(status().isForbidden());
 }
}
