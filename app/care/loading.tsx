import { HeaderBone, Loading, TileBone } from "@/components/ui/skeleton";

/** Care while it loads: medicines on the left, reminders and appointments on the right, as the page lays them out. */
export default function CareLoading() {
  return (
    <Loading what="Care">
      <HeaderBone />
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12 lg:items-start">
        <div className="grid gap-3 sm:gap-5 lg:col-span-7">
          <TileBone rows={4} />
          <TileBone rows={2} />
        </div>
        <div className="grid gap-3 sm:gap-5 lg:col-span-5">
          <TileBone rows={3} />
          <TileBone rows={2} />
        </div>
      </div>
    </Loading>
  );
}
