package io.github.owncashflow.entry;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.entry.EntriesByMonth.YearTotal;
import io.github.owncashflow.entry.Entry.EntryCategory;
import io.github.owncashflow.entry.Entry.EntryMember;
import io.github.owncashflow.entry.EntryService.EntryNotFoundException;
import io.github.owncashflow.entry.EntrySummary.Interval;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.user.CurrentUser.Membership;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.format.annotation.DateTimeFormat;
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

/** The entries of a household. Every member can add, change and delete them, also those of others. */
@RestController
@RequestMapping("/api/v1/households/{householdId}/entries")
class EntryController {

    private final EntryService entryService;

    EntryController(EntryService entryService) {
        this.entryService = entryService;
    }

    /**
     * Newest date first. Both dates are included. An entry must match the categories and the members, and any value
     * matches within each of them. With a limit, only the newest ones.
     */
    @GetMapping
    List<EntryResponse> entries(
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            @RequestParam(required = false) @Nullable Integer limit,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        refuseEmptyParameters(request);
        EntryFilter filter = new EntryFilter(from, to, categoryId, withoutCategory, memberId);
        return entryService.matching(household.householdId(), filter, limit).stream()
                .map(entry -> EntryResponse.of(entry, household.baseCurrency()))
                .toList();
    }

    /** The same choice of entries as in the list, added up in the base currency. */
    @GetMapping("/summary")
    SummaryResponse summary(
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = ISO.DATE) LocalDate to,
            @RequestParam Interval interval,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        refuseEmptyParameters(request);
        EntryFilter filter = new EntryFilter(from, to, categoryId, withoutCategory, memberId);
        return SummaryResponse.of(
                entryService.summary(household.householdId(), filter, interval), household.baseCurrency());
    }

    /** The matching entries of all time, added up in the base currency by category, year and month. */
    @GetMapping("/by-month")
    ByMonthResponse entriesByMonth(
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        refuseEmptyParameters(request);
        EntryFilter filter = EntryFilter.ofAnyDate(categoryId, withoutCategory, memberId);
        return ByMonthResponse.of(
                entryService.byMonth(household.householdId(), filter), household.baseCurrency());
    }

    /** Spring treats them as missing, so an empty filter would return everything. */
    private static void refuseEmptyParameters(HttpServletRequest request) {
        if (request.getParameterMap().values().stream().flatMap(Arrays::stream).anyMatch(String::isBlank)) {
            throw new InvalidInputException("A parameter must not be empty. Leave it out instead.");
        }
    }

    @GetMapping("/recent")
    List<EntryResponse> recentEntries(@RequestAttribute Membership household) {
        return entryService.recent(household.householdId()).stream()
                .map(entry -> EntryResponse.of(entry, household.baseCurrency()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    EntryResponse addEntry(@RequestBody EntryRequest entry, @RequestAttribute Membership household) {
        return EntryResponse.of(entryService.add(household, entry), household.baseCurrency());
    }

    @GetMapping("/{id}")
    EntryResponse entry(@PathVariable UUID id, @RequestAttribute Membership household) {
        return EntryResponse.of(entryService.find(household.householdId(), id), household.baseCurrency());
    }

    /** Replaces everything, so what is missing in the request is removed. */
    @PutMapping("/{id}")
    EntryResponse changeEntry(
            @PathVariable UUID id,
            @RequestBody EntryRequest entry,
            @RequestAttribute Membership household) {
        return EntryResponse.of(entryService.change(household, id, entry), household.baseCurrency());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteEntry(@PathVariable UUID id, @RequestAttribute Membership household) {
        entryService.delete(household.householdId(), id);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail entryNotFound(EntryNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Your household has no such spending.");
    }

    /** Amounts and rates are text, so that no client loses digits. */
    record EntryResponse(
            UUID id,
            LocalDate date,
            String amount,
            String currency,
            String exchangeRate,
            RateDirection rateDirection,
            String baseAmount,
            @Nullable EntryCategory category,
            EntryMember member,
            @Nullable String note) {

        static EntryResponse of(Entry entry, String baseCurrency) {
            return new EntryResponse(
                    entry.id(),
                    entry.date(),
                    Money.formatAmount(entry.amount(), Currencies.decimals(entry.currency())),
                    entry.currency(),
                    Money.formatRate(entry.exchangeRate()),
                    entry.rateDirection(),
                    Money.formatAmount(entry.baseAmount(), Currencies.decimals(baseCurrency)),
                    entry.category(),
                    entry.member(),
                    entry.note());
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "EntryResponse[id=" + id + "]";
        }
    }

    /** Amounts are in the base currency. They and the shares are text, so that no client loses digits. */
    record SummaryResponse(
            String total, long count, List<CategoryTotalResponse> byCategory, List<PeriodTotalResponse> overTime) {

        static SummaryResponse of(EntrySummary summary, String baseCurrency) {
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

    /** Entries without a category have an item without that field. */
    record CategoryTotalResponse(
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryCategory category,
            String amount,
            String share) {
    }

    record PeriodTotalResponse(LocalDate start, String amount) {
    }

    /**
     * Amounts are in the base currency, as text, so that no client loses digits. Only years and months with entries
     * are there, oldest first. The largest category comes first.
     */
    record ByMonthResponse(String total, List<YearTotalResponse> years, List<CategoryYearsResponse> categories) {

        static ByMonthResponse of(EntriesByMonth entries, String baseCurrency) {
            int decimals = Currencies.decimals(baseCurrency);
            return new ByMonthResponse(
                    Money.formatAmount(entries.total(), decimals),
                    YearTotalResponse.of(entries.years(), decimals),
                    entries.categories().stream()
                            .map(category -> new CategoryYearsResponse(
                                    category.category(),
                                    Money.formatAmount(category.amount(), decimals),
                                    YearTotalResponse.of(category.years(), decimals)))
                            .toList());
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "ByMonthResponse[]";
        }
    }

    /** Entries without a category have an item without that field. */
    record CategoryYearsResponse(
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryCategory category,
            String amount,
            List<YearTotalResponse> years) {
    }

    record YearTotalResponse(int year, String amount, List<MonthTotalResponse> months) {

        static List<YearTotalResponse> of(List<YearTotal> years, int decimals) {
            return years.stream()
                    .map(year -> new YearTotalResponse(
                            year.year(),
                            Money.formatAmount(year.amount(), decimals),
                            year.months().stream()
                                    .map(month -> new MonthTotalResponse(
                                            month.month().toString(), Money.formatAmount(month.amount(), decimals)))
                                    .toList()))
                    .toList();
        }
    }

    /** The month is like "2026-12". */
    record MonthTotalResponse(String month, String amount) {
    }
}
