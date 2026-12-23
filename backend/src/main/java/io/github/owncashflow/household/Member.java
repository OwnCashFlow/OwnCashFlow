package io.github.owncashflow.household;

import io.github.owncashflow.user.Role;
import java.util.UUID;

/** A person of a household as the others see them. Inactive members can't sign in. */
record Member(UUID userId, String username, String displayName, Role role, boolean active) {
}
