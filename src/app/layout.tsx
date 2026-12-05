import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem("clearcheck-theme");
    var dark = stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    var root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
  } catch (error) {}
})();
`;

export const metadata: Metadata = {
  title: "ClearCheck · Fact check",
  description:
    "Check a statement or screenshot and view the evidence behind the result.",
  applicationName: "ClearCheck",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ClearCheck",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#10151c" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="bg-[#f5f6f8] text-[#2d3643] antialiased transition-colors dark:bg-[#10151c] dark:text-[#e4e8ee]">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}