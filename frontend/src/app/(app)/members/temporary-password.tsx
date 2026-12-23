"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  displayName: string;
  username: string;
  password: string;
  onDone: () => void;
};

/** The content of a dialog that shows a temporary password for the only time. */
export function TemporaryPassword({
  displayName,
  username,
  password,
  onDone,
}: Props) {
  const passwordRef = useRef<HTMLElement>(null);
  const [copyResult, setCopyResult] = useState("");

  async function copy() {
    try {
      // Browsers offer no clipboard to pages opened over plain HTTP. That throws here too.
      await navigator.clipboard.writeText(password);
      setCopyResult("Copied.");
    } catch {
      if (passwordRef.current) {
        window.getSelection()?.selectAllChildren(passwordRef.current);
      }
      setCopyResult(
        "Your browser doesn't allow this button to copy. The password is now selected, so you can copy it yourself.",
      );
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="leading-snug wrap-anywhere">
          Password for {displayName}
        </DialogTitle>
        <DialogDescription className="wrap-anywhere">
          Shown only now. {displayName} has to change it at the next sign-in.
        </DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-base">
        <dt className="text-muted-foreground">Username</dt>
        <dd className="min-w-0 wrap-anywhere">{username}</dd>
        <dt className="text-muted-foreground">Password</dt>
        <dd className="min-w-0">
          <code ref={passwordRef} className="select-all">
            {password}
          </code>
        </dd>
      </dl>
      <Button variant="outline" size="lg" onClick={copy}>
        Copy password
      </Button>
      <p role="status" className="text-muted-foreground empty:hidden">
        {copyResult}
      </p>
      <Button size="lg" onClick={onDone}>
        Done
      </Button>
    </>
  );
}
