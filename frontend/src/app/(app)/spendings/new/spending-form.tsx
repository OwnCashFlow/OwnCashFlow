"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeftRightIcon } from "lucide-react";
import type {
  Category,
  ExchangeRateResponse,
  Member,
} from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Currency } from "@/household/currencies";
import { addSpending, type NewSpending } from "@/spendings/actions";
import {
  amountPlaceholder,
  formatAmount,
  formatDay,
  formatRate,
} from "@/spendings/format";
import {
  convert,
  withDecimalPoint,
  type RateDirection,
} from "@/spendings/money";

type Props = {
  /** In the order to offer them, with the base currency first. */
  currencies: Currency[];
  baseCurrency: string;
  /** For each foreign currency the household has used in the last two years. */
  lastRates: ExchangeRateResponse[];
  categories: Category[];
  members: Member[];
  /** The person signed in, who usually paid. */
  userId: string;
};

export function SpendingForm({
  currencies,
  baseCurrency,
  lastRates,
  categories,
  members,
  userId,
}: Props) {
  const t = useTranslations("spendingForm");
  const language = useLocale();
  const today = useToday();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(baseCurrency);
  // Undefined until the person types a rate. Until then, the last one is suggested in its own direction.
  const [typedRate, setTypedRate] = useState<string>();
  const [direction, setDirection] = useState<RateDirection>("TO_BASE");
  const [categoryId, setCategoryId] = useState<string>();
  const [spentOn, setSpentOn] = useState<string>();
  // React resets the other fields after an attempt, so they get what was entered as their new defaults.
  const [entered, setEntered] = useState({
    currency: baseCurrency,
    note: "",
    paidBy: userId,
  });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const refreshOnLeaving = useRefreshOnLeaving();

  const decimalsOf = (code: string) =>
    currencies.find((currency) => currency.code === code)?.decimals ?? 2;
  const isForeign = currency !== baseCurrency;
  const lastRate = lastRates.find((last) => last.currency === currency);
  const suggested =
    typedRate === undefined && lastRate?.direction === direction
      ? lastRate
      : undefined;
  const rate =
    typedRate ?? (suggested ? formatRate(suggested.rate, language) : "");
  const converted = convert(
    withDecimalPoint(amount),
    withDecimalPoint(rate),
    direction,
    decimalsOf(baseCurrency),
  );

  function chooseCurrency(code: string) {
    setCurrency(code);
    // A rate typed for another currency would be wrong.
    setTypedRate(undefined);
    setDirection(
      lastRates.find((last) => last.currency === code)?.direction ?? "TO_BASE",
    );
  }

  // On a slow phone, people start before React runs, and browsers restore fields. React doesn't report either.
  const amountField = useRef<HTMLInputElement>(null);
  const currencyField = useRef<HTMLSelectElement>(null);
  const takeOverFields = useEffectEvent(() => {
    setAmount(amountField.current?.value ?? "");
    chooseCurrency(currencyField.current?.value ?? baseCurrency);
  });
  useEffect(() => takeOverFields(), []);

  function submit(form: FormData) {
    const values = {
      currency,
      note: String(form.get("note") ?? ""),
      paidBy: String(form.get("paidBy") ?? ""),
    };
    startTransition(async () => {
      refreshOnLeaving.current = false;
      const { error } = await save({
        ...values,
        amount: withDecimalPoint(amount),
        ...(isForeign && {
          exchangeRate: withDecimalPoint(rate),
          rateDirection: direction,
        }),
        categoryId,
        spentOn: spentOn ?? today,
      });
      // Saving returns only after a failure.
      refreshOnLeaving.current = true;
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
          {/* Changes made while saving would be lost after a failure. */}
          <FieldSet disabled={pending} className="min-w-0">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="amount">{t("amount")}</FieldLabel>
                <div className="flex items-center gap-3">
                  <Input
                    ref={amountField}
                    id="amount"
                    className="h-12 text-2xl md:text-2xl"
                    inputMode="decimal"
                    autoComplete="off"
                    autoFocus
                    required
                    placeholder={amountPlaceholder(decimalsOf(currency), language)}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                  <NativeSelect
                    // A select only follows a new default when it is new itself.
                    key={entered.currency}
                    ref={currencyField}
                    aria-label={t("currency")}
                    className="w-24 shrink-0 *:[select]:h-12 *:[select]:text-lg"
                    defaultValue={entered.currency}
                    onChange={(event) => chooseCurrency(event.target.value)}
                  >
                    {currencies.map(({ code, name }) => (
                      <NativeSelectOption key={code} value={code}>
                        {/* The closed field has only room for the code. */}
                        {code === currency ? code : `${code} – ${name}`}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </Field>
              {isForeign && (
                <Field>
                  <FieldLabel htmlFor="rate">
                    {t(
                      "rate",
                      direction === "TO_BASE"
                        ? { from: currency, to: baseCurrency }
                        : { from: baseCurrency, to: currency },
                    )}
                  </FieldLabel>
                  <div className="flex items-center gap-3">
                    <Input
                      id="rate"
                      className="h-10"
                      inputMode="decimal"
                      autoComplete="off"
                      required
                      aria-describedby="converted rate-from"
                      value={rate}
                      onChange={(event) => setTypedRate(event.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="size-10"
                      aria-label={t("switchDirection")}
                      onClick={() =>
                        setDirection(
                          direction === "TO_BASE" ? "FROM_BASE" : "TO_BASE",
                        )
                      }
                    >
                      <ArrowLeftRightIcon />
                    </Button>
                  </div>
                  {converted && (
                    <p id="converted" className="text-base font-medium">
                      = {formatAmount(converted, baseCurrency, language)}
                    </p>
                  )}
                  {suggested && (
                    <FieldDescription id="rate-from">
                      {t("rateFrom", {
                        date: formatDay(suggested.spentOn, language),
                      })}
                    </FieldDescription>
                  )}
                </Field>
              )}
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
              <Button type="submit" size="lg">
                {t("save")}
              </Button>
              {error && !pending && (
                <Alert variant="destructive" lang="en">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </FieldSet>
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

/**
 * After a failure the spending may have been saved anyway. Going back would show the home page as the browser
 * kept it, without the new entry, so it is then loaded again. Not earlier: over a lost connection, Next.js
 * would reload the whole page, and the form would lose what was entered.
 */
function useRefreshOnLeaving() {
  const needed = useRef(false);
  const router = useRouter();
  useEffect(
    () => () => {
      if (needed.current) {
        router.refresh();
      }
    },
    [router],
  );
  return needed;
}

/** The date by the phone's clock. Empty on the server, which may be in another time zone. */
function useToday(): string {
  return useSyncExternalStore(
    subscribeToReturning,
    () => {
      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      return `${now.getFullYear()}-${month}-${day}`;
    },
    () => "",
  );
}

/** A form that stayed open overnight has to move on to the new day when someone comes back to it. */
function subscribeToReturning(onReturn: () => void) {
  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("focus", onReturn);
  return () => {
    document.removeEventListener("visibilitychange", onReturn);
    window.removeEventListener("focus", onReturn);
  };
}
