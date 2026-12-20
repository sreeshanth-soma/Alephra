import { Bone, Loading, TileBone } from "@/components/ui/skeleton";

/** Home while it loads: the body on the left from lg, the title, chips and results beside it. */
export default function HomeLoading() {
  return (
    <Loading what="Home">
      <div className="home-grid">
        <div className="[grid-area:intro]">
          <Bone className="mb-3 h-3.5 w-36" />
          <Bone className="h-[34px] w-64 sm:h-[44px] sm:w-80 lg:h-[54px] lg:w-[420px]" />
          <Bone className="mt-2 h-[34px] w-48 opacity-60 sm:h-[44px] sm:w-64 lg:h-[54px] lg:w-80" />
        </div>
        <div className="mt-8 [grid-area:head] sm:mt-10">
          <Bone className="h-6 w-40" />
        </div>
        <div className="mt-3 [grid-area:body] lg:mt-0">
          <div className="tile h-[420px] animate-pulse motion-reduce:animate-none lg:h-[640px]" />
        </div>
        <div className="mt-4 flex gap-2 [grid-area:chips]">
          <Bone className="h-10 w-36" />
          <Bone className="h-10 w-28" />
          <Bone className="h-10 w-32 max-sm:hidden" />
        </div>
        <div className="mt-4 space-y-3 [grid-area:list] sm:space-y-5">
          <TileBone rows={4} />
          <TileBone rows={3} />
        </div>
      </div>
    </Loading>
  );
}
