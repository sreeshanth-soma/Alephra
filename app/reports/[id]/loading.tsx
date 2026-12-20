import { Bone, HeaderBone, Loading, TileBone } from "@/components/ui/skeleton";

/** One report while it loads: the summary, then its results. */
export default function ReportLoading() {
  return (
    <Loading what="the report">
      <HeaderBone back subtitle />
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12">
        <div className="tile p-5 sm:px-[26px] sm:py-6 lg:col-span-7">
          <Bone className="h-4 w-28" />
          <Bone className="mt-4 h-4 w-full" />
          <Bone className="mt-2.5 h-4 w-5/6" />
          <Bone className="mt-2.5 h-4 w-2/3" />
        </div>
        <TileBone rows={2} className="lg:col-span-5" />
        <TileBone rows={6} className="lg:col-span-12" />
      </div>
    </Loading>
  );
}
