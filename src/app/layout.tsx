import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AmbientBackground } from "@/components/experience/ambient-background";
import { LoadingSequence } from "@/components/experience/loading-sequence";
import { GuestProvider } from "@/components/guest/guest-provider";
import { siteConfig } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  authors: [{ name: siteConfig.author }],
  creator: siteConfig.author,
  publisher: siteConfig.author,
};

export const viewport: Viewport = {
  themeColor: "#050505",
};

/**
 * Runs before first paint: hides the boot overlay when this session already
 * saw it, so repeat loads never flash a loading screen.
 */
const bootScript = `try{if(sessionStorage.getItem('symposium:booted')==='1'){document.documentElement.dataset.booted='true'}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="dark h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="relative flex min-h-full flex-col">
        <AmbientBackground />
        <LoadingSequence />
        <GuestProvider>{children}</GuestProvider>
      </body>
    </html>
  );
}
