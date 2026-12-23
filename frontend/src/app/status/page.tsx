import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fetchStatus } from "@/status/fetch-status";

// Otherwise the status would be read once, while building the image.
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const status = await fetchStatus();

  return (
    // This page is only in English, whatever language the person chose.
    <main
      lang="en"
      className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center gap-6 p-4 sm:p-8"
    >
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          OwnCashFlow
        </h1>
        <p className="text-muted-foreground">
          Track and analyse your household&apos;s spending. Your data stays on
          your own machine.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent>
          {status ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">App version</dt>
              <dd>{status.version}</dd>
              <dt className="text-muted-foreground">Schema version</dt>
              <dd>{status.schemaVersion}</dd>
            </dl>
          ) : (
            <p role="alert">
              The server is unavailable. Try again in a moment.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
