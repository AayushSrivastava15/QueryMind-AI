package com.querymind.auth;

import com.querymind.audit.AuditService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Extracts and verifies Firebase Bearer ID tokens on incoming API requests.
 */
@Component
public class FirebaseAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(FirebaseAuthenticationFilter.class);
    private static final String BEARER_PREFIX = "Bearer ";

    private final TokenVerifier tokenVerifier;
    private final UserProvisioningService userProvisioningService;
    private final AuditService auditService;

    public FirebaseAuthenticationFilter(
            TokenVerifier tokenVerifier,
            UserProvisioningService userProvisioningService,
            AuditService auditService
    ) {
        this.tokenVerifier = tokenVerifier;
        this.userProvisioningService = userProvisioningService;
        this.auditService = auditService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");
        if (!StringUtils.hasText(authHeader) || !authHeader.startsWith(BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (!StringUtils.hasText(token)) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            VerifiedTokenClaims claims = tokenVerifier.verifyIdToken(token);
            SecurityContext principal = userProvisioningService.resolveOrProvisionUser(claims);
            List<SimpleGrantedAuthority> authorities = List.of(
                    new SimpleGrantedAuthority("ROLE_" + principal.role().name())
            );
            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(principal, null, authorities);
            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authentication);
        } catch (InvalidTokenException ex) {
            SecurityContextHolder.clearContext();
            log.warn("Rejected authentication token: {}", ex.getMessage());
            auditService.recordEvent(
                    null,
                    null,
                    null,
                    "AUTH_TOKEN_REJECTED",
                    "DENIED",
                    null,
                    null,
                    "{\"reason\":\"INVALID_OR_EXPIRED_TOKEN\"}"
            );
        }

        filterChain.doFilter(request, response);
    }
}
