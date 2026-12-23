import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { Cairo, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { routing } from "@/i18n/routing";
import { CartProvider } from "@/components/store/CartProvider";
import { CartDrawer } from "@/components/store/CartDrawer";
import "../globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://athar-full-stack-store.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ATHAR | أثر — Luxury Perfumes & Gifts",
    template: "%s | ATHAR",
  },
  description:
    "Crafted luxury fragrances, artisanal oud, and curated gift sets.",
  openGraph: {
    type: "website",
    siteName: "ATHAR | أثر",
    images: [{ url: "/images/products/royal-oud.jpg" }],
  },
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${jakarta.variable} ${cormorant.variable} ${cairo.variable} antialiased`}
    >
      <body className="min-h-screen bg-background text-foreground flex flex-col">
        <NextIntlClientProvider messages={messages}>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
          <Toaster
            position={dir === "rtl" ? "top-left" : "top-right"}
            richColors
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
