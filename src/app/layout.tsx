import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AmbientBackground } from "@/components/experience/ambient-background";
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
  "r.dataset.pattern=localStorage.getItem('symposium:pattern:v1')==='dots'?'dots':'grid';" +
  "try{var g=localStorage.getItem('symposium:gradient:v1');try{g=JSON.parse(g).id}catch(e){}if(['none','soft-mesh','diagonal','radial-glow','custom'].indexOf(g)<0)g='none';r.dataset.gradient=g}catch(e){r.dataset.gradient='none'}" +
  "if(sessionStorage.getItem('symposium:booted')==='1'){d.booted='true'}}catch(e){}";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="dark h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body className="relative flex min-h-full flex-col">
        <AmbientBackground />
        <LoadingSequenceLazy />
        <ThemeProvider>
          <GuestProvider>
            <ThemeGuestBridge />
            {children}
          </GuestProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
