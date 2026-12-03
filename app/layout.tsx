import type { Metadata } from "next";
import { ThemeCord } from "@/components/theme-cord";
import "./globals.css";

export const metadata: Metadata = {
  title: "DISAS — DD Internal Systems & Alignment",
  description: "Centralised Lynchpins, workstreams, workload and capacity system",
  icons: {
    icon: "/assets/dd-favicon.png",
    shortcut: "/assets/dd-favicon.png",
    apple: "/assets/dd-favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t;try{t=localStorage.getItem("disas-theme")}catch(e){}if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)})();`,
          }}
        />
      </head>
      <body className="bg-[var(--bg)] text-[var(--ink)] antialiased">
        <ThemeCord />
        {children}
      </body>
    </html>
  );
}
