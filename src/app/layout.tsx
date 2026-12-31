import type { Metadata, Viewport } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_Thai,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { AppPreferencesProvider } from "@/components/AppPreferencesProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai"],
  variable: "--font-noto-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('examq_theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}var l=localStorage.getItem('examq_locale');if(l==='th'||l==='en'){document.documentElement.lang=l;}}catch(e){}})();`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ExamQ · Bathroom Queue",
  description: "Real-time exam hall bathroom queue coordination.",
  authors: [{ name: "Piyakawin Sodsoon", url: "https://github.com/Enksodsoon" }],
  creator: "Piyakawin Sodsoon",
  appleWebApp: {
    capable: true,
    title: "ExamQ",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${plusJakarta.variable} ${notoSansThai.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-[#F3F2EE] font-sans text-[#181817] transition-colors selection:bg-[#FCEAD0] selection:text-[#181817] dark:bg-[#111110] dark:text-[#F5F4F0] dark:selection:bg-[#C94D0C]/40 dark:selection:text-[#F5F4F0]">
        <a
          href="#main-content"
          className="fixed -top-24 left-3 z-50 inline-flex min-h-[44px] items-center rounded-full bg-[#181817] px-5 text-xs font-semibold text-white opacity-0 focus:top-3 focus:opacity-100 focus:ring-2 focus:ring-[#E8641A] focus:outline-none dark:bg-[#F5F4F0] dark:text-[#181817]"
        >
          Skip to main content
        </a>
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
