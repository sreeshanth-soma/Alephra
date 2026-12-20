import { Bone, Loading } from "@/components/ui/skeleton";

/** Ask while it loads: the question box at the bottom of an empty conversation. */
export default function AskLoading() {
  return (
    <Loading what="Ask">
      <div className="mx-auto flex min-h-[60dvh] max-w-[700px] flex-col justify-end gap-4">
        <Bone className="h-5 w-48" />
        <Bone className="h-4 w-80 max-w-full" />
        <Bone className="mt-4 h-14 w-full rounded-[22px]" />
      </div>
    </Loading>
  );
}
