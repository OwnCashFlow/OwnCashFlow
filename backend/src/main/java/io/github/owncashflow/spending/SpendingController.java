package io.github.owncashflow.spending;

import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.spending.Spending.SpendingCategory;
import io.github.owncashflow.spending.Spending.SpendingPayer;
import io.github.owncashflow.spending.SpendingService.SpendingNotFoundException;
import io.github.owncashflow.user.CurrentUser;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The spendings of the caller's household. Every member can add, change and delete them, also those of others. */
@RestController
@RequestMapping("/api/v1/spendings")
class SpendingController {

    private final SpendingService spendingService;

    SpendingController(SpendingService spendingService) {
        this.spendingService = spendingService;
    }

    /** Both dates are included. */
    @GetMapping
    List<SpendingResponse> spendings(
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate to,
            @AuthenticationPrincipal CurrentUser user) {
        return spendingService.between(user.membership().householdId(), from, to).stream()
                .map(spending -> SpendingResponse.of(spending, user.membership().baseCurrency()))
                .toList();
    }

    @GetMapping("/recent")
    List<SpendingResponse> recentSpendings(@AuthenticationPrincipal CurrentUser user) {
        return spendingService.recent(user.membership().householdId()).stream()
                .map(spending -> SpendingResponse.of(spending, user.membership().baseCurrency()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SpendingResponse addSpending(@RequestBody SpendingRequest spending, @AuthenticationPrincipal CurrentUser user) {
        return SpendingResponse.of(
                spendingService.add(user.membership(), spending), user.membership().baseCurrency());
    }

    @GetMapping("/{id}")
    SpendingResponse spending(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser user) {
        return SpendingResponse.of(
                spendingService.find(user.membership().householdId(), id), user.membership().baseCurrency());
    }

    /** Replaces everything, so what is missing in the request is removed. */
    @PutMapping("/{id}")
    SpendingResponse changeSpending(
            @PathVariable UUID id,
            @RequestBody SpendingRequest spending,
            @AuthenticationPrincipal CurrentUser user) {
        return SpendingResponse.of(
                spendingService.change(user.membership(), id, spending), user.membership().baseCurrency());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteSpending(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser user) {
        spendingService.delete(user.membership().householdId(), id);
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
}
