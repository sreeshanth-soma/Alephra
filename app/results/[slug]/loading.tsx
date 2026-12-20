import { Bone, HeaderBone, Loading, TileBone } from "@/components/ui/skeleton";

/** One test while it loads: its chart, then every result. */
export default function ResultLoading() {
  return (
    <Loading what="the test">
      <HeaderBone back subtitle />
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12">
        <div className="tile p-5 sm:px-[26px] sm:py-6 lg:col-span-12">
          <Bone className="h-4 w-32" />
          <div className="mt-5 h-[220px] animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none sm:h-[280px]" />
        </div>
        <TileBone rows={4} className="lg:col-span-12" />
      </div>
    </Loading>
  );
}
