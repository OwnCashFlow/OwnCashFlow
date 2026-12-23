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

    public record Membership(UUID householdId, String householdName, String baseCurrency, Role role) {
    }

    /** Whether nothing is left to do before using the app: changing the password or setting up the household. */
    public boolean isReady() {
        return !passwordChangeRequired && membership != null;
    }
}
