import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { fetchMembers } from "@/household/members";
import { requireSession } from "@/session/session";
import { AddMember } from "./add-member";
import { MemberActions } from "./member-actions";

export default async function MembersPage() {
  const { household } = await requireSession();
  const members = await fetchMembers(household.id, await getLocale());
  const t = await getTranslations("members");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        {household.role === "OWNER" && <AddMember householdId={household.id} />}
      </header>
      <ItemGroup className="gap-2">
        {members.map((member) => (
          <Item key={member.userId} variant="outline" role="listitem">
            {/* Lets long names wrap instead of pushing the badge out. */}
            <ItemContent className="min-w-0">
              <ItemTitle className="line-clamp-none text-base wrap-anywhere">
                {member.displayName}
              </ItemTitle>
              <ItemDescription className="wrap-anywhere">
                {member.username}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              {/* Below each other on phones, to leave room for the name. */}
              <div className="flex flex-col items-end gap-1 sm:flex-row sm:gap-2">
                {member.role === "OWNER" && <Badge>{t("owner")}</Badge>}
                {/* The backend tells only the owner. */}
                {member.twoFactorEnabled && (
                  <Badge variant="secondary">{t("twoFactor")}</Badge>
                )}
                {!member.active && (
                  <Badge variant="outline">{t("inactive")}</Badge>
                )}
              </div>
              {household.role === "OWNER" && member.role !== "OWNER" && (
                <MemberActions householdId={household.id} member={member} />
              )}
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </main>
  );
}
