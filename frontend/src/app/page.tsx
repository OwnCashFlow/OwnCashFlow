import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function StartPage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center gap-6 p-4 sm:p-8">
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
          <CardTitle>Under construction</CardTitle>
          <CardDescription>There is nothing to use here yet.</CardDescription>
        </CardHeader>
        <CardContent>
          Signing in and logging spendings will follow in the next versions.
        </CardContent>
      </Card>
    </main>
  );
}
