import { Alert, AlertDescription } from "@/components/ui/alert";

/** Why the backend refuses a period. Its messages are only in English. */
export function Refusal({ reason }: { reason: string }) {
  return (
    <Alert variant="destructive" lang="en">
      <AlertDescription>{reason}</AlertDescription>
    </Alert>
  );
}
