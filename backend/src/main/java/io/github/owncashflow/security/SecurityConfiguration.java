package io.github.owncashflow.security;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfiguration {

    /** Every public endpoint is listed here; everything else is denied until sign-in exists. */
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .authorizeHttpRequests(requests -> requests
                        // Lets errors keep their status; a direct request to /error is still denied.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/actuator/health", "/api/v1/status").permitAll()
                        .anyRequest().denyAll())
                // Otherwise every denied request creates a session to replay it after sign-in.
                .requestCache(AbstractHttpConfigurer::disable)
                .build();
    }
}
