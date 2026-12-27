"use client";

import Form from "next/form";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { filterEntries, type Filters } from "@/spendings/filters";
import { pathOfPeriod, type CustomPeriod } from "@/spendings/period";
import { useChosenFilters } from "./chosen-filters";

type Props = {
  period: CustomPeriod;
  /** Those in the address. */
  filters: Filters;
};

/** The first and last day to analyse. Showing them puts them in the address, where the page reads them. */
export function RangeForm({ period, filters }: Props) {
  const t = useTranslations("analysis");
  const { chosen } = useChosenFilters();

  return (
    // Without the dates, the address only leads to the current month, so there is nothing to load ahead.
    <Form
      action="/analysis"
      prefetch={false}
      className="grid grid-cols-2 items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"
    >
      {(["from", "to"] as const).map((name) => (
        <Field key={name}>
          <FieldLabel htmlFor={name}>{t(name)}</FieldLabel>
          <Input
            // A field someone has changed only follows the address, such as after Back, when it is new itself.
            // Both are new with every range and choice of filters, so that they never show other days than the total is for.
            key={pathOfPeriod("/analysis", period, filters)}
            id={name}
            name={name}
            type="date"
            // Keeps browsers from offering years with six digits. The backend decides which years are valid.
            max="9999-12-31"
            required
            defaultValue={period[name]}
          />
        </Field>
      ))}
      {/* Other days keep the filters, also one clicked just before. */}
      {filterEntries(chosen).map(([name, value]) => (
        <input key={name + value} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" className="col-span-2 sm:col-span-1">
        {t("show")}
      </Button>
    </Form>
  );
}
