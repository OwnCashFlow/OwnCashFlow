import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "cn";
import type { TwoFactorResponse } from "@/api/generated";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TwoFactorActions } from "./two-factor-actions";

/** From this number down, the page asks for new recovery codes. */
const FEW_CODES = 3;

export function TwoFactorSection({
  username,
  enabled,
  recoveryCodesLeft,
}: TwoFactorResponse & { username: string }) {
  const t = useTranslations("twoFactor");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-semibold tracking-tight">{t("title")}</h2>
        {enabled && <Badge>{t("on")}</Badge>}
      </div>
      <Card>
        <CardContent className="flex flex-col gap-4">
          {enabled ? (
            <>
              <p>{t("codesLeft", { count: recoveryCodesLeft })}</p>
              {recoveryCodesLeft <= FEW_CODES && (
                <Alert variant="destructive" role="note">
                  <TriangleAlertIcon />
                  <AlertDescription>{t("fewCodes")}</AlertDescription>
                </Alert>
              )}
              <TwoFactorActions username={username} />
            </>
          ) : (
            <>
              <p>{t("description")}</p>
              <Link
                href="/account/two-factor"
                className={cn(buttonVariants({ size: "lg" }))}
              >
                {t("turnOn")}
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
