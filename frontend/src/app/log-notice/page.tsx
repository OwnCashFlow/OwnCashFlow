import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { fetchMembers } from "@/household/members";
import { signOut } from "@/session/actions";
import { requireSession } from "@/session/session";
import { ConfirmForm } from "./confirm-form";

/** Tells everyone once what the owner sees in the log, before they use the app. */
export default async function LogNoticePage() {
  const { household } = await requireSession("/log-notice");
  const t = await getTranslations("logNotice");
  const menu = await getTranslations("menu");
  const isOwner = household.role === "OWNER";
  const texts = isOwner ? "forOwner" : "forMember";
  // The owner comes first.
  const [owner] = isOwner
    ? []
    : await fetchMembers(household.id, await getLocale());

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <div className="flex flex-col gap-3">
        <p className="wrap-anywhere">
          {isOwner
            ? t("forOwner.intro")
            : t("forMember.intro", { owner: owner.displayName })}
        </p>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>{t(`${texts}.entries`)}</li>
          <li>{t(`${texts}.accounts`)}</li>
          <li>{t(`${texts}.signIns`)}</li>
        </ul>
        {isOwner && <p>{t("forOwner.others")}</p>}
      </div>
      <div className="flex flex-col gap-3">
        <ConfirmForm householdId={household.id} />
        <form action={signOut}>
          <Button type="submit" variant="outline" size="lg" className="w-full">
            {menu("signOut")}
          </Button>
        </form>
      </div>
    </main>
  );
}
