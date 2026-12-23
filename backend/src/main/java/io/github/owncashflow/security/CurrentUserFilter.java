package io.github.owncashflow.security;

import io.github.owncashflow.session.SessionUser;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.web.authentication.preauth.PreAuthenticatedAuthenticationToken;
import org.springframework.util.function.SingletonSupplier;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates a request with the user of its session. Reads the user from the database every time, so
 * that deactivation and changed rights apply at once. Public endpoints never ask for the user, so they
 * need no database for it.
 */
class CurrentUserFilter extends OncePerRequestFilter {

    /** For users who have changed their temporary password and belong to a household. */
    static final String MEMBER = "MEMBER";

    /** Members who own their household have this in addition to MEMBER. */
    static final String OWNER = "OWNER";

    /** For users who have changed their temporary password, but still have to set up the household. */
    static final String SETUP = "SETUP";

    private final UserRepository userRepository;

    CurrentUserFilter(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        SecurityContextHolder.setDeferredContext(SingletonSupplier.of(() -> securityContext(request)));
        chain.doFilter(request, response);
    }

    private SecurityContext securityContext(HttpServletRequest request) {
        return SessionUser.idFrom(request)
                .flatMap(userRepository::findActive)
                .map(user -> new SecurityContextImpl(
                        new PreAuthenticatedAuthenticationToken(user, null, authorities(user))))
                .orElseGet(SecurityContextImpl::new);
    }

    private static List<GrantedAuthority> authorities(CurrentUser user) {
        if (user.passwordChangeRequired()) {
            return AuthorityUtils.NO_AUTHORITIES;
        }
        if (user.membership() == null) {
            return AuthorityUtils.createAuthorityList(SETUP);
        }
        return user.membership().role() == Role.OWNER
                ? AuthorityUtils.createAuthorityList(MEMBER, OWNER)
                : AuthorityUtils.createAuthorityList(MEMBER);
    }
}
