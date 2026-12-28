"use client";

import Form from "next/form";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchIn } from "@/entries/filters";
import { useChosenFilters } from "../chosen-filters";

type Props = {
  /** The text in the address. */
  search?: string;
  /** The whole address of the page. */
  address: string;
};

/** Looks for a part of the notes. The text goes into the address, where the page reads it. */
export function SearchForm({ search, address }: Props) {
  const t = useTranslations("search");
  const { chosen, choose } = useChosenFilters();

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
        // A field someone has changed only follows the address, such as after Back, when it is new itself.
        key={address}
        name="search"
        type="search"
        enterKeyHint="search"
        aria-label={t("label")}
        placeholder={t("label")}
        maxLength={100}
        autoComplete="off"
        defaultValue={search}
        className="h-9"
      />
      <Button type="submit" variant="outline" size="lg">
        {t("find")}
      </Button>
    </Form>
  );
}
