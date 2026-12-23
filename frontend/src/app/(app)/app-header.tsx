"use client";

import { startTransition } from "react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/session/actions";

export function AppHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-2 sm:px-8">
        <span className="font-semibold tracking-tight">OwnCashFlow</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-lg" aria-label="Menu" />}
          >
            <MenuIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/" />}
            >
              Home
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/members" />}
            >
              Members
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              render={<Link href="/account" />}
            >
              Account
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2 text-base"
              onClick={() => startTransition(() => signOut())}
            >
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
