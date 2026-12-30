package io.github.owncashflow.actionview;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.github.owncashflow.action.ActionKind;
import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.action.ActionValues;
import io.github.owncashflow.action.BackupValues;
import io.github.owncashflow.actionview.Action.Actor;
import io.github.owncashflow.category.CategoryValues;
import io.github.owncashflow.entry.EntryValues;
import io.github.owncashflow.household.HouseholdValues;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Parameters;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.MemberValues;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.format.annotation.DateTimeFormat;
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
    private final ActionLogService actionLogService;

    ActionController(ActionRepository actionRepository, ActionLogService actionLogService) {
        this.actionRepository = actionRepository;
        this.actionLogService = actionLogService;
    }

    /**
     * Newest first. An action must match the kinds, the members who acted and the days, and any value matches within
     * each of them. Both days are included and one alone is allowed, but they need a time zone, such as Europe/Kyiv.
     * The limit is 1 to 100,000. While the log is off, this gives 404, also for older actions.
     */
    @GetMapping
    ActionsResponse actions(
            @RequestParam(defaultValue = "") List<ActionKind> kind,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate to,
            @RequestParam(required = false) @Nullable String timeZone,
            @RequestParam(defaultValue = "200") int limit,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        if (!actionLogService.isOn()) {
            throw new LogOffException();
        }
        Parameters.refuseEmpty(request);
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new InvalidInputException("The limit must be between 1 and 100000.");
        }
        ActionFilter filter = ActionFilter.of(kind, memberId, from, to, timeZone);
        // One more than asked for shows whether there are more.
        List<Action> actions = actionRepository.findNewest(household.householdId(), filter, limit + 1);
        return new ActionsResponse(
                actions.size() > limit, actions.stream().limit(limit).map(ActionResponse::of).toList());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail logOff(LogOffException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND, "The log is turned off on the server.");
        problem.setProperty("code", "log-off");
        return problem;
    }

    private static class LogOffException extends RuntimeException {
    }

    record ActionsResponse(boolean hasMore, List<ActionResponse> actions) {

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "ActionsResponse[]";
        }
    }

    /**
     * What happened on the host has no actor. The type decides which one of entry, category, member, household and
     * backup is there. Sign-ins and sign-outs, for example, have none of them.
     */
    record ActionResponse(
            UUID id,
            Instant happenedAt,
            ActionType type,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Actor actor,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryActionResponse entry,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable CategoryActionResponse category,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable MemberActionResponse member,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable HouseholdActionResponse household,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable BackupActionResponse backup) {

        static ActionResponse of(Action action) {
            ActionValues before = action.oldValues();
            ActionValues after = action.newValues();
            ActionValues values = after != null ? after : before;
            return new ActionResponse(
                    action.id(),
                    action.happenedAt(),
                    action.type(),
                    action.actor(),
                    values instanceof EntryValues
                            ? new EntryActionResponse(
                                    action.subjectId(), action.entryExists(), (EntryValues) before, (EntryValues) after)
                            : null,
                    values instanceof CategoryValues
                            ? new CategoryActionResponse((CategoryValues) before, (CategoryValues) after)
                            : null,
                    values instanceof MemberValues
                            ? new MemberActionResponse((MemberValues) before, (MemberValues) after)
                            : null,
                    values instanceof HouseholdValues household ? new HouseholdActionResponse(household) : null,
                    values instanceof BackupValues backup ? new BackupActionResponse(backup) : null);
        }
    }

    /** An added entry has no old values, and a deleted one no new values. */
    record EntryActionResponse(
            UUID id,
            boolean exists,
            @JsonProperty("old") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryValues oldValues,
            @JsonProperty("new") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryValues newValues) {
    }

    /** Only a renamed category has old values. */
    record CategoryActionResponse(
            @JsonProperty("old") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable CategoryValues oldValues,
            @JsonProperty("new") CategoryValues newValues) {
    }

    /** Only a changed name has old values. */
    record MemberActionResponse(
            @JsonProperty("old") @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable MemberValues oldValues,
            @JsonProperty("new") MemberValues newValues) {
    }

    record HouseholdActionResponse(@JsonProperty("new") HouseholdValues newValues) {
    }

    record BackupActionResponse(@JsonProperty("new") BackupValues newValues) {
    }
}
