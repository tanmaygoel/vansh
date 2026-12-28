import "@fontsource/mukta/400.css";
import "@fontsource/mukta/600.css";
import "@fontsource/tiro-devanagari-hindi/400.css";
import "@fontsource/mukta-mahee/gurmukhi-400.css";
import "@fontsource/mukta-mahee/gurmukhi-600.css";
import "@fontsource/mukta-vaani/gujarati-400.css";
import "@fontsource/mukta-vaani/gujarati-600.css";
import "@fontsource/noto-sans-bengali/bengali-400.css";
import "@fontsource/noto-sans-bengali/bengali-600.css";
import "@fontsource/eczar/devanagari-600.css";
import "@fontsource/eczar/latin-600.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Vansh: your parents talk, and the family tree draws itself",
  description: "Hear your family's stories in their own voices, on a tree that grows as they speak.",
  openGraph: { type: "website", siteName: "Vansh", images: [{ url: "/share.png", width: 1200, height: 630, alt: "The Kesari family tree in Vansh" }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#8f1f19" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
