package io.github.owncashflow.entry;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.entry.EntriesByMonth.KindTotals;
import io.github.owncashflow.entry.EntriesByMonth.Totals;
import io.github.owncashflow.entry.EntriesByMonth.YearTotal;
import io.github.owncashflow.entry.Entry.EntryCategory;
import io.github.owncashflow.entry.Entry.EntryMember;
import io.github.owncashflow.entry.EntryService.EntryNotFoundException;
import io.github.owncashflow.entry.EntrySummary.Interval;
import io.github.owncashflow.entry.EntrySummary.KindSummary;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Parameters;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
     * Newest date first. Both dates are included, and leaving out both means all dates. An entry must match the kind,
     * the categories and the members, and any value matches within each of them. The kind of the spendings includes
     * refunds. With a note, only entries whose note contains that text, ignoring case and the kind of apostrophe.
     * With a limit, only the newest ones.
     */
    @GetMapping
    List<EntryResponse> entries(
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate to,
            @RequestParam(required = false) @Nullable CategoryKind kind,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            @RequestParam(required = false) @Nullable String note,
            @RequestParam(required = false) @Nullable Integer limit,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        Parameters.refuseEmpty(request);
        EntryFilter filter = EntryFilter.of(from, to, kind, categoryId, withoutCategory, memberId, note);
        return entryService.matching(household.householdId(), filter, limit).stream()
                .map(entry -> EntryResponse.of(entry, household.baseCurrency()))
                .toList();
    }

    /** The same choice of entries as in the list, and in the same order, as an Excel file. */
    @GetMapping(path = "/export", produces = EntryWorkbook.MEDIA_TYPE)
    Resource exportEntries(
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate to,
            @RequestParam(required = false) @Nullable CategoryKind kind,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            @RequestParam(required = false) @Nullable String note,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        Parameters.refuseEmpty(request);
        EntryFilter filter = EntryFilter.of(from, to, kind, categoryId, withoutCategory, memberId, note);
        List<Entry> entries = entryService.matching(household.householdId(), filter, null);
        // Complete before the answer starts, so that a failure is an error and not a broken file.
        return new ByteArrayResource(EntryWorkbook.of(entries, household.baseCurrency()));
    }

    /**
     * The same choice of entries as in the list, added up in the base currency. Without an interval, not over time.
     * An interval needs both dates.
     */
    @GetMapping("/summary")
    SummaryResponse summary(
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) @Nullable LocalDate to,
            @RequestParam(required = false) @Nullable Interval interval,
            @RequestParam(required = false) @Nullable CategoryKind kind,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            @RequestParam(required = false) @Nullable String note,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        Parameters.refuseEmpty(request);
        if (interval != null && from == null && to == null) {
            // The answer would have a hundred years of periods.
            throw new InvalidInputException("An interval needs both dates.");
        }
        EntryFilter filter = EntryFilter.of(from, to, kind, categoryId, withoutCategory, memberId, note);
        return SummaryResponse.of(
                entryService.summary(household.householdId(), filter, interval), household.baseCurrency());
    }

    /** The matching entries of all time, added up in the base currency by category, year and month. */
    @GetMapping("/by-month")
    ByMonthResponse entriesByMonth(
            @RequestParam(required = false) @Nullable CategoryKind kind,
            @RequestParam(defaultValue = "") List<UUID> categoryId,
            @RequestParam(defaultValue = "false") boolean withoutCategory,
            @RequestParam(defaultValue = "") List<UUID> memberId,
            HttpServletRequest request,
            @RequestAttribute Membership household) {
        Parameters.refuseEmpty(request);
        EntryFilter filter = EntryFilter.of(null, null, kind, categoryId, withoutCategory, memberId, null);
        return ByMonthResponse.of(
                entryService.byMonth(household.householdId(), filter), household.baseCurrency());
    }

    @GetMapping("/recent")
    List<EntryResponse> recentEntries(@RequestAttribute Membership household) {
        return entryService.recent(household.householdId()).stream()
                .map(entry -> EntryResponse.of(entry, household.baseCurrency()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    EntryResponse addEntry(
            @RequestBody EntryRequest entry,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        return EntryResponse.of(entryService.add(household, user.id(), entry), household.baseCurrency());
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
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        return EntryResponse.of(entryService.change(household, user.id(), id, entry), household.baseCurrency());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteEntry(
            @PathVariable UUID id,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        entryService.delete(household, user.id(), id);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail entryNotFound(EntryNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Your household has no such entry.");
    }

    /** Amounts and rates are text, so that no client loses digits. */
    record EntryResponse(
            UUID id,
            EntryType type,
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
                    entry.type(),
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

    /**
     * Amounts are in the base currency. They and the shares are text, so that no client loses digits. The difference
     * is income minus spendings, and refunds are subtracted from the spendings, so every amount can be negative.
     */
    record SummaryResponse(
            long count, String difference, KindSummaryResponse income, KindSummaryResponse spendings) {

        static SummaryResponse of(EntrySummary summary, String baseCurrency) {
            int decimals = Currencies.decimals(baseCurrency);
            return new SummaryResponse(
                    summary.count(),
                    Money.formatAmount(summary.difference(), decimals),
                    KindSummaryResponse.of(summary.income(), decimals),
                    KindSummaryResponse.of(summary.spendings(), decimals));
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "SummaryResponse[]";
        }
    }

    /** The largest category comes first. Without an interval in the request, overTime is missing. */
    record KindSummaryResponse(
            String total,
            long count,
            List<CategoryTotalResponse> byCategory,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable List<PeriodTotalResponse> overTime) {

        static KindSummaryResponse of(KindSummary summary, int decimals) {
            return new KindSummaryResponse(
                    Money.formatAmount(summary.total(), decimals),
                    summary.count(),
                    summary.byCategory().stream()
                            .map(category -> new CategoryTotalResponse(
                                    category.category(),
                                    Money.formatAmount(category.amount(), decimals),
                                    category.share() == null ? null : category.share().toPlainString()))
                            .toList(),
                    summary.overTime() == null ? null : summary.overTime().stream()
                            .map(period -> new PeriodTotalResponse(
                                    period.start(), Money.formatAmount(period.amount(), decimals)))
                            .toList());
        }
    }

    /**
     * Entries without a category have an item without that field. The share is a percentage of the sum of all
     * positive categories, and missing for a category of zero or less.
     */
    record CategoryTotalResponse(
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable EntryCategory category,
            String amount,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String share) {
    }

    record PeriodTotalResponse(LocalDate start, String amount) {
    }

    /**
     * Amounts are in the base currency, as text, so that no client loses digits. Every one can be negative, as in the
     * summary. Only years and months with entries are there, oldest first.
     */
    record ByMonthResponse(TotalsResponse difference, KindTotalsResponse income, KindTotalsResponse spendings) {

        static ByMonthResponse of(EntriesByMonth entries, String baseCurrency) {
            int decimals = Currencies.decimals(baseCurrency);
            return new ByMonthResponse(
                    TotalsResponse.of(entries.difference(), decimals),
                    KindTotalsResponse.of(entries.income(), decimals),
                    KindTotalsResponse.of(entries.spendings(), decimals));
        }

        /** Spring logs response bodies at debug level, so the private content is left out. */
        @Override
        public String toString() {
            return "ByMonthResponse[]";
        }
    }

    record TotalsResponse(String total, List<YearTotalResponse> years) {

        static TotalsResponse of(Totals totals, int decimals) {
            return new TotalsResponse(
                    Money.formatAmount(totals.total(), decimals), YearTotalResponse.of(totals.years(), decimals));
        }
    }

    /** The largest category comes first. */
    record KindTotalsResponse(String total, List<YearTotalResponse> years, List<CategoryYearsResponse> categories) {

        static KindTotalsResponse of(KindTotals kind, int decimals) {
            return new KindTotalsResponse(
                    Money.formatAmount(kind.all().total(), decimals),
                    YearTotalResponse.of(kind.all().years(), decimals),
                    kind.categories().stream()
                            .map(category -> new CategoryYearsResponse(
                                    category.category(),
                                    Money.formatAmount(category.totals().total(), decimals),
                                    YearTotalResponse.of(category.totals().years(), decimals)))
                            .toList());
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
