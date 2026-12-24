import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** Usually someone else has just deleted it. In English, like all errors for now. */
export default function SpendingNotFound() {
  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-2xl flex-col p-4 sm:p-8"
    >
      <Alert variant="destructive">
        <AlertTitle>There is no such spending</AlertTitle>
        <AlertDescription>
          Someone in your household may have deleted it.
        </AlertDescription>
      </Alert>
    </main>
  );
}
