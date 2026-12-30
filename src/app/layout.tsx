import type { Metadata } from "next";
import { Suspense } from "react";
import Navbar from '@/components/Navbar';
import RouteScopedFloatingTerminal from "@/components/RouteScopedFloatingTerminal";
import RouteScopedShortcutsHelp from "@/components/RouteScopedShortcutsHelp";
import CommandPaletteClient from '@/components/CommandPaletteClient';
import MotionProvider from '@/components/MotionProvider';
import ThemeProvider from '@/components/ThemeProvider';
import { Cormorant } from 'next/font/google';
import localFont from 'next/font/local';
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const cormorant = Cormorant({
  weight: ['300', '400', '500', '700'],
  subsets: ['latin'],
  variable: '--font-cormorant',
  preload: false,
  display: 'swap',
});

/**
 * Geist, cut to latin, arrows and the weights in use: 18 KB where the package
 * ships 70. Fonts and the first photograph race for the same bandwidth.
 */
const sans = localFont({
  src: './fonts/GeistLatin.woff2',
  variable: '--font-geist-sans',
  weight: '400 700',
  display: 'swap',
});

/** Playfair at its largest optical size and lightest weight, cut to latin. */
const display = localFont({
  src: './fonts/PlayfairDisplayCut.woff2',
  variable: '--font-display-cut',
  weight: '300',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

const SITE_URL = "https://www.jordidimass.com";
const OG_IMAGE = "https://utfs.io/f/c07cbb6c-bf22-46bc-bdc3-c711408f5856-1xaifo.jpg";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Jordi Dimas",
    template: "%s | Jordi Dimas",
  },
  description: "Software developer from Guatemala with a deep fascination for physics, systems theory, and computer science.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Jordi Dimas",
    title: "Jordi Dimas",
    description: "Software developer from Guatemala with a deep fascination for physics, systems theory, and computer science.",
    images: [{ url: OG_IMAGE, width: 400, height: 400, alt: "Jordi Dimas" }],
  },
  twitter: {
    card: "summary",
    title: "Jordi Dimas",
    description: "Software developer from Guatemala with a deep fascination for physics, systems theory, and computer science.",
    creator: "@jordidimass",
    images: [OG_IMAGE],
  },
  alternates: {
    canonical: SITE_URL,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isVercel = process.env.VERCEL === "1";

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <style dangerouslySetInnerHTML={{ __html: `*{scrollbar-width:thin;scrollbar-color:transparent transparent}html[data-scrolling] *,html[data-scrolling]{scrollbar-color:var(--color-brand-accent) transparent}*::-webkit-scrollbar{width:10px;height:10px}*::-webkit-scrollbar-track,*::-webkit-scrollbar-corner{background:transparent}*::-webkit-scrollbar-thumb{background-color:transparent;border:3px solid transparent;border-radius:999px;background-clip:padding-box}html[data-scrolling] ::-webkit-scrollbar-thumb{background-color:var(--color-brand-accent)}` }} />
        <script dangerouslySetInnerHTML={{ __html: `try{var st;addEventListener('scroll',function(){var d=document.documentElement;if(!d.hasAttribute('data-scrolling'))d.setAttribute('data-scrolling','');clearTimeout(st);st=setTimeout(function(){d.removeAttribute('data-scrolling')},900)},{capture:true,passive:true});var mq=window.matchMedia;var s=localStorage.getItem('jd-motion');var on=s===null?!mq.call(window,'(prefers-reduced-motion: reduce)').matches:s!=='false';document.documentElement.setAttribute('data-motion',on?'on':'off');window.matchMedia=function(q){if(typeof q==='string'&&q.indexOf('prefers-reduced-motion')!==-1&&document.documentElement.getAttribute('data-motion')!=='off'){return{matches:false,media:q,onchange:null,addListener:function(){},removeListener:function(){},addEventListener:function(){},removeEventListener:function(){},dispatchEvent:function(){return false}};}return mq.apply(window,arguments)};var t=localStorage.getItem('jd-theme');var light=t==='light'||(t!=='dark'&&mq.call(window,'(prefers-color-scheme: light)').matches);document.documentElement.setAttribute('data-theme',light?'light':'dark');document.documentElement.style.colorScheme=light?'light':'dark';if(localStorage.getItem('jd-edition')==='legacy')document.documentElement.setAttribute('data-edition','legacy')}catch(e){}` }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebSite",
                  "@id": `${SITE_URL}/#website`,
                  "url": SITE_URL,
                  "name": "Jordi Dimas",
                  "description": "Software developer from Guatemala with a deep fascination for physics, systems theory, and computer science.",
                },
                {
                  "@type": "Person",
                  "@id": `${SITE_URL}/#person`,
                  "name": "Jordi Dimas",
                  "url": SITE_URL,
                  "image": OG_IMAGE,
                  "sameAs": [
                    "https://x.com/jordidimass",
                    "https://github.com/jordidimass",
                    "https://www.linkedin.com/in/jordidimass/",
                    "https://huggingface.co/jordidimass",
                  ],
                },
              ],
            }),
          }}
        />
      </head>
      <body className={`${display.variable} ${cormorant.variable} ${sans.variable} font-sans antialiased`}>
        <MotionProvider>
        <ThemeProvider>
          <Navbar />
          <main className="pt-16">
            {children}
            {isVercel ? (
              <>
                <Analytics />
                <SpeedInsights />
              </>
            ) : null}
          </main>
          <Suspense>
            <RouteScopedFloatingTerminal />
            <RouteScopedShortcutsHelp />
          </Suspense>
          <CommandPaletteClient />
        </ThemeProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
