import { Bone, Loading } from "@/components/ui/skeleton";

/** Ask while it loads: the title, the settings beside it from lg, and the question box at the bottom. */
export default function AskLoading() {
  return (
    <Loading what="Ask">
      <div className="flex min-h-[calc(100dvh-180px)] flex-col lg:grid lg:min-h-[calc(100dvh-var(--bar)-60px)] lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12">
        <div className="hidden flex-col gap-4 lg:flex">
          <Bone className="h-[150px] w-full rounded-[28px]" />
          <Bone className="h-[190px] w-full rounded-[28px]" />
        </div>
        <div className="flex flex-1 flex-col">
          <Bone className="h-[38px] w-24 sm:h-[44px] lg:h-[54px]" />
          <Bone className="mt-2 h-[38px] w-64 max-w-full opacity-60 sm:h-[44px] lg:h-[54px] lg:w-[560px]" />
          <Bone className="mt-auto h-[58px] w-full max-w-[760px]" />
        </div>
      </div>
    </Loading>
  );
}
