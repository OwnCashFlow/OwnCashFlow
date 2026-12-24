"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Category, Member } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { addSpending, type NewSpending } from "@/spendings/actions";
import { amountPlaceholder } from "@/spendings/format";

type Props = {
  currency: string;
  categories: Category[];
  members: Member[];
  /** The person signed in, who usually paid. */
  userId: string;
};

export function SpendingForm({ currency, categories, members, userId }: Props) {
  const t = useTranslations("spendingForm");
  const language = useLocale();
  const today = useToday();
  const [categoryId, setCategoryId] = useState<string>();
  const [spentOn, setSpentOn] = useState<string>();
  // React resets the other fields after an attempt, so they get what was entered as their new defaults.
  const [entered, setEntered] = useState({
    amount: "",
    note: "",
    paidBy: userId,
  });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(form: FormData) {
    const values = {
      amount: String(form.get("amount") ?? ""),
      note: String(form.get("note") ?? ""),
      paidBy: String(form.get("paidBy") ?? ""),
    };
    startTransition(async () => {
      const { error } = await save({
        ...values,
        // Only the first comma, so that the backend refuses thousands separators.
        amount: values.amount.trim().replace(",", "."),
        currency,
        categoryId,
        spentOn: spentOn ?? today,
      });
      startTransition(() => {
        setEntered(values);
        setError(error);
      });
    });
  }

  return (
    <Card>
      <CardContent>
        <form action={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="amount">{t("amount")}</FieldLabel>
              <div className="flex items-center gap-3">
                <Input
                  id="amount"
                  name="amount"
                  className="h-12 text-2xl md:text-2xl"
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus
                  required
                  placeholder={amountPlaceholder(currency, language)}
                  aria-describedby="amount-currency"
                  defaultValue={entered.amount}
                />
                <span id="amount-currency" className="text-lg font-medium">
                  {currency}
                </span>
              </div>
            </Field>
            {categories.length > 0 && (
              <Field>
                <FieldTitle id="category-label">{t("category")}</FieldTitle>
                <ToggleGroup
                  aria-labelledby="category-label"
                  className="flex-wrap"
                  variant="outline"
                  size="lg"
                  value={categoryId ? [categoryId] : []}
                  onValueChange={([chosen]) => setCategoryId(chosen)}
                >
                  {categories.map(({ id, name }) => (
                    <ToggleGroupItem
                      key={id}
                      value={id}
                      className="h-auto min-h-9 max-w-full py-1 text-base wrap-anywhere whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                      {name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="note">{t("note")}</FieldLabel>
              <Input
                id="note"
                name="note"
                autoComplete="off"
                maxLength={500}
                defaultValue={entered.note}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="spent-on">{t("date")}</FieldLabel>
                <Input
                  id="spent-on"
                  type="date"
                  required
                  value={spentOn ?? today}
                  onChange={(event) => setSpentOn(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="paid-by">{t("paidBy")}</FieldLabel>
                {/* Safari on iPhones zooms in on fields with smaller text. */}
                <NativeSelect
                  // A select only follows a new default when it is new itself.
                  key={entered.paidBy}
                  id="paid-by"
                  name="paidBy"
                  className="w-full *:[select]:text-base md:*:[select]:text-sm"
                  defaultValue={entered.paidBy}
                >
                  {members.map(({ userId, displayName }) => (
                    <NativeSelectOption key={userId} value={userId}>
                      {displayName}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Button type="submit" size="lg" disabled={pending}>
              {t("save")}
            </Button>
            {error && !pending && (
              <Alert variant="destructive" lang="en">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

/** A lost connection becomes an error to show, like every other failure. */
async function save(spending: NewSpending): Promise<{ error: string }> {
  try {
    return await addSpending(spending);
  } catch (error) {
    // Next.js redirects by throwing.
    unstable_rethrow(error);
    return {
      error:
        "The connection failed. The spending may have been saved anyway. If you save it again, check the home page for a duplicate.",
    };
  }
}

/** The date by the phone's clock. Empty on the server, which may be in another time zone. */
function useToday(): string {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      return `${now.getFullYear()}-${month}-${day}`;
    },
    () => "",
  );
}
