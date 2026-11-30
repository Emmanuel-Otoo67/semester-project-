package com.libtrack.support.api;

import com.libtrack.platform.auth.StaffIdentityRepository;
import com.libtrack.platform.auth.StaffIdentityService;
import com.libtrack.platform.auth.StudentIdentityRepository;
import com.libtrack.platform.auth.StudentIdentityService;
import com.libtrack.platform.config.SecurityConfig;
import com.libtrack.platform.errors.ApiExceptionHandler;
import com.libtrack.support.service.SupportEmailService;
import com.libtrack.support.service.SupportRequestThrottle;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.concurrent.atomic.AtomicBoolean;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@WebMvcTest(SupportController.class)
@Import({SecurityConfig.class, ApiExceptionHandler.class, SupportAuthorizationTest.TestBeans.class})
class SupportAuthorizationTest {
    @Autowired MockMvc mvc;
    @Autowired RecordingSupportEmailService supportEmailService;
    @Autowired TestSupportRequestThrottle throttle;

    @BeforeEach void resetFakes() { supportEmailService.clear(); throttle.setAllowed(true); }

    @Test
    void acceptsValidAnonymousSupportRequestAndAcknowledgesIt() throws Exception {
        mvc.perform(post("/api/v1/public/support").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Ama Mensah\",\"email\":\"ama@example.com\",\"subject\":\"Help\",\"message\":\"Please help\",\"website\":\"\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accepted").value(true));
        assertEquals(1, supportEmailService.sent.size());
    }

    @Test
    void rejectsMalformedPayloadBeforeSending() throws Exception {
        mvc.perform(post("/api/v1/public/support").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"bad\",\"subject\":\"\",\"message\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors").exists());
        assertTrue(supportEmailService.sent.isEmpty());
    }

    @Test
    void rejectsLineBreaksInSubjectToPreventHeaderInjection() throws Exception {
        mvc.perform(post("/api/v1/public/support").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Ama\",\"email\":\"ama@example.com\",\"subject\":\"Help\\r\\nBcc:bad@example.com\",\"message\":\"Please help\"}"))
                .andExpect(status().isBadRequest());
        assertTrue(supportEmailService.sent.isEmpty());
    }

    @Test
    void discardsHoneypotSubmissionWithoutSending() throws Exception {
        mvc.perform(post("/api/v1/public/support").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Bot\",\"email\":\"bot@example.com\",\"subject\":\"Hi\",\"message\":\"Text\",\"website\":\"filled\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accepted").value(true));
        assertTrue(supportEmailService.sent.isEmpty());
        assertEquals(0, throttle.checks);
    }

    @Test
    void rejectsSubmissionAfterThrottleLimit() throws Exception {
        throttle.setAllowed(false);
        mvc.perform(post("/api/v1/public/support").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Ama\",\"email\":\"ama@example.com\",\"subject\":\"Help\",\"message\":\"Please help\",\"website\":\"\"}"))
                .andExpect(status().isTooManyRequests());
        assertTrue(supportEmailService.sent.isEmpty());
    }

    @Test
    void keepsExistingApiRoutesProtected() throws Exception {
        mvc.perform(get("/api/v1/members")).andExpect(status().isUnauthorized());
    }

    @Test
    void supportRouteDoesNotRunJwtAuthenticationEvenWhenAStaleBearerTokenIsPresent() throws Exception {
        mvc.perform(get("/api/v1/public/support").header("Authorization", "Bearer stale-token"))
                .andExpect(status().isMethodNotAllowed());
    }

    static class RecordingSupportEmailService implements SupportEmailService {
        final java.util.List<SupportRequest> sent = new java.util.ArrayList<>();
        @Override public void send(SupportRequest request) { sent.add(request); }
        void clear() { sent.clear(); }
    }

    static class TestSupportRequestThrottle extends SupportRequestThrottle {
        private final AtomicBoolean allowed = new AtomicBoolean(true);
        int checks;
        void setAllowed(boolean value) { allowed.set(value); checks = 0; }
        @Override public boolean allow(String client) { checks++; return allowed.get(); }
    }

    @TestConfiguration
    static class TestBeans {
        @Bean RecordingSupportEmailService supportEmailService() { return new RecordingSupportEmailService(); }
        @Bean TestSupportRequestThrottle supportRequestThrottle() { return new TestSupportRequestThrottle(); }
        @Bean StaffIdentityService staffIdentityService() { return new StaffIdentityService((StaffIdentityRepository) null, new StandardEnvironment()); }
        @Bean StudentIdentityService studentIdentityService() { return new StudentIdentityService((StudentIdentityRepository) null); }
        @Bean JwtDecoder jwtDecoder() { return token -> { throw new UnsupportedOperationException("No JWT token expected in this test."); }; }
    }
}
