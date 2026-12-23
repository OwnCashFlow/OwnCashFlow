import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "OwnCashFlow",
  description: "Track and analyse your household's spending.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = await getLocale();

  return (
    <html lang={language} className={GeistSans.variable}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
