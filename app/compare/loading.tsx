import Navbar from "@/components/navbar";

export default function CompareLoading() {
  return (
    <div className="min-h-[100dvh] bg-[#080a09] text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-8 animate-pulse">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.07] pb-6">
          <div className="space-y-2.5">
            <div className="w-40 h-4 bg-[#101311] rounded-md border border-[#f4f1ea]/[0.06]" />
            <div className="w-72 h-11 bg-[#101311] rounded-xl border border-[#f4f1ea]/[0.06]" />
            <div className="w-96 max-w-full h-4 bg-[#101311]/70 rounded-lg" />
          </div>
          <div className="w-48 h-16 rounded-2xl bg-[#101311] border border-[#f4f1ea]/[0.08]" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-64 bg-[#101311] rounded-2xl border border-[#f4f1ea]/[0.08]" />
          <div className="h-64 bg-[#101311] rounded-2xl border border-[#f4f1ea]/[0.08]" />
        </div>
      </div>
    </div>
  );
}
