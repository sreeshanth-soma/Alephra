import { cn } from "@/lib/utils";
import { publicColumn } from "./column";

/** One narrow tile in the middle of the page, for pages with one thing to do or say: sign in, a password, a link that doesn't open. */
export function PublicCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={cn(publicColumn, "flex justify-center pb-16 pt-6 sm:pt-16")}>
      <div className="tile h-fit w-full max-w-[480px] px-6 pb-7 pt-7 sm:px-10 sm:pb-10 sm:pt-9">
        <h1 className="text-[34px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px]">{title}</h1>
        {children}
      </div>
    </div>
  );
}
