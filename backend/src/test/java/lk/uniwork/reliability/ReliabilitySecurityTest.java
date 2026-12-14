package lk.uniwork.reliability;

import lk.uniwork.security.AdminAuthorization;
import lk.uniwork.security.SecurityConfig;
import lk.uniwork.user.UserIdentityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ReliabilityController.class)
@Import({SecurityConfig.class, ResearchSettings.class})
class ReliabilitySecurityTest {
    @Autowired MockMvc mvc;
    @MockitoBean AdminAuthorization admin;
    @MockitoBean UserIdentityService users;
    @MockitoBean JdbcTemplate db;

    @Test void authenticatedAndRoleRestricted() throws Exception {
        mvc.perform(get("/api/v1/reliability/me")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/reliability/summaries")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/reliability/10000000-0000-0000-0000-000000000001")
            .with(jwt())).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/reliability/summaries").with(jwt())
            .contentType("application/json").content("{\"scope\":\"TASK\",\"ids\":[]}"))
            .andExpect(status().isBadRequest());
    }
}
