import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signOut } from "@/session/actions";
import { requireSession } from "@/session/session";

export default async function HomePage() {
  const { user } = await requireSession();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight break-words sm:text-4xl">
        Hello, {user.displayName}
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Under construction</CardTitle>
        </CardHeader>
        <CardContent>
          Logging spendings will follow in the next versions.
        </CardContent>
      </Card>
      <form action={signOut}>
        <Button type="submit" variant="outline" size="lg">
          Sign out
        </Button>
      </form>
    </main>
  );
}
