"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { NO_LOG_FILTERS, pathOfLog, type LogFilters } from "@/log/filters";
import { FilterLine } from "../filter-line";
import { ShowMoreLink } from "../show-more-link";
import { useFollowedAddress } from "../use-followed-address";

type ChosenLogFilters = {
  /** Those of the last click while its results load, and otherwise those of the address. */
  chosen: LogFilters;
  /** Puts the filters in the address, and loads the newest actions that match. */
  choose: (chosen: LogFilters, history?: "replace" | "push") => void;
};

const Context = createContext<ChosenLogFilters | undefined>(undefined);

type Props = {
  /** Those in the address. */
  filters: LogFilters;
  children: ReactNode;
};

/** Like ChosenFiltersProvider, for the filters of the log. */
export function ChosenLogFiltersProvider({ filters, children }: Props) {
  const { address, load } = useFollowedAddress(filters, (next) =>
    pathOfLog(next),
  );

  return (
    <Context value={{ chosen: address, choose: load }}>{children}</Context>
  );
}

export function useChosenLogFilters(): ChosenLogFilters {
  const value = useContext(Context);
  if (!value) {
    throw new Error(
      "ChosenLogFiltersProvider is missing around this component.",
    );
  }
  return value;
}

/** Names the filters and removes them. */
export function LogFilterLine({ names }: { names: string }) {
  const { choose } = useChosenLogFilters();

  return (
    <FilterLine
      names={names}
      hrefWithout={pathOfLog(NO_LOG_FILTERS)}
      onRemove={() => choose(NO_LOG_FILTERS, "push")}
    />
  );
}

/** For a log without results. */
export function ClearLogFilters() {
  const t = useTranslations("log");
  const { choose } = useChosenLogFilters();

  return (
    <Button
      variant="outline"
      size="lg"
      className="self-start"
      onClick={() => choose(NO_LOG_FILTERS, "push")}
    >
      {t("clearFilters")}
    </Button>
  );
}

/** Leads to the same log with up to this many actions. */
export function ShowMoreActions({ limit }: { limit: number }) {
  const { chosen } = useChosenLogFilters();

  return <ShowMoreLink href={pathOfLog(chosen, limit)} />;
}
