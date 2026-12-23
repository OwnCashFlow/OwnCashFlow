import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireSession } from "@/session/session";

export default async function HomePage() {
  const { user, household } = await requireSession();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight break-words sm:text-4xl">
          Hello, {user.displayName}
        </h1>
        <p className="break-words text-muted-foreground">{household.name}</p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Under construction</CardTitle>
        </CardHeader>
        <CardContent>
          Logging spendings will follow in the next versions.
        </CardContent>
      </Card>
    </main>
  );
}
