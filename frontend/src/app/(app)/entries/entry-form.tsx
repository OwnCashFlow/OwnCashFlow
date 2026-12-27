"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { unstable_rethrow } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeftRightIcon } from "lucide-react";
import type {
  Category,
  ExchangeRateResponse,
  Member,
  EntryResponse,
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
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  addEntry,
  changeEntry,
  type EnteredEntry,
} from "@/entries/actions";
import {
  amountPlaceholder,
  formatAmount,
  formatDay,
  formatNumber,
} from "@/entries/format";
import {
  convert,
  withDecimalPoint,
  type RateDirection,
} from "@/entries/money";
import { ENTRY_TYPES, kindOf, type EntryType } from "@/entries/type";
import type { Currency } from "@/household/currencies";
import { CurrencyField } from "@/household/currency-field";
import { AddedAlert } from "../added-alert";
import { ChoiceField } from "../choice-field";
import { DeleteEntry } from "./delete-entry";
import { useRefreshOnLeaving } from "./use-refresh-on-leaving";

type Props = {
  householdId: string;
  /** In the order to offer them, with the base currency first. */
  currencies: Currency[];
  baseCurrency: string;
  /** For each foreign currency the household has used in the last two years. */
  lastRates: ExchangeRateResponse[];
  /** Of both kinds. */
  categories: Category[];
  members: Member[];
  /** The person signed in, who usually paid. */
  userId: string;
  /** The entry to edit. Without one, the form adds a new one. */
  entry?: EntryResponse;
};

