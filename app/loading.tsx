import Navbar from "@/components/navbar";

export default function RootLoading() {
  return (
    <div className="min-h-[100dvh] bg-[#080a09] text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-8 animate-pulse">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.07] pb-6">
          <div className="space-y-3">
            <div className="w-44 h-4 bg-[#101311] rounded-md border border-[#f4f1ea]/[0.06]" />
            <div className="w-80 max-w-full h-11 bg-[#101311] rounded-xl border border-[#f4f1ea]/[0.06]" />
            <div className="w-96 max-w-full h-4 bg-[#101311]/70 rounded-lg" />
          </div>
          <div className="flex gap-2">
            <div className="w-36 h-10 rounded-xl bg-[#101311] border border-[#f4f1ea]/[0.06]" />
            <div className="w-36 h-10 rounded-xl bg-[#101311] border border-[#f4f1ea]/[0.06]" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 space-y-5">
            <div className="flex justify-between items-center gap-4">
              <div className="w-40 h-5 bg-[#161b18] rounded-lg" />
              <div className="w-52 h-9 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.06]" />
            </div>
            <div className="h-10 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.06]" />
            <div className="h-36 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.06]" />
            <div className="h-12 bg-emerald-500/20 rounded-xl" />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="h-60 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]" />
            <div className="h-44 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311]" />
          </div>
        </div>
      </div>
    </div>
  );
}
