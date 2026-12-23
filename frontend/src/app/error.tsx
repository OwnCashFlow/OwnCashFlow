"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Replaces a page that failed. The server's log has the cause. In English, like all errors for now. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main
      lang="en"
      className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-4 p-4"
    >
      <Alert variant="destructive">
        <AlertTitle>This page can&apos;t be shown</AlertTitle>
        <AlertDescription>
          The server may be unavailable. Try again in a moment.
        </AlertDescription>
      </Alert>
      <Button size="lg" onClick={retry}>
        Try again
      </Button>
    </main>
  );
}
