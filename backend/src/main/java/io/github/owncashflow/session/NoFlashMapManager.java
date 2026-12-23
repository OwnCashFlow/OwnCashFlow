package io.github.owncashflow.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.FlashMap;
import org.springframework.web.servlet.FlashMapManager;

/**
 * Replaces Spring MVC's default, which reads the session on every request to pass data across redirects.
 * This API has no redirects, and public endpoints must not depend on the session table.
 */
@Component("flashMapManager")
class NoFlashMapManager implements FlashMapManager {

    @Override
    public @Nullable FlashMap retrieveAndUpdate(HttpServletRequest request, HttpServletResponse response) {
        return null;
    }

    @Override
    public void saveOutputFlashMap(FlashMap flashMap, HttpServletRequest request, HttpServletResponse response) {
        // Only redirects have something to save.
    }
}
