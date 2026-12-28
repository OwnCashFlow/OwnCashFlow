import { getLocale, getTranslations } from "next-intl/server";
import { fetchByMonth } from "@/entries/entries";
import { filtersIn, type FilterParams } from "@/entries/filters";
import { currentMonth } from "@/entries/month";
import { currentPeriod } from "@/entries/period";
import { requireSession } from "@/session/session";
import { ChosenFilterLine } from "../../chosen-filter-line";
import { FilterDialog } from "../filter-dialog";
import { FilterPanel } from "../filter-panel";
import { loadFilters } from "../load-filters";
import { ViewSwitch } from "../view-switch";
import { CategoryTable } from "./category-table";
import { TableFiltersProvider } from "./table-filters-provider";

type Props = {
  searchParams: Promise<FilterParams>;
};

/** The income, the spendings and their difference in each year and month, by category, for the entries that match the filters in the address. */
export default async function TablePage({ searchParams }: Props) {
  const { household } = await requireSession();
  const filters = filtersIn(await searchParams);
  const language = await getLocale();
  const [sums, { choices, names, allOffered }] = await Promise.all([
    fetchByMonth(household.id, filters),
    loadFilters(household.id, filters, language, true),
  ]);
  const t = await getTranslations();

  return (
    <TableFiltersProvider filters={filters}>
      {/* Uses the whole window, because the table can have many columns. */}
      <main className="flex w-full gap-8 px-4 sm:px-8">
        <FilterPanel choices={choices} />
        <div className="flex min-w-0 flex-1 flex-col gap-6 py-4 sm:py-8">
          <h1 className="sr-only">{t("menu.analysis")}</h1>
          <ViewSwitch
            view="table"
            period={currentPeriod()}
            choices={choices}
          />
          <FilterDialog choices={choices} />
          {names && <ChosenFilterLine names={names} allOffered={allOffered} />}
          {sums.difference.years.length === 0 ? (
            <p className="text-muted-foreground">{t("analysis.noEntries")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground">
                {t("analysis.amountsIn", { currency: household.baseCurrency })}
              </p>
              <CategoryTable
                sums={sums}
                withDifference={filters.categories.length === 0}
                currentYear={Number(currentMonth().slice(0, 4))}
              />
            </div>
          )}
        </div>
      </main>
    </TableFiltersProvider>
  );
}
