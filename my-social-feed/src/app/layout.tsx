import type { Metadata } from "next";
import { headers } from "next/headers";
import { Audiowide, DM_Sans, Orbitron } from "next/font/google";
import localFont from "next/font/local";
import { BRAND_NAME } from "@/lib/brand";
import "./globals.css";

import GlobalAudioProvider from "@/components/GlobalAudioProvider";
import DunkWatcher from "@/components/dunk/DunkWatcher";
import MiniPlayer from "@/components/MiniPlayer";
import PageViewTracker from "@/components/PageViewTracker";
import AmbleEmbedBridge from "@/components/AmbleEmbedBridge";
import { MaterialDefinitions } from "@/components/softtouch/MaterialDefinitions";
import AppShell from "@/components/softtouch/AppShell";
import WelcomeNotice from "@/components/account/WelcomeNotice";
import { SoftTouchProvider } from "@/lib/softtouch/useSoftTouch";
import { ReadingSettingsProvider } from "@/hooks/useReadingSettings";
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

const orbitron = Orbitron({
  variable: "--font-orbitron",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const audiowide = Audiowide({
  variable: "--font-audiowide",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const neuropol = localFont({
  src: "./fonts/Neuropol.woff2",
  variable: "--font-neuropol",
  weight: "400",
  style: "normal",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: BRAND_NAME,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${orbitron.variable} ${audiowide.variable} ${neuropol.variable}`}
      data-material={DEFAULT_MATERIAL}
      data-theme={DEFAULT_THEME}
      data-mood={getTheme(DEFAULT_THEME).mood}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: SOFT_TOUCH_SCRIPT }}
        />
      </head>
      <body className="antialiased">
        <MaterialDefinitions />
        <SoftTouchProvider>
          <ReadingSettingsProvider>
            <GlobalAudioProvider>
              <WelcomeNotice />
              {children}
              <AppShell />
              <MiniPlayer />
              <PageViewTracker />
              <AmbleEmbedBridge />
              <DunkWatcher />
            </GlobalAudioProvider>
          </ReadingSettingsProvider>
        </SoftTouchProvider>
      </body>
    </html>
  );
}
