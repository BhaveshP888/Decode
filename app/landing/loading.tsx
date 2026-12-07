import Image from "next/image";

export default function LandingLoading() {
  return (
    <div className="min-h-[100dvh] bg-[#080a09] text-[#f4f1ea] overflow-x-hidden selection:bg-emerald-500/25">
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 md:px-12 h-16 border-b border-[#f4f1ea]/[0.08] bg-[#080a09]/92">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg border border-emerald-500/25 bg-[#101311] flex items-center justify-center overflow-hidden">
            <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover" />
          </div>
          <span className="font-serif text-xl text-[#f4f1ea] tracking-tight leading-none">Decode</span>
        </div>

        <div className="w-32 h-10 rounded-xl bg-[#101311] border border-[#f4f1ea]/[0.08] animate-pulse" />
      </nav>

      <section className="relative min-h-[100dvh] flex flex-col justify-center pt-16">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-24 animate-pulse space-y-6">
          <div className="w-56 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20" />
          <div className="w-96 max-w-full h-16 bg-[#101311] rounded-2xl border border-[#f4f1ea]/[0.06]" />
          <div className="w-80 max-w-full h-16 bg-[#101311] rounded-2xl border border-[#f4f1ea]/[0.06]" />
          <div className="w-[460px] max-w-full h-12 bg-[#101311]/70 rounded-xl" />
          <div className="w-48 h-12 rounded-xl bg-emerald-500/25" />
        </div>
      </section>
    </div>
  );
}
