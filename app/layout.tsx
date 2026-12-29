import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import NavBar from "@/components/nav/nav-bar";
import Footer from "@/components/footer";
import BadgeUnlockToast from "@/components/badges/badge-unlock-toast";
import ChatPanel from "@/components/chat/chat-panel";
import { CurrentUserProvider } from "@/lib/hooks/useCurrentUser";
import { UserBadgesProvider } from "@/lib/hooks/useUserBadges";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BobaLog",
  description: "手搖飲紀錄",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-TW"
      className={`${geistSans.variable} ${geistMono.variable} min-h-full antialiased`}
    >
      <body className="min-h-screen w-full overflow-x-hidden grid grid-rows-[auto_1fr_auto]">
        <Script id="disable-scroll-restoration" strategy="beforeInteractive">
          {"if ('scrollRestoration' in window.history) { window.history.scrollRestoration = 'manual'; }"}
        </Script>

        <CurrentUserProvider>
          <UserBadgesProvider>
            <NavBar />
            {children}
            <Footer />
            <BadgeUnlockToast />
            <ChatPanel />
          </UserBadgesProvider>
        </CurrentUserProvider>
        
      </body>
    </html>
  );
}