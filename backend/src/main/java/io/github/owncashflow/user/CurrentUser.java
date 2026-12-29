package io.github.owncashflow.user;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The active user who sent the request, as stored in the database at that moment. */
public record CurrentUser(
        UUID id,
        String username,
        String displayName,
        boolean passwordChangeRequired,
        /* Null until the household is set up. */
        @Nullable Membership membership) {

    /** The last one tells whether the user has confirmed knowing about the log of actions. */
    public record Membership(
            UUID householdId, String householdName, String baseCurrency, Role role, boolean logNoticeConfirmed) {
    }

    /** Whether nothing is left to do before using the app: changing the password or setting up the household. */
    public boolean isReady() {
        return !passwordChangeRequired && membership != null;
    }
}
