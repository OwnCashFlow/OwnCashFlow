"use client";

import { useState, useTransition } from "react";
import { EllipsisVerticalIcon } from "lucide-react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Member } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  resetPassword,
  setMemberActive,
  turnOffTwoFactor,
  type ManageMemberState,
} from "@/household/actions";
import { TemporaryPassword } from "./temporary-password";

type Action = "reset" | "turnOffTwoFactor" | "deactivate" | "reactivate";

function run(
  householdId: string,
  action: Action,
  userId: string,
): Promise<ManageMemberState> {
  switch (action) {
    case "reset":
      return resetPassword(householdId, userId);
    case "turnOffTwoFactor":
      return turnOffTwoFactor(householdId, userId);
    default:
      return setMemberActive(householdId, userId, action === "reactivate");
  }
}

/** The menu of a member for the owner, with the dialogs that its actions open. */
export function MemberActions({
  householdId,
  member,
}: {
  householdId: string;
  member: Member;
}) {
  const t = useTranslations();
  const [action, setAction] = useState<Action>("reset");
  // Separate from the content, which stays visible while a dialog fades out.
  const [open, setOpen] = useState<"confirmation" | "password">();
  const [state, setState] = useState<ManageMemberState>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const name = member.displayName;

  function choose(chosen: Action) {
    setAction(chosen);
    setState({});
    if (chosen === "reactivate") {
      // Harmless, so it needs no confirmation. The dialog opens only if it fails.
      perform(chosen);
    } else {
      setOpen("confirmation");
    }
  }

  function perform(chosen: Action) {
    startTransition(async () => {
      const result = await run(householdId, chosen, member.userId).catch(
        (error): ManageMemberState => {
          // Next.js redirects by throwing.
          unstable_rethrow(error);
          return {
            error:
              "The connection failed. The change may have been made anyway. You can safely try again.",
          };
        },
      );
      startTransition(() => {
        setState(result);
        if (result.reset) {
          // Refreshes only after Done: if that failed, the error page would replace the password.
          setOpen("password");
        } else if (result.error) {
          setOpen("confirmation");
        } else {
          close();
        }
      });
    });
  }

  function close() {
    setOpen(undefined);
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={pending}
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("members.actionsFor", { name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {member.active ? (
            <>
              <DropdownMenuItem
                className="py-2 text-base"
                onClick={() => choose("reset")}
              >
                {t("memberActions.reset.label")}
              </DropdownMenuItem>
              {member.twoFactorEnabled && (
                <DropdownMenuItem
                  className="py-2 text-base"
                  onClick={() => choose("turnOffTwoFactor")}
                >
                  {t("memberActions.turnOffTwoFactor.label")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="py-2 text-base"
                variant="destructive"
                onClick={() => choose("deactivate")}
              >
                {t("memberActions.deactivate.label")}
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem
              className="py-2 text-base"
              onClick={() => choose("reactivate")}
            >
              {t("memberActions.reactivate.label")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={open === "confirmation"}
        onOpenChange={(nextOpen) => {
          if (nextOpen || pending) {
            return;
          }
          if (state.error) {
            // The change may have been made anyway.
            close();
          } else {
            setOpen(undefined);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">
              {t(`memberActions.${action}.title`, { name })}
            </AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              {t(`memberActions.${action}.description`, { name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {state.error && !pending && (
            <Alert variant="destructive" lang="en">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel size="lg" disabled={pending}>
              {t("dialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              size="lg"
              variant={action === "deactivate" ? "destructive" : "default"}
              disabled={pending}
              onClick={() => perform(action)}
            >
              {t(`memberActions.${action}.label`)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Closing would lose the password, which can't be shown again. Only Done closes it. */}
      <Dialog open={open === "password"}>
        <DialogContent showCloseButton={false}>
          {state.reset && (
            <TemporaryPassword
              displayName={state.reset.member.displayName}
              username={state.reset.member.username}
              password={state.reset.temporaryPassword}
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
