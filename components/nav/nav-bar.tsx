"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Home, NotebookText, MapPin, Heart, Trophy, Menu, X } from "lucide-react";
import Image from "next/image";
import NavLinks from "@/components/nav/nav-links";
import UserMenu from "@/components/nav/user-menu";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { NAV_ICON_BUTTON_BASE } from "@/lib/nav-icon-button";
import { STICKER_BUTTON_BASE } from "@/lib/sticker-button";

const navItems = [
  { name: "首頁", url: "/", icon: Home },
  { name: "日誌", url: "/log", icon: NotebookText },
  { name: "地圖", url: "/map", icon: MapPin },
  { name: "收藏", url: "/favorites", icon: Heart },
  { name: "成就", url: "/badges", icon: Trophy },
];

export default function NavBar() {
  const { user, checkingAuth: loading } = useCurrentUser();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const [menuPathname, setMenuPathname] = useState(pathname);
  if (pathname !== menuPathname) {
    setMenuPathname(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  if (pathname === "/login") {
    return null;
  }

  return (

    <div className="sticky top-0 z-40 w-full min-w-0 max-w-6xl mx-auto h-[100px] min-[760px]:h-[108px]">
      <nav
        ref={navRef}
        className={`absolute left-2.5 right-2.5 top-3 overflow-hidden bg-white rounded-2xl border-[3px] border-[#3C332B] transition-shadow duration-200 min-[760px]:left-6 min-[760px]:right-6 ${
          scrolled ? "shadow-[6px_6px_0_0_#3C332B]" : "shadow-[4px_4px_0_0_#3C332B]"
        }`}
      >
        <div className="flex items-center justify-between px-3 py-3 min-[760px]:px-8 min-[760px]:py-4">
          <div className="flex items-center gap-6 min-[760px]:gap-8 min-w-0">
            <Link href="/" className="flex items-center shrink-0 transition-transform hover:scale-105">
              <Image src="/bobalog.png" alt="BobaLog" width={110} height={49} loading="eager" className="h-[49px] w-[110px]" />
            </Link>

            <div className="hidden min-[760px]:block">
              <NavLinks items={navItems} />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "關閉選單" : "開啟選單"}
              aria-expanded={menuOpen}
              className={`${NAV_ICON_BUTTON_BASE} hover:scale-110 hover:shadow-[2px_2px_0_0_#3C332B] min-[760px]:hidden`}
            >
              {menuOpen ? (
                <X className="h-4 w-4 text-[#3C332B]" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4 text-[#3C332B]" aria-hidden="true" />
              )}
            </button>

            <div className="h-9 min-w-9 min-[760px]:w-24 flex items-center justify-end">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : user ? (
                <UserMenu user={user} />
              ) : (
                <Link href="/login">
                  <Button className={`${STICKER_BUTTON_BASE} rounded-xl h-8 px-2.5 text-xs min-[760px]:h-9 min-[760px]:px-4 min-[760px]:text-sm`}>
                    登入
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        {menuOpen && (
          <div className="min-[760px]:hidden border-t-[3px] border-[#3C332B]">
            {navItems.map((item) => {
              const isActive = pathname === item.url;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.url}
                  className={`flex items-center gap-3 px-5 py-3 text-sm font-medium border-b border-[#E3D8C6] last:border-b-0 transition-colors ${
                    isActive ? "bg-[#A6C285] text-[#3C332B]" : "text-[#6B5D4F] hover:bg-[#F6EFE4]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.name}
                </Link>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
}
