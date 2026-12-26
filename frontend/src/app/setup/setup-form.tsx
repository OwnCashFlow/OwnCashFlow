"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { setUpHousehold } from "@/household/actions";
import type { Currency } from "@/household/currencies";
import { CurrencyField, currencyLabel } from "@/household/currency-field";
import { LANGUAGES } from "@/i18n/language";

export function SetupForm({ currencies }: { currencies: Currency[] }) {
  const t = useTranslations("setup");
  const language = useLocale();
  const [state, action, pending] = useActionState(setUpHousehold, {
    ownerDisplayName: "",
    name: "",
    baseCurrency: "",
    language,
  });
  const [baseCurrency, setBaseCurrency] = useState(state.baseCurrency);
  const chosen = currencies.find(({ code }) => code === baseCurrency);

  return (
    <Card>
      <CardContent>
        <form action={action}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="owner-display-name">{t("ownerName")}</FieldLabel>
              <Input
                id="owner-display-name"
                name="ownerDisplayName"
                autoComplete="given-name"
                maxLength={50}
                required
                defaultValue={state.ownerDisplayName}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="household-name">
                {t("householdName")}
              </FieldLabel>
              <Input
                id="household-name"
                name="name"
                autoComplete="off"
                maxLength={100}
                required
                defaultValue={state.name}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="base-currency">{t("baseCurrency")}</FieldLabel>
              {/* The browser's hint that it is required then points to the field, not to the label. */}
              <div className="relative">
                <CurrencyField
                  id="base-currency"
                  name="baseCurrency"
                  className="w-full text-base md:text-sm"
                  aria-describedby="base-currency-rule"
                  required
                  currencies={currencies}
                  chosen={baseCurrency}
                  onChange={setBaseCurrency}
                >
                  <span className="truncate">
                    {chosen ? currencyLabel(chosen) : t("chooseCurrency")}
                  </span>
                </CurrencyField>
              </div>
              <FieldDescription id="base-currency-rule">
                {t("baseCurrencyRule")}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="category-language">
                {t("categoryLanguage")}
              </FieldLabel>
              {/* Safari on iPhones zooms in on fields with smaller text. */}
              <NativeSelect
                // React resets the form after an attempt, and a select only follows a new default when it is new itself.
                key={state.language}
                id="category-language"
                name="language"
                className="w-full *:[select]:text-base md:*:[select]:text-sm"
                aria-describedby="category-language-rule"
                required
                defaultValue={state.language}
              >
                {Object.entries(LANGUAGES).map(([code, name]) => (
                  <NativeSelectOption key={code} value={code} lang={code}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldDescription id="category-language-rule">
                {t("categoryLanguageRule")}
              </FieldDescription>
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {t("submit")}
            </Button>
            {state.error && !pending && (
              <Alert variant="destructive" lang="en">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
