package com.labresource.platform.common.config;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.DefaultCorsProcessor;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

import java.util.Map;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class CorsConfigTests {

    private static final String FRONTEND_ORIGIN = "http://localhost:5173";

    @Test
    void allowsPatchPreflightForExistingBookingWorkflowFromConfiguredFrontend() throws Exception {
        CorsConfiguration configuration = corsConfiguration();
        MockHttpServletRequest request = preflightRequest(FRONTEND_ORIGIN);
        MockHttpServletResponse response = new MockHttpServletResponse();

        boolean allowed = new DefaultCorsProcessor().processRequest(configuration, request, response);

        assertThat(allowed).isTrue();
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(response.getHeader("Access-Control-Allow-Origin")).isEqualTo(FRONTEND_ORIGIN);
        assertThat(response.getHeader("Access-Control-Allow-Methods")).contains("PATCH");
        assertThat(response.getHeader("Access-Control-Allow-Headers")).contains("Authorization");
        assertThat(response.getHeader("Access-Control-Allow-Credentials")).isNull();
    }

    @Test
    void allowsLocalhost3000AndConfiguredProductionOriginsWithoutTrailingSlashes() throws Exception {
        CorsConfig corsConfig = new CorsConfig();
        ReflectionTestUtils.setField(corsConfig, "configuredOrigins", "https://lab-platform.vercel.app/, https://*.preview.vercel.app");
        ReflectionTestUtils.setField(corsConfig, "frontendUrl", "https://custom-portal.example.org/");

        CorsConfiguration configuration = corsConfig.buildCorsConfiguration();

        MockHttpServletResponse local3000Response = new MockHttpServletResponse();
        assertThat(new DefaultCorsProcessor().processRequest(configuration, preflightRequest("http://localhost:3000"), local3000Response)).isTrue();
        assertThat(local3000Response.getHeader("Access-Control-Allow-Origin")).isEqualTo("http://localhost:3000");

        MockHttpServletResponse vercelResponse = new MockHttpServletResponse();
        assertThat(new DefaultCorsProcessor().processRequest(configuration, preflightRequest("https://lab-platform.vercel.app"), vercelResponse)).isTrue();
        assertThat(vercelResponse.getHeader("Access-Control-Allow-Origin")).isEqualTo("https://lab-platform.vercel.app");
        assertThat(corsConfig.getAllowedOriginPatterns()).contains("https://custom-portal.example.org");
        assertThat(configuration.getExposedHeaders()).contains("Content-Disposition");
    }

    @Test
    void rejectsPatchPreflightFromOriginsOutsideTheExistingAllowlist() throws Exception {
        CorsConfiguration configuration = corsConfiguration();
        MockHttpServletRequest request = preflightRequest("https://untrusted.example");
        MockHttpServletResponse response = new MockHttpServletResponse();

        boolean allowed = new DefaultCorsProcessor().processRequest(configuration, request, response);

        assertThat(allowed).isFalse();
        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getHeader("Access-Control-Allow-Origin")).isNull();
    }

    private CorsConfiguration corsConfiguration() {
        ExposedCorsRegistry registry = new ExposedCorsRegistry();
        new CorsConfig().addCorsMappings(registry);
        return registry.configurations().get("/api/**");
    }

    private MockHttpServletRequest preflightRequest(String origin) {
        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/api/bookings/42/cancel");
        request.addHeader("Origin", origin);
        request.addHeader("Access-Control-Request-Method", "PATCH");
        request.addHeader("Access-Control-Request-Headers", "Authorization, Content-Type");
        return request;
    }

    private static class ExposedCorsRegistry extends CorsRegistry {
        private Map<String, CorsConfiguration> configurations() {
            return getCorsConfigurations();
        }
    }
}
