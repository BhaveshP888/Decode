import Navbar from "@/components/navbar";

export default function HistoryLoading() {
  return (
    <div className="min-h-[100dvh] bg-[#080a09] text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-7 animate-pulse">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.07] pb-6">
          <div className="space-y-2.5">
            <div className="w-48 h-4 bg-[#101311] rounded-md border border-[#f4f1ea]/[0.06]" />
            <div className="w-64 h-11 bg-[#101311] rounded-xl border border-[#f4f1ea]/[0.06]" />
            <div className="w-96 max-w-full h-4 bg-[#101311]/70 rounded-lg" />
          </div>
          <div className="flex gap-2">
            <div className="w-36 h-10 rounded-xl bg-[#101311] border border-[#f4f1ea]/[0.06]" />
            <div className="w-36 h-10 rounded-xl bg-[#101311] border border-[#f4f1ea]/[0.06]" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]"
            />
          ))}
        </div>

        <div className="h-14 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 h-96 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]" />
          <div className="lg:col-span-7 h-96 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]" />
        </div>
      </div>
    </div>
  );
}
