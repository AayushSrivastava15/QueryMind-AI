package com.querymind.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.common.api.ApiError;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Stateless Spring Security configuration enforcing fail-closed Firebase authentication.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

        private final FirebaseAuthenticationFilter firebaseAuthenticationFilter;
        private final ObjectMapper objectMapper;

        public SecurityConfig(
                        FirebaseAuthenticationFilter firebaseAuthenticationFilter,
                        ObjectMapper objectMapper) {
                this.firebaseAuthenticationFilter = firebaseAuthenticationFilter;
                this.objectMapper = objectMapper;
        }

        @Bean
        public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
                http
                                .csrf(AbstractHttpConfigurer::disable)
                                .httpBasic(AbstractHttpConfigurer::disable)
                                .formLogin(AbstractHttpConfigurer::disable)
                                .cors(Customizer.withDefaults())
                                .sessionManagement(session -> session
                                                .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                                .authorizeHttpRequests(auth -> auth
                                                .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR)
                                                .permitAll()
                                                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                                                .requestMatchers("/api/v1/health", "/actuator/health").permitAll()
                                                .requestMatchers("/api/v1/**").authenticated()
                                                .anyRequest().denyAll())
                                .exceptionHandling(ex -> ex
                                                .authenticationEntryPoint((request, response,
                                                                authException) -> writeError(request, response,
                                                                                HttpStatus.UNAUTHORIZED, "UNAUTHORIZED",
                                                                                "Authentication is required."))
                                                .accessDeniedHandler((request, response,
                                                                accessDeniedException) -> writeError(request, response,
                                                                                HttpStatus.FORBIDDEN, "FORBIDDEN",
                                                                                "You do not have permission to access this resource.")))
                                .addFilterBefore(firebaseAuthenticationFilter,
                                                UsernamePasswordAuthenticationFilter.class);

                return http.build();
        }

        private void writeError(
                        HttpServletRequest request,
                        HttpServletResponse response,
                        HttpStatus status,
                        String code,
                        String message) throws IOException {
                Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
                String traceId = attr != null ? attr.toString() : "unknown";
                response.setStatus(status.value());
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                objectMapper.writeValue(response.getWriter(), ApiResponse.error(new ApiError(code, message), traceId));
        }
}
