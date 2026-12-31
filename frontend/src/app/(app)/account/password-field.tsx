import { useTranslations } from "next-intl";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Asks for the password again before a change to the two-factor sign-in. */
export function PasswordField({ username }: { username: string }) {
  const t = useTranslations("twoFactor");
  return (
    <>
      {/* Tells password managers which account the password belongs to. */}
      <input
        type="text"
        autoComplete="username"
        value={username}
        readOnly
        hidden
      />
      <Field>
        <FieldLabel htmlFor="two-factor-password">{t("password")}</FieldLabel>
        <Input
          id="two-factor-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
    </>
  );
}
