import type { Metadata, Viewport } from "next";
import { inter, geistMono } from "./fonts";
import "./globals.css";
import "../styles/appearance.css";
import "../styles/preferences.css";
import "../styles/workspace-ios.css";
import { ThemeProvider } from "@/components/ThemeProvider";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export const metadata: Metadata = {
  title: "KABAW | Your Farm, Today",
  description: "Field observations, weather outlooks and crop context to help farmers plan their day.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    title: "KABAW Space",
    statusBarStyle: "black-translucent",
    startupImage: [
      "/icon-512x512.png"
    ]
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          storageKey="boardui:theme"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
