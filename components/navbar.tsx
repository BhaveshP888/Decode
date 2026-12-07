"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useScanStatus } from "@/components/scan-provider";
import { createClient } from "@/lib/supabase/client";
import {
  ChartLineUp,
  CalendarCheck,
  SignOut,
  House,
  Scales,
  Sparkle,
  SlidersHorizontal,
} from "@phosphor-icons/react";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { loading: isScanning, hasUnseenResult } = useScanStatus();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/landing");
  };

  const isActive = (path: string) => pathname === path;

  const navLinkClass = (path: string) =>
    `relative inline-flex items-center justify-center gap-1.5 h-10 rounded-xl px-3 sm:px-3.5 text-xs sm:text-[13px] font-medium transition-colors duration-150 select-none ${
      isActive(path)
        ? "text-[#f4f1ea] bg-[#161b18] border border-emerald-500/35 shadow-[inset_0_1px_0_rgba(244,241,234,0.04)]"
        : "text-[#9ca39b] hover:text-[#f4f1ea] hover:bg-[#101311] border border-transparent"
    }`;

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 flex items-center justify-between px-4 sm:px-6 md:px-10 h-16 border-b border-[#f4f1ea]/[0.08] bg-[#080a09]/92 backdrop-blur-md"
    >
      <Link
        href="/"
        prefetch={true}
        className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0 rounded-lg py-1"
      >
        <div className="w-7 h-7 rounded-lg border border-emerald-500/25 bg-[#101311] flex items-center justify-center overflow-hidden transition-transform duration-150 group-hover:scale-105 active:scale-95">
          <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-xl tracking-tight text-[#f4f1ea] group-hover:text-emerald-300 transition-colors leading-none">
            Decode
          </span>
          <span className="hidden lg:inline font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b736b]">
            Label Scanner
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
        <Link href="/" prefetch={true} className={navLinkClass("/")} aria-label="Home">
          <House
            size={15}
            weight={isActive("/") ? "fill" : "regular"}
            className={isActive("/") ? "text-emerald-400" : undefined}
          />
          <span className="hidden md:inline">Home</span>
          {isScanning && pathname !== "/" && (
            <span
              title="Scan running in background"
              className="w-2 h-2 rounded-full border border-emerald-400 border-t-transparent animate-spin"
            />
          )}
          {!isScanning && hasUnseenResult && pathname !== "/" && (
            <span title="Scan complete" className="w-2 h-2 rounded-full bg-emerald-400" />
          )}
        </Link>

        <Link href="/guru" prefetch={true} className={navLinkClass("/guru")} aria-label="Health Guru">
          <Sparkle
            size={15}
            weight={isActive("/guru") ? "fill" : "regular"}
            className={isActive("/guru") ? "text-emerald-400" : undefined}
          />
          <span className="hidden md:inline">Guru</span>
        </Link>

        <Link href="/history" prefetch={true} className={navLinkClass("/history")} aria-label="Exposure">
          <ChartLineUp
            size={15}
            weight={isActive("/history") ? "bold" : "regular"}
            className={isActive("/history") ? "text-emerald-400" : undefined}
          />
          <span className="hidden md:inline">Exposure</span>
        </Link>

        <Link href="/compare" prefetch={true} className={navLinkClass("/compare")} aria-label="Compare">
          <Scales
            size={15}
            weight={isActive("/compare") ? "fill" : "regular"}
            className={isActive("/compare") ? "text-emerald-400" : undefined}
          />
          <span className="hidden md:inline">Compare</span>
        </Link>

        <Link href="/plan" prefetch={true} className={navLinkClass("/plan")} aria-label="Plan">
          <CalendarCheck
            size={15}
            weight={isActive("/plan") ? "fill" : "regular"}
            className={isActive("/plan") ? "text-emerald-400" : undefined}
          />
          <span className="hidden md:inline">Plan</span>
        </Link>

        <Link href="/profile" prefetch={true} className={navLinkClass("/profile")} aria-label="Profile">
          <SlidersHorizontal
            size={15}
            weight={isActive("/profile") ? "bold" : "regular"}
            className={isActive("/profile") ? "text-emerald-400" : undefined}
          />
          <span className="hidden lg:inline">Profile</span>
        </Link>

        <div className="w-px h-4 bg-[#f4f1ea]/10 mx-1 sm:mx-1.5 shrink-0" />

        <Button
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          aria-label="Sign out"
          className="text-[#9ca39b] hover:text-[#f4f1ea] hover:bg-[#101311] gap-1.5 h-10 rounded-xl px-3 text-xs font-medium shrink-0 cursor-pointer"
        >
          <SignOut size={15} />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </nav>
  );
}
