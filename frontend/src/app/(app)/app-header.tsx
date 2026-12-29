"use client";

import { startTransition } from "react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LogoMarkSmall } from "@/components/logo-mark";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { signOut } from "@/session/actions";

/** In the menu on a phone, and as links beside the logo on a PC. */
const PAGES = [
  { href: "/", name: "home" },
  { href: "/entries", name: "entries" },
  { href: "/analysis", name: "analysis" },
  { href: "/categories", name: "categories" },
  { href: "/members", name: "members" },
] as const;

const PAGES_WITH_LOG = [...PAGES, { href: "/log", name: "log" }] as const;

export function AppHeader({ hasLog }: { hasLog: boolean }) {
  const t = useTranslations();
  const current = useLocale();
  const pathname = usePathname();
  const pages = hasLog ? PAGES_WITH_LOG : PAGES;

  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-6 px-4 py-2 sm:px-8 lg:max-w-7xl">
        {/* As high as the menu button, so that it is easy to tap. */}
        <Link href="/" className="flex h-9 items-center gap-2">
          <LogoMarkSmall className="size-6" />
          <span className="font-semibold tracking-tight">OwnCashFlow</span>
        </Link>
        {/* CSS chooses between these links and the ones in the menu, so that nothing jumps while loading. */}
        <nav className="hidden flex-1 gap-1 lg:flex">
          {pages.map(({ href, name }) => (
            <Link
              key={href}
              href={href}
              aria-current={currentAt(pathname, href)}
              className={cn(
                buttonVariants({ variant: "ghost", size: "lg" }),
                "text-base text-muted-foreground aria-[current]:bg-muted aria-[current]:text-foreground",
              )}
            >
              {t(`menu.${name}`)}
            </Link>
          ))}
        </nav>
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
            {pages.map(({ href, name }) => (
              <DropdownMenuItem
                key={href}
                className="py-2 text-base lg:hidden"
                render={<Link href={href} />}
              >
                {t(`menu.${name}`)}
              </DropdownMenuItem>
            ))}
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

/** Marks the page being shown, and the page that a deeper address such as /entries/new belongs to. */
function currentAt(pathname: string, href: string): "page" | "true" | undefined {
  if (pathname === href) {
    return "page";
  }
  // Every address starts with the one of the home page.
  return href !== "/" && pathname.startsWith(`${href}/`) ? "true" : undefined;
}
