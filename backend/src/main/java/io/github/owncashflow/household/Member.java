package io.github.owncashflow.household;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.github.owncashflow.user.Role;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A person of a household as the others see them. Inactive members can't sign in. Whether two-factor sign-in is on is
 * null unless the owner asks: other members needn't know whose account is less protected.
 */
record Member(
        UUID userId,
        String username,
        String displayName,
        Role role,
        boolean active,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Boolean twoFactorEnabled) {
}
