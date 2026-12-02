"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useScan } from "@/components/scan-provider";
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
  const { loading: isScanning, hasUnseenResult } = useScan();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/landing");
  };

  const isActive = (path: string) => pathname === path;

  const navLinkClass = (path: string) =>
    `inline-flex items-center justify-center gap-1.5 h-9 rounded-full px-3 sm:px-3.5 text-xs sm:text-sm font-medium transition-colors duration-150 select-none ${
      isActive(path)
        ? "text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 shadow-sm"
        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent"
    }`;

  return (
    <nav className="sticky top-0 z-40 flex items-center justify-between px-4 sm:px-6 md:px-10 h-16 border-b border-white/[0.07] bg-[#0b0c0e]/85 backdrop-blur-xl">
      <Link
        href="/"
        prefetch={true}
        className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
      >
        <div className="w-7 h-7 rounded-lg flex items-center justify-center overflow-hidden transition-transform duration-150 group-hover:scale-105 active:scale-95 shadow-sm">
          <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover" />
        </div>
        <span className="font-heading font-semibold text-white tracking-tight text-base transition-colors group-hover:text-zinc-200">
          Decode
        </span>
      </Link>

      <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
        <Link href="/" prefetch={true} className={navLinkClass("/")} aria-label="Home">
          <House size={15} weight={isActive("/") ? "bold" : "regular"} />
          <span className="hidden md:inline">Home</span>
          {isScanning && pathname !== "/" && (
            <span
              title="Scan running in background"
              className="w-2 h-2 rounded-full border border-emerald-400 border-t-transparent animate-spin"
            />
          )}
          {!isScanning && hasUnseenResult && pathname !== "/" && (
            <span
              title="Scan complete"
              className="w-2 h-2 rounded-full bg-emerald-400"
            />
          )}
        </Link>

        <Link href="/guru" prefetch={true} className={navLinkClass("/guru")} aria-label="Health Guru">
          <Sparkle size={15} weight={isActive("/guru") ? "fill" : "regular"} />
          <span className="hidden md:inline">Guru</span>
        </Link>

        <Link href="/history" prefetch={true} className={navLinkClass("/history")} aria-label="Exposure">
          <ChartLineUp size={15} weight={isActive("/history") ? "bold" : "regular"} />
          <span className="hidden md:inline">Exposure</span>
        </Link>

        <Link href="/compare" prefetch={true} className={navLinkClass("/compare")} aria-label="Compare">
          <Scales size={15} weight={isActive("/compare") ? "bold" : "regular"} />
          <span className="hidden md:inline">Compare</span>
        </Link>

        <Link href="/plan" prefetch={true} className={navLinkClass("/plan")} aria-label="Plan">
          <CalendarCheck size={15} weight={isActive("/plan") ? "bold" : "regular"} />
          <span className="hidden md:inline">Plan</span>
        </Link>

        <Link href="/profile" prefetch={true} className={navLinkClass("/profile")} aria-label="Profile">
          <SlidersHorizontal size={15} weight={isActive("/profile") ? "bold" : "regular"} />
          <span className="hidden lg:inline">Profile</span>
        </Link>

        <div className="w-px h-4 bg-white/10 mx-1 sm:mx-1.5 shrink-0" />

        <Button
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          className="text-zinc-400 hover:text-white hover:bg-white/[0.05] gap-1.5 h-9 rounded-full px-3 text-xs font-medium shrink-0"
        >
          <SignOut size={15} />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </nav>
  );
}
