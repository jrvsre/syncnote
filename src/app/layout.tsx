import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "SyncNote — Free Online Notes Taker — Notepad Online",
  description:
    "Un bloc de notas rápido, ligero y sin distracciones. Captura ideas y organízalas en carpetas.",
  applicationName: "Notas",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#12151c" },
  ],
};

/**
 * Runs synchronously in <head> before the first paint so the saved theme is
 * applied without a flash of the wrong palette.
 */
const themeInitScript = `(function(){try{var t=localStorage.getItem("mynotes:theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;var lang=localStorage.getItem("mynotes:language");if(lang!=="en"&&lang!=="es"){lang="en";}document.documentElement.lang=lang;}catch(e){document.documentElement.dataset.theme="light";document.documentElement.lang="en";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="h-dvh overflow-hidden">{children}</body>
    </html>
  );
}
