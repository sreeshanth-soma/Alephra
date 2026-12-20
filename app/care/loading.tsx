import { HeaderBone, Loading, TileBone } from "@/components/ui/skeleton";

/** Care while it loads: medicines, reminders and appointments. */
export default function CareLoading() {
  return (
    <Loading what="Care" className="max-w-[920px]">
      <HeaderBone />
      <div className="space-y-3 sm:space-y-5">
        <TileBone rows={4} />
        <TileBone rows={2} />
        <TileBone rows={2} />
      </div>
    </Loading>
  );
}
