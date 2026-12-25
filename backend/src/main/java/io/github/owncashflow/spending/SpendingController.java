package io.github.owncashflow.spending;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.spending.Spending.SpendingCategory;
import io.github.owncashflow.spending.Spending.SpendingPayer;
import io.github.owncashflow.spending.SpendingService.SpendingNotFoundException;
import io.github.owncashflow.spending.SpendingSummary.Interval;
import io.github.owncashflow.user.CurrentUser.Membership;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The spendings of a household. Every member can add, change and delete them, also those of others. */
@RestController
@RequestMapping("/api/v1/households/{householdId}/spendings")
class SpendingController {

    private final SpendingService spendingService;

    SpendingController(SpendingService spendingService) {
        this.spendingService = spendingService;
    }

    /**
     * Newest date first. Both dates are included. A spending must match the categories and the payers, and any value
     * matches within each of them. With a limit, only the newest ones.
     */
    @GetMapping
    List<SpendingResponse> spendings(
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> paidBy,
            @RequestParam(required = false) @Nullable Integer limit,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        refuseEmptyParameters(request);
        SpendingFilter filter = new SpendingFilter(from, to, categoryId, withoutCategory, paidBy);
        return spendingService.matching(household.householdId(), filter, limit).stream()
                .map(spending -> SpendingResponse.of(spending, household.baseCurrency()))
                .toList();
    }

    /** The same choice of spendings as in the list, added up in the base currency. */
    @GetMapping("/summary")
    SummaryResponse summary(
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate to,
            @RequestParam Interval interval,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> paidBy,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        refuseEmptyParameters(request);
        SpendingFilter filter = new SpendingFilter(from, to, categoryId, withoutCategory, paidBy);
        return SummaryResponse.of(
                spendingService.summary(household.householdId(), filter, interval), household.baseCurrency());
    }

    /** Spring treats them as missing, so an empty filter would return everything. */
    private static void refuseEmptyParameters(HttpServletRequest request) {
        if (request.getParameterMap().values().stream().flatMap(Arrays::stream).anyMatch(String::isBlank)) {
            throw new InvalidInputException("A parameter must not be empty. Leave it out instead.");
        }
    }

    @GetMapping("/recent")
    List<SpendingResponse> recentSpendings(@RequestAttribute Membership household) {
        return spendingService.recent(household.householdId()).stream()
                .map(spending -> SpendingResponse.of(spending, household.baseCurrency()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SpendingResponse addSpending(@RequestBody SpendingRequest spending, @RequestAttribute Membership household) {
        return SpendingResponse.of(spendingService.add(household, spending), household.baseCurrency());
    }

    @GetMapping("/{id}")
    SpendingResponse spending(@PathVariable UUID id, @RequestAttribute Membership household) {
        return SpendingResponse.of(spendingService.find(household.householdId(), id), household.baseCurrency());
    }

    /** Replaces everything, so what is missing in the request is removed. */
    @PutMapping("/{id}")
    SpendingResponse changeSpending(
            @PathVariable UUID id,
            @RequestBody SpendingRequest spending,
            @RequestAttribute Membership household) {
        return SpendingResponse.of(spendingService.change(household, id, spending), household.baseCurrency());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteSpending(@PathVariable UUID id, @RequestAttribute Membership household) {
        spendingService.delete(household.householdId(), id);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail spendingNotFound(SpendingNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Your household has no such spending.");
    }

    /** Amounts and rates are text, so that no client loses digits. */
    record SpendingResponse(
            UUID id,
            LocalDate spentOn,
            String amount,
            String currency,
            String exchangeRate,
            RateDirection rateDirection,
            String baseAmount,
            @Nullable SpendingCategory category,
            SpendingPayer paidBy,
            @Nullable String note) {

        static SpendingResponse of(Spending spending, String baseCurrency) {
            return new SpendingResponse(
                    spending.id(),
                    spending.spentOn(),
                    Money.formatAmount(spending.amount(), Currencies.decimals(spending.currency())),
                    spending.currency(),
                    Money.formatRate(spending.exchangeRate()),
                    spending.rateDirection(),
                    Money.formatAmount(spending.baseAmount(), Currencies.decimals(baseCurrency)),
                    spending.category(),
                    spending.paidBy(),
                    spending.note());
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "SpendingResponse[id=" + id + "]";
        }
    }

    /** Amounts are in the base currency. They and the shares are text, so that no client loses digits. */
    record SummaryResponse(
            String total, long count, List<CategoryTotalResponse> byCategory, List<PeriodTotalResponse> overTime) {

        static SummaryResponse of(SpendingSummary summary, String baseCurrency) {
            int decimals = Currencies.decimals(baseCurrency);
            return new SummaryResponse(
                    Money.formatAmount(summary.total(), decimals),
                    summary.count(),
                    summary.byCategory().stream()
                            .map(category -> new CategoryTotalResponse(
                                    category.category(),
                                    Money.formatAmount(category.amount(), decimals),
                                    category.share().toPlainString()))
                            .toList(),
                    summary.overTime().stream()
                            .map(period -> new PeriodTotalResponse(
                                    period.start(), Money.formatAmount(period.amount(), decimals)))
                            .toList());
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "SummaryResponse[]";
        }
    }

    /** Spendings without a category have an entry without that field. */
    record CategoryTotalResponse(
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable SpendingCategory category,
            String amount,
            String share) {
    }

    record PeriodTotalResponse(LocalDate start, String amount) {
    }
}
