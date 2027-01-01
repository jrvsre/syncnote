import type { Metadata, Viewport } from "next";

import { LanguageBootstrap } from "@/components/i18n/LanguageBootstrap";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site-metadata";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#12151c" },
  ],
};

/**
 * Runs synchronously in <head> before the first paint so the saved theme is
 * applied without a flash of the wrong palette.
 */
const themeInitScript = `(function(){try{var t=localStorage.getItem("mynotes:theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;var lang=localStorage.getItem("mynotes:language");if(lang!=="en"&&lang!=="es"){lang="en";var list=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language];for(var i=0;i<list.length;i++){var tag=String(list[i]||"").toLowerCase();if(tag==="es"||tag.indexOf("es-")===0){lang="es";break;}if(tag==="en"||tag.indexOf("en-")===0){lang="en";break;}}}document.documentElement.lang=lang;}catch(e){document.documentElement.dataset.theme="light";document.documentElement.lang="en";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <LanguageBootstrap />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
