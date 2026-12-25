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

export const metadata: Metadata = {
  title: "Vansh",
  description: "Your parents talk, and the family tree draws itself.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#8f1f19" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
