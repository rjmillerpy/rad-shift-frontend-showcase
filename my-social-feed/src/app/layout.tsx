import type { Metadata } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

import GlobalAudioProvider from "@/components/GlobalAudioProvider";
import DunkWatcher from "@/components/dunk/DunkWatcher";
import MiniPlayer from "@/components/MiniPlayer";
import PageViewTracker from "@/components/PageViewTracker";
import AmbleEmbedBridge from "@/components/AmbleEmbedBridge";
import { MaterialDefinitions } from "@/components/softtouch/MaterialDefinitions";
import AppShell from "@/components/softtouch/AppShell";
import { SoftTouchProvider } from "@/lib/softtouch/useSoftTouch";
import { SOFT_TOUCH_SCRIPT } from "@/lib/softtouch/bootstrap";
import {
  DEFAULT_MATERIAL,
  DEFAULT_THEME,
  getTheme,
} from "@/lib/softtouch/materials";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  // Only the /design heading uses it today: download it where it is used,
  // not on every page.
  preload: false,
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "RadShift",
  description: "RadShift",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${fraunces.variable}`}
      data-material={DEFAULT_MATERIAL}
      data-theme={DEFAULT_THEME}
      data-mood={getTheme(DEFAULT_THEME).mood}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SOFT_TOUCH_SCRIPT }} />
      </head>
      <body className="antialiased">
        <MaterialDefinitions />
        <SoftTouchProvider>
          <GlobalAudioProvider>
            {children}
            <AppShell />
            <MiniPlayer />
            <PageViewTracker />
            <AmbleEmbedBridge />
            <DunkWatcher />
          </GlobalAudioProvider>
        </SoftTouchProvider>
      </body>
    </html>
  );
}
