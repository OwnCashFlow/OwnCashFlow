package io.github.owncashflow.actionview;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.actionview.Action.Actor;
import io.github.owncashflow.entry.EntryValues;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.user.CurrentUser.Membership;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The log of actions. The access rules let only the owner read it, and no endpoint changes it. */
@RestController
@RequestMapping("/api/v1/households/{householdId}/actions")
class ActionController {

    private static final int MAX_LIMIT = 100_000;

    private final ActionRepository actionRepository;

    ActionController(ActionRepository actionRepository) {
        this.actionRepository = actionRepository;
    }

    /** Newest first. The limit is 1 to 100,000. */
    @GetMapping
    ActionsResponse actions(@RequestParam(defaultValue = "200") int limit, @RequestAttribute Membership household) {
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new InvalidInputException("The limit must be between 1 and 100000.");
        }
        // One more than asked for shows whether there are more.
        List<Action> actions = actionRepository.findNewest(household.householdId(), limit + 1);
        return new ActionsResponse(
                actions.size() > limit, actions.stream().limit(limit).map(ActionResponse::of).toList());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    record ActionsResponse(boolean hasMore, List<ActionResponse> actions) {

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "ActionsResponse[]";
        }
    }

    /** What happened on the host has no actor. */
    record ActionResponse(
            UUID id,
            Instant happenedAt,
            ActionType type,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Actor actor,
            EntryActionResponse entry) {

        static ActionResponse of(Action action) {
            return new ActionResponse(
                    action.id(),
                    action.happenedAt(),
                    action.type(),
                    action.actor(),
                    new EntryActionResponse(
                            action.entryId(), action.entryExists(), action.oldValues(), action.newValues()));
        }
    }

    /** An added entry has no old values, and a deleted one no new values. */
    record EntryActionResponse(
            UUID id,
            boolean exists,
            @JsonProperty("old") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryValues oldValues,
            @JsonProperty("new") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryValues newValues) {
    }
}
