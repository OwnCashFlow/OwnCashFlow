package io.github.owncashflow.spending;

import io.github.owncashflow.user.CurrentUser;
import java.time.LocalDate;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** The rates that the caller's household used last, as suggestions for its next spendings. */
@RestController
class ExchangeRateController {

    private final SpendingService spendingService;

    ExchangeRateController(SpendingService spendingService) {
        this.spendingService = spendingService;
    }

    @GetMapping("/api/v1/exchange-rates")
    List<ExchangeRateResponse> exchangeRates(@AuthenticationPrincipal CurrentUser user) {
        return spendingService.lastRates(user.membership()).stream()
                .map(ExchangeRateResponse::of)
                .toList();
    }

    /** The rate is text, so that no client loses digits. */
    record ExchangeRateResponse(String currency, String rate, RateDirection direction, LocalDate spentOn) {

        static ExchangeRateResponse of(LastRate last) {
            return new ExchangeRateResponse(
                    last.currency(), Money.formatRate(last.rate()), last.direction(), last.spentOn());
        }
    }
}
