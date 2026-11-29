import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { LegalFooter } from "@/components/LegalFooter";
import { SkipLink } from "@/components/SkipLink";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://doer.done.app";
const title = "Doer by Done — Earn doing local jobs";
const description =
  "Doer is how local people earn with Done, a local services marketplace. Pick up nearby jobs like moving help, yard work, cleaning, errands and pet care, work your own hours, and get paid.";

// One text font everywhere. Bricolage is kept only for the "doer" wordmark.
const textFont = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const brandFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-bricolage",
  display: "swap",
});

// Light-only design: keep Safari's toolbar and built-in controls light even
// when the phone is in dark mode.
export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Doer by Done",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${brandFont.variable} ${textFont.variable}`}>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        <SkipLink />
        <Nav />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <LegalFooter />
      </body>
    </html>
  );
}
