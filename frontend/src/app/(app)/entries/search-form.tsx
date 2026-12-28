"use client";

import Form from "next/form";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchIn, withFilters } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";

/** Looks for a part of the notes. The text goes into the address, where the page reads it. */
export function SearchForm() {
  const t = useTranslations("search");
  const { chosen, path, choose } = useChosenFilters();
  const [, query] = withFilters(path, { ...chosen, search: undefined }).split("?");

  /** Keeps the period, the kind and the filters, also those clicked just before. An empty field ends the search. */
  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("search");
    choose({ ...chosen, search: searchIn({ search: String(text) }) }, "push");
  }

  return (
    <Form
      action="/entries"
      prefetch={false}
      onSubmit={find}
      role="search"
      className="flex gap-2"
    >
      <Input
        // A field someone has changed only follows the address, such as after Back, when it is new itself. Another
        // period or kind keeps the same search, so it also keeps what has been typed but not yet sent.
        key={chosen.search ?? ""}
        name="search"
        type="search"
        enterKeyHint="search"
        aria-label={t("label")}
        placeholder={t("label")}
        maxLength={100}
        autoComplete="off"
        defaultValue={chosen.search}
        className="h-9"
      />
      {/* For a search sent before React runs, which would otherwise start from the current month. */}
      {[...new URLSearchParams(query)].map(([name, value]) => (
        <input key={name + value} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" variant="outline" size="lg">
        {t("find")}
      </Button>
    </Form>
  );
}
