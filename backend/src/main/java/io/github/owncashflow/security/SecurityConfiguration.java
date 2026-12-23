package io.github.owncashflow.security;

import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.session.web.http.HeaderHttpSessionIdResolver;
import org.springframework.session.web.http.HttpSessionIdResolver;

@Configuration
class SecurityConfiguration {

    /** Lists every endpoint that is open to non-members, or only to the owner. All others need a member. */
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http, UserRepository userRepository, AccessProblems accessProblems) throws Exception {
        return http
                .authorizeHttpRequests(requests -> requests
                        // Lets errors keep their status; a direct request to /error is still rejected.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/actuator/health", "/api/v1/status").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/session").permitAll()
                        .requestMatchers("/api/v1/session").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/v1/account/password").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/currencies")
                        .hasAnyAuthority(CurrentUserFilter.SETUP, CurrentUserFilter.MEMBER)
                        .requestMatchers(HttpMethod.POST, "/api/v1/household").hasAuthority(CurrentUserFilter.SETUP)
                        .requestMatchers(HttpMethod.GET, "/api/v1/household/members")
                        .hasAuthority(CurrentUserFilter.MEMBER)
                        .requestMatchers("/api/v1/household/members/**").hasAuthority(CurrentUserFilter.OWNER)
                        .anyRequest().hasAuthority(CurrentUserFilter.MEMBER))
                .addFilterAfter(new CurrentUserFilter(userRepository), SecurityContextHolderFilter.class)
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(accessProblems)
                        .accessDeniedHandler(accessProblems))
                // Not needed: a foreign website can't make a browser send the header with the session ID.
                .csrf(AbstractHttpConfigurer::disable)
                // Signing out is DELETE /api/v1/session.
                .logout(AbstractHttpConfigurer::disable)
                // Otherwise every rejected request creates a session to replay it after sign-in.
                .requestCache(AbstractHttpConfigurer::disable)
                .build();
    }

    /** Reads the session ID from the X-Auth-Token header, and only from there: cookies are ignored. */
    @Bean
    HttpSessionIdResolver sessionIdResolver() {
        return HeaderHttpSessionIdResolver.xAuthToken();
    }

    /** Uses bcrypt, and stores the algorithm with each hash so that it can be changed later. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
