"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import { cn } from "@/lib/utils";
import type { Currency } from "./currencies";

type Props = {
  /** In the order to offer them. */
  currencies: Currency[];
  /** The code, or nothing if none is chosen yet. */
  chosen?: string;
  onChange: (code: string) => void;
  /** For a form that is sent as it is. */
  name?: string;
  required?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
  /** What the closed field shows. */
  children: ReactNode;
};

/** Opens a list with a search. Opened by touch, it leaves the keyboard away until someone taps the search. */
export function CurrencyField({
  currencies,
  chosen,
  onChange,
  name,
  required,
  className,
  children,
  ...button
}: Props) {
  const t = useTranslations("currencyField");
  return (
    <Combobox
      items={currencies}
      value={currencies.find(({ code }) => code === chosen) ?? null}
      onValueChange={(currency) => {
        // Also called for the currency that is already chosen.
        if (currency && currency.code !== chosen) {
          onChange(currency.code);
        }
      }}
      isItemEqualToValue={(one, other) => one.code === other.code}
      itemToStringLabel={currencyLabel}
      itemToStringValue={({ code }) => code}
      locale={useLocale()}
      autoHighlight
      name={name}
      required={required}
      // Browsers would restore a value that the field doesn't show.
      autoComplete="off"
    >
      <ComboboxTrigger
        render={<Button variant="outline" />}
        className={cn("justify-between font-normal", className)}
        {...button}
      >
        {children}
      </ComboboxTrigger>
      <ComboboxContent align="end" className="w-80" aria-label={t("list")}>
        <ComboboxInput
          showTrigger={false}
          placeholder={t("search")}
          aria-label={t("search")}
        />
        <ComboboxEmpty>{t("none")}</ComboboxEmpty>
        <ComboboxList aria-label={t("list")}>
          {(currency: Currency) => (
            <ComboboxItem
              key={currency.code}
              value={currency}
              className="py-2.5 text-base md:py-1 md:text-sm"
            >
              {currencyLabel(currency)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** The search looks for a part of it. */
export function currencyLabel({ code, name }: Currency) {
  return `${code} – ${name}`;
}
