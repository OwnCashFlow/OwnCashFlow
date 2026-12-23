"use client";

import { useActionState } from "react";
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

export function SetupForm({ currencies }: { currencies: Currency[] }) {
  const [state, action, pending] = useActionState(setUpHousehold, {
    ownerDisplayName: "",
    name: "",
    baseCurrency: "",
  });

  return (
    <Card>
      <CardContent>
        <form action={action}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="owner-display-name">Your name</FieldLabel>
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
              <FieldLabel htmlFor="household-name">Household name</FieldLabel>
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
              <FieldLabel htmlFor="base-currency">Base currency</FieldLabel>
              {/* Safari on iPhones zooms in on fields with smaller text. */}
              <NativeSelect
                // React resets the form after an attempt, and a select only follows a new default when it is new itself.
                key={state.baseCurrency}
                id="base-currency"
                name="baseCurrency"
                className="w-full *:[select]:text-base md:*:[select]:text-sm"
                aria-describedby="base-currency-rule"
                required
                defaultValue={state.baseCurrency}
              >
                <NativeSelectOption value="">Choose…</NativeSelectOption>
                {currencies.map(({ code, name }) => (
                  <NativeSelectOption key={code} value={code}>
                    {code} – {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldDescription id="base-currency-rule">
                Reports use this currency. You can&apos;t change it later.
              </FieldDescription>
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              Finish
            </Button>
            {state.error && !pending && (
              <Alert variant="destructive">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
