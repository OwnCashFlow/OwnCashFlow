import { getLocale, getTranslations } from "next-intl/server";
import { requireSession } from "@/session/session";
import { filtersIn, type FilterParams } from "@/spendings/filters";
import { currentPeriod } from "@/spendings/period";
import { fetchByMonth } from "@/spendings/spendings";
import { FilterLine } from "../../filter-line";
import { ChosenFiltersProvider } from "../chosen-filters";
import { FilterDialog } from "../filter-dialog";
import { FilterPanel } from "../filter-panel";
import { loadFilters } from "../load-filters";
import { ViewSwitch } from "../view-switch";
import { CategoryTable } from "./category-table";

type Props = {
  searchParams: Promise<FilterParams>;
};

const PATH = "/analysis/table";

/** What each category cost in each year, for the spendings that match the filters in the address. */
export default async function TablePage({ searchParams }: Props) {
  const { household } = await requireSession();
  const filters = filtersIn(await searchParams);
  const language = await getLocale();
  const [byMonth, { choices, names, allOffered }] = await Promise.all([
    fetchByMonth(household.id, filters),
    loadFilters(household.id, filters, language),
  ]);
  const t = await getTranslations();

  return (
    <ChosenFiltersProvider filters={filters}>
      {/* Uses the whole window, because the table can have many columns. */}
      <main className="flex w-full gap-8 px-4 sm:px-8">
        <FilterPanel path={PATH} choices={choices} />
        <div className="flex min-w-0 flex-1 flex-col gap-6 py-4 sm:py-8">
          <h1 className="sr-only">{t("menu.analysis")}</h1>
          <ViewSwitch view="table" period={currentPeriod()} />
          <FilterDialog path={PATH} filters={filters} choices={choices} />
          {names && (
            // The panel already shows them, except unknown ones.
            <div className={allOffered ? "lg:hidden" : undefined}>
              <FilterLine names={names} hrefWithout={PATH} />
            </div>
          )}
          {byMonth.categories.length === 0 ? (
            <p className="text-muted-foreground">{t("analysis.noSpendings")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground">
                {t("analysis.amountsIn", { currency: household.baseCurrency })}
              </p>
              <CategoryTable byMonth={byMonth} />
            </div>
          )}
        </div>
      </main>
    </ChosenFiltersProvider>
  );
}
