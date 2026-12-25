package io.github.owncashflow.security;

import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.authorization.AuthorizationResult;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

/**
 * The only place that checks whether the caller belongs to the household in the path. Controllers get the verified
 * membership as the request attribute "household", and never read the ID from the path. A request that was not
 * checked has no such attribute, so it fails.
 */
final class HouseholdAccess implements AuthorizationManager<RequestAuthorizationContext> {

    /** Everything under this path belongs to one household. */
    static final String PATH = "/api/v1/households/{householdId}";

    private static final String VERIFIED_MEMBERSHIP = "household";

    private final boolean ownerOnly;

    private HouseholdAccess(boolean ownerOnly) {
        this.ownerOnly = ownerOnly;
    }

    static HouseholdAccess member() {
        return new HouseholdAccess(false);
    }

    static HouseholdAccess owner() {
        return new HouseholdAccess(true);
    }

    @Override
    public AuthorizationResult authorize(
            Supplier<? extends @Nullable Authentication> authentication, RequestAuthorizationContext context) {
        Authentication caller = authentication.get();
        if (caller == null || !(caller.getPrincipal() instanceof CurrentUser user) || !user.isReady()) {
            return new AuthorizationDecision(false);
        }
        Membership membership = user.membership();
        // Compared as text, so that an ID that isn't valid gets the same answer as an unknown one.
        if (!membership.householdId().toString().equalsIgnoreCase(context.getVariables().get("householdId"))) {
            throw new HouseholdNotFoundException();
        }
        if (ownerOnly && membership.role() != Role.OWNER) {
            return new AuthorizationDecision(false);
        }
        context.getRequest().setAttribute(VERIFIED_MEMBERSHIP, membership);
        return new AuthorizationDecision(true);
    }

    /** Also for households that exist, so that nobody learns that they do. */
    static class HouseholdNotFoundException extends AccessDeniedException {

        HouseholdNotFoundException() {
            super("The caller doesn't belong to the household in the path.");
        }
    }
}
