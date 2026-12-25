package io.github.owncashflow.security;

import io.github.owncashflow.security.HouseholdAccess.HouseholdNotFoundException;
import io.github.owncashflow.user.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Answers requests that the access rules reject. */
@Component
class AccessProblems implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final JsonMapper jsonMapper;

    AccessProblems(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    /** No valid session. */
    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
            throws IOException {
        write(response, ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Sign in first."));
    }

    /** Signed in, but not allowed. The code of a 403 tells the client what to do next. */
    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException exception)
            throws IOException {
        if (exception instanceof HouseholdNotFoundException) {
            write(response, ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "You have no such household."));
            return;
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        ProblemDetail problem;
        if (authentication != null && authentication.getPrincipal() instanceof CurrentUser user && !user.isReady()) {
            problem = user.passwordChangeRequired()
                    ? forbidden("password-change-required", "Change your password first.")
                    : forbidden("setup-required", "Set up your household first.");
        } else {
            problem = forbidden("not-allowed", "You are not allowed to do this.");
        }
        write(response, problem);
    }

    private static ProblemDetail forbidden(String code, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, detail);
        problem.setProperty("code", code);
        return problem;
    }

    private void write(HttpServletResponse response, ProblemDetail problem) throws IOException {
        response.setStatus(problem.getStatus());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        jsonMapper.writeValue(response.getOutputStream(), problem);
    }
}
