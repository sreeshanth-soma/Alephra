import { HeaderBone, Loading, TileBone } from "@/components/ui/skeleton";

/** Reports while they load: the title and one full-width list. */
export default function ReportsLoading() {
  return (
    <Loading what="Reports">
      <HeaderBone subtitle />
      <TileBone rows={6} />
    </Loading>
  );
}
