"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ChangeCategoryState } from "@/categories/actions";

/** Runs an action. A lost connection becomes an error to show, like every other failure. */
export async function attempt(
  action: () => Promise<ChangeCategoryState>,
): Promise<ChangeCategoryState> {
  try {
    return await action();
  } catch (error) {
    // Next.js redirects by throwing.
    unstable_rethrow(error);
    return {
      error:
        "The connection failed. The change may have been made anyway. You can safely try again.",
    };
  }
}

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  /** The current name, when renaming. */
  name?: string;
  save: (name: string) => Promise<ChangeCategoryState>;
};

/** Asks for the name of a category, a new one or one to rename. */
export function CategoryDialog({
  open,
  onClose,
  title,
  submitLabel,
  name,
  save,
}: Props) {
  const t = useTranslations("categories");
  // What was entered, so that the form can show it again next to the error.
  const [state, setState] = useState<{ entered?: string; error?: string }>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(form: FormData) {
    const entered = String(form.get("name") ?? "");
    startTransition(async () => {
      const { error } = await attempt(() => save(entered));
      startTransition(() => {
        setState({ entered, error });
        if (!error) {
          onClose();
          router.refresh();
        }
      });
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || pending) {
          return;
        }
        onClose();
        if (state.error) {
          // The change may have been made anyway.
          router.refresh();
        }
      }}
      onOpenChangeComplete={(nowOpen) => {
        // Not earlier, because the content stays visible while the dialog fades out.
        if (!nowOpen) {
          setState({});
        }
      }}
    >
      <DialogContent showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form action={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="category-name">{t("name")}</FieldLabel>
              <Input
                id="category-name"
                name="name"
                autoComplete="off"
                maxLength={50}
                required
                defaultValue={state.entered ?? name}
              />
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {submitLabel}
            </Button>
            {state.error && !pending && (
              <Alert variant="destructive" lang="en">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