/** The title and the form below it. Both follow the chosen type. */
export function EntryForm({
  householdId,
  currencies,
  baseCurrency,
  lastRates,
  categories,
  members,
  userId,
  entry,
}: Props) {
  const t = useTranslations("entryForm");
  const language = useLocale();
  const today = useToday();
  const [type, setType] = useState<EntryType>(entry?.type ?? "SPENDING");
  const [amount, setAmount] = useState(
    entry ? formatNumber(entry.amount, language) : "",
  );
  const [currency, setCurrency] = useState(entry?.currency ?? baseCurrency);
  // Undefined until the person types a rate. Until then, the stored or last one is filled in, in its own direction.
  const [typedRate, setTypedRate] = useState<string>();
  const [direction, setDirection] = useState<RateDirection>(
    entry?.rateDirection ?? "TO_BASE",
  );
  // The last rate used for the entry before. A later one from someone else must not replace it unnoticed.
  const [keptRate, setKeptRate] = useState<ExchangeRateResponse>();
  const [categoryId, setCategoryId] = useState(entry?.category?.id);
  const [date, setDate] = useState(entry?.date);
  // React resets the other fields after an attempt, so they get what was entered as their new defaults.
  const [entered, setEntered] = useState({
    note: entry?.note ?? "",
    memberId: entry?.member.userId ?? userId,
  });
  const [error, setError] = useState<string>();
  /** The entry just added, if the form stayed open for another one. */
  const [added, setAdded] = useState<EntryResponse>();
  const [pending, startTransition] = useTransition();
  const refreshOnLeaving = useRefreshOnLeaving();

  const decimalsOf = (code: string) =>
    currencies.find((currency) => currency.code === code)?.decimals ?? 2;
  // After adding an entry, the form has the current categories, and the chosen one may be archived by now.
  const offeredCategories = categories.filter(
    ({ kind }) => kind === kindOf(type),
  );
  const chosenCategory = offeredCategories.find(({ id }) => id === categoryId);
  // The same goes for the member, who may be inactive by now. The browser would show the first member instead.
  const memberId = members.some((member) => member.userId === entered.memberId)
    ? entered.memberId
    : userId;
  const isForeign = currency !== baseCurrency;
  const known = knownRate(currency);
  const suggested =
    typedRate === undefined && known?.direction === direction
      ? known
      : undefined;
  const rate =
    typedRate ?? (suggested ? formatNumber(suggested.rate, language) : "");
  const converted = convert(
    withDecimalPoint(amount),
    withDecimalPoint(rate),
    direction,
    decimalsOf(baseCurrency),
  );

  /** The entry being edited keeps its own rate, even if there is a later one. That has no date to show. */
  function knownRate(code: string) {
    return code === entry?.currency
      ? {
          rate: entry.exchangeRate,
          direction: entry.rateDirection,
          date: undefined,
        }
      : lastRate(code);
  }

  function lastRate(code: string) {
    return keptRate?.currency === code
      ? keptRate
      : lastRates.find((last) => last.currency === code);
  }

  function chooseType(chosen: EntryType) {
    setType(chosen);
    if (kindOf(chosen) !== kindOf(type)) {
      setCategoryId(undefined);
    }
  }

  function chooseCurrency(code: string) {
    setCurrency(code);
    // A rate typed for another currency would be wrong.
    setTypedRate(undefined);
    setDirection(knownRate(code)?.direction ?? "TO_BASE");
  }

  // On a slow phone, people start before React runs, which doesn't report it. Browsers must not restore the
  // amount and the rate, as they can't restore the currency. autoComplete="off" stops them.
  const amountField = useRef<HTMLInputElement>(null);
  const rateField = useRef<HTMLInputElement>(null);
  const dateField = useRef<HTMLInputElement>(null);
  const takeOverFields = useEffectEvent(() => {
    setAmount(amountField.current?.value ?? "");
    if (rateField.current && rateField.current.value !== rate) {
      setTypedRate(rateField.current.value);
    }
    // For a new entry, the date is empty until React runs.
    if (entry && dateField.current) {
      setDate(dateField.current.value);
    }
  });
  useEffect(() => takeOverFields(), []);

  // Not earlier, because a field can't have the focus while it is disabled.
  useEffect(() => {
    if (added && !pending) {
      amountField.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [added, pending]);

  function submit(form: FormData, addAnother = false) {
    const values = {
      note: String(form.get("note") ?? ""),
      memberId: String(form.get("memberId") ?? ""),
    };
    startTransition(async () => {
      refreshOnLeaving.current = false;
      const result = await save(
        householdId,
        entry?.id,
        {
          type,
          ...values,
          currency,
          amount: withDecimalPoint(amount),
          ...(isForeign && {
            exchangeRate: withDecimalPoint(rate),
            rateDirection: direction,
          }),
          categoryId: chosenCategory?.id,
          date: date ?? today,
        },
        addAnother,
      );
      if ("added" in result) {
        startTransition(() => {
          setAmount("");
          setKeptRate(typedRate === undefined ? lastRate(currency) : undefined);
          setEntered({ ...values, note: "" });
          setError(undefined);
          setAdded(result.added);
        });
        return;
      }
      refreshOnLeaving.current = true;
      startTransition(() => {
        setEntered(values);
        setError(result.error);
        setAdded(undefined);
      });
    });
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        {t(`${entry ? "editTitle" : "addTitle"}.${type}`)}
      </h1>
      <Card>
        <CardContent>
          <form action={(form) => submit(form)}>
            {/* Changes made while saving would be lost after a failure. */}
            <FieldSet disabled={pending} className="min-w-0">
              <FieldGroup>
                {added && (
                  <AddedAlert
                    key={added.id}
                    entry={added}
                    baseCurrency={baseCurrency}
                  />
                )}
                <ToggleGroup
                  aria-label={t("type")}
                  className="w-full"
                  variant="outline"
                  size="lg"
                  spacing={0}
                  value={[type]}
                  // Tapping the chosen one again would leave none.
                  onValueChange={([chosen]) =>
                    chosen && chooseType(chosen as EntryType)
                  }
                >
                  {ENTRY_TYPES.map((choice) => (
                    <ToggleGroupItem
                      key={choice}
                      value={choice}
                      className="flex-1"
                    >
                      {t(`types.${choice}`)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <Field>
                  <FieldLabel htmlFor="amount">{t("amount")}</FieldLabel>
                  <div className="flex items-center gap-3">
                    <Input
                      ref={amountField}
                      id="amount"
                      className="h-12 text-2xl md:text-2xl"
                      inputMode="decimal"
                      autoComplete="off"
                      // Whoever edits may want to change something else, without a keyboard in the way.
                      autoFocus={!entry}
                      required
                      placeholder={amountPlaceholder(decimalsOf(currency), language)}
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                    <CurrencyField
                      aria-label={t("currency")}
                      className="h-12 w-24 shrink-0 text-lg"
                      currencies={currencies}
                      chosen={currency}
                      onChange={chooseCurrency}
                    >
                      {currency}
                    </CurrencyField>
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
                        ref={rateField}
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
                    {suggested?.date && (
                      <FieldDescription id="rate-from">
                        {t("rateFrom", {
                          date: formatDay(suggested.date, language),
                        })}
                      </FieldDescription>
                    )}
                  </Field>
                )}
                {offeredCategories.length > 0 && (
                  <ChoiceField
                    label={t("category")}
                    choices={offeredCategories}
                    chosen={chosenCategory ? [chosenCategory.id] : []}
                    onChange={([chosen]) => setCategoryId(chosen)}
                  />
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
                    <FieldLabel htmlFor="date">{t("date")}</FieldLabel>
                    <Input
                      ref={dateField}
                      id="date"
                      type="date"
                      required
                      value={date ?? today}
                      onChange={(event) => setDate(event.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="member">{t(`member.${type}`)}</FieldLabel>
                    {/* Safari on iPhones zooms in on fields with smaller text. */}
                    <NativeSelect
                      // A select only follows a new default when it is new itself.
                      key={memberId}
                      id="member"
                      name="memberId"
                      className="w-full *:[select]:text-base md:*:[select]:text-sm"
                      defaultValue={memberId}
                    >
                      {members.map(({ userId, displayName }) => (
                        <NativeSelectOption key={userId} value={userId}>
                          {displayName}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                </div>
                {/* The Enter key uses the first of the two buttons. */}
                <Button type="submit" size="lg">
                  {t("save")}
                </Button>
                {!entry && (
                  <Button
                    type="submit"
                    size="lg"
                    variant="outline"
                    formAction={(form: FormData) => submit(form, true)}
                  >
                    {t("saveAndAddAnother")}
                  </Button>
                )}
                {error && !pending && (
                  <Alert variant="destructive" lang="en">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                {entry && (
                  <DeleteEntry householdId={householdId} entry={entry} />
                )}
              </FieldGroup>
            </FieldSet>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

/** A lost connection becomes an error to show, like every other failure. */
async function save(
  householdId: string,
  id: string | undefined,
  entry: EnteredEntry,
  addAnother: boolean,
): ReturnType<typeof addEntry> {
  try {
    return await (id
      ? changeEntry(householdId, id, entry)
      : addEntry(householdId, entry, addAnother));
  } catch (error) {
    // Next.js redirects by throwing.
    unstable_rethrow(error);
    return {
      error: id
        ? "The connection failed. The change may have been saved anyway. You can safely try again."
        : "The connection failed. The entry may have been saved anyway. If you save it again, check the home page for a duplicate.",
    };
  }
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
