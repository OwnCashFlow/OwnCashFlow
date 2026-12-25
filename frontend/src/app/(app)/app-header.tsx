"use client";

import { startTransition } from "react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { LogoMarkSmall } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { chooseLanguage } from "@/i18n/actions";
import { LANGUAGES, type Language } from "@/i18n/language";
import { signOut } from "@/session/actions";

export function AppHeader() {
  const t = useTranslations();
  const current = useLocale();

  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-2 sm:px-8">
        {/* As high as the menu button, so that it is easy to tap. */}
        <Link href="/" className="flex h-9 items-center gap-2">
          <LogoMarkSmall className="size-6" />
          <span className="font-semibold tracking-tight">OwnCashFlow</span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={t("menu.open")}
              />
            }
          >
            <MenuIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/" />}
            >
              {t("menu.home")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/spendings" />}
            >
              {t("menu.spendings")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/analysis" />}
            >
              {t("menu.analysis")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/categories" />}
            >
              {t("menu.categories")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/members" />}
            >
              {t("menu.members")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/account" />}
            >
              {t("menu.account")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={current}
              onValueChange={(language: Language) =>
                startTransition(() => chooseLanguage(language))
              }
            >
              <DropdownMenuLabel>{t("language.label")}</DropdownMenuLabel>
              {Object.entries(LANGUAGES).map(([language, name]) => (
                <DropdownMenuRadioItem
                  key={language}
                  className="py-2 text-base"
                  value={language}
                  lang={language}
                  closeOnClick
                >
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="py-2 text-base"
              onClick={() => startTransition(() => signOut())}
            >
              {t("menu.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
