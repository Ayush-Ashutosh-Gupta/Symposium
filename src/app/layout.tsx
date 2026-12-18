import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ChatDock } from "@/components/assistant/chat-dock";
import { AmbientBackground } from "@/components/experience/ambient-background";
import { DeviceSync } from "@/components/experience/device-sync";
import { LoadingSequenceLazy } from "@/components/experience/loading-sequence-lazy";
import { GuestProvider } from "@/components/guest/guest-provider";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeGuestBridge } from "@/components/theme/theme-guest-bridge";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#050505" },
  ],
};

/**
 * Runs before first paint: applies the saved theme and background pattern,
 * so the page never flashes the wrong look. The token values live in
 * globals.css, keyed by data-theme; this script only names the choice.
 */
const LOOK_SCRIPT =
  "try{var r=document.documentElement,d=r.dataset," +
  "t=localStorage.getItem('symposium:theme:v1')," +
  "ok=['porcelain-light','frost-glass','sand-stone','sepia-warm','rose-quartz','platinum-mono','graphite-dark','midnight-ink','slate-teal','deep-forest','cobalt-dusk','plum-velvet']," +
  "id=ok.indexOf(t)>=0?t:'graphite-dark',dark=id==='graphite-dark'||id==='midnight-ink'||id==='slate-teal'||id==='deep-forest'||id==='cobalt-dusk'||id==='plum-velvet';" +
  "r.dataset.theme=id;r.classList.toggle('dark',dark);r.classList.toggle('light',!dark);" +
  "var __p=localStorage.getItem('symposium:pattern:v1');r.dataset.pattern=(__p==='dots'||__p==='strings')?__p:'grid';" +
  "try{var g=localStorage.getItem('symposium:gradient:v1');try{g=JSON.parse(g).id}catch(e){}if(['none','soft-mesh','diagonal','radial-glow','custom'].indexOf(g)<0)g='none';r.dataset.gradient=g}catch(e){r.dataset.gradient='none'}}catch(e){}" +
  "try{var __d=(function(){try{var ua=navigator.userAgent||'',p=navigator.platform||'',t=navigator.maxTouchPoints||0;var coarse=matchMedia('(pointer: coarse)').matches,fine=matchMedia('(pointer: fine)').matches,hover=matchMedia('(hover: hover)').matches;var w=innerWidth;var tablet=/iPad|Tablet/i.test(ua)||/Android(?!.*Mobile)/i.test(ua)||(p==='MacIntel'&&t>1);var phone=/Mobi|Android.*Mobile|iPhone|iPod|Windows Phone|BlackBerry|IEMobile/i.test(ua);if(tablet)return 'tablet';if(phone)return 'phone';if(coarse&&!fine){if(w<768)return 'phone';if(w<1024)return 'tablet';return 'tablet';}if(fine||hover)return 'desktop';if(w<768)return 'phone';if(w<1024)return 'tablet';return 'desktop';}catch(e){return 'desktop';}})();r.dataset.device=__d;}catch(e){}";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="dark h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <link
          rel="manifest"
          href="/manifest.webmanifest"
          crossOrigin="use-credentials"
        />
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body className="relative flex min-h-full flex-col">
        <DeviceSync />
        <AmbientBackground />
        <LoadingSequenceLazy />
        <ThemeProvider>
          <GuestProvider>
            <ThemeGuestBridge />
            {children}
            <ChatDock />
          </GuestProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
