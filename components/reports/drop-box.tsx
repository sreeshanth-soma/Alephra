"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Upload } from "lucide-react";
import { UPLOAD_TYPES } from "@/lib/reports/analyze-client";
import { formatBytes } from "@/lib/reports/format";
import { setPendingUpload } from "@/lib/reports/pending-upload";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The dashed box to choose or drop a report file. Shows the chosen file once there is one. */
export function DropBox({
  onFile,
  chosen,
  disabled = false,
  className,
}: {
  onFile: (file: File | undefined) => void;
  chosen?: File | null;
  disabled?: boolean;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) onFile(e.dataTransfer.files[0]);
      }}
      className={cn(
        "flex flex-col items-start gap-4 rounded-[26px] border-[1.5px] border-dashed border-line-strong bg-card/60 p-[22px] sm:flex-row sm:items-center sm:gap-[18px] sm:rounded-[28px] sm:px-[30px] sm:py-[26px]",
        dragging && "border-foreground/40 bg-card",
        className,
      )}
    >
      <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-card bg-[image:var(--tile)] text-muted-foreground shadow-tile">
        {chosen ? <FileText className="h-5 w-5" aria-hidden /> : <Upload className="h-5 w-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        {chosen ? (
          <>
            <p className="break-words text-[17px] font-medium tracking-[-0.015em]">{chosen.name}</p>
            <p className="text-sm text-muted-foreground">
              {chosen.type === "application/pdf" ? "PDF" : "Photo"}, {formatBytes(chosen.size)}
            </p>
          </>
        ) : (
          <>
            <p className="text-[17px] font-medium tracking-[-0.015em] sm:text-[19px]">Choose a report, or drop it here</p>
            <p className="text-sm text-muted-foreground">PDF, or a photo in JPEG, PNG or WebP. PDFs up to 4 MB.</p>
          </>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={UPLOAD_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <Button type="button" variant={chosen ? "outline" : "default"} disabled={disabled} onClick={() => input.current?.click()} className="max-sm:w-full">
        {chosen ? "Choose another" : "Choose file"}
      </Button>
    </div>
  );
}

/** The drop box on pages other than upload: the file is handed to the upload page, which reads it. */
export function UploadDropBox({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <DropBox
      className={className}
      onFile={(file) => {
        if (!file) return;
        setPendingUpload(file);
        router.push("/reports/upload");
      }}
    />
  );
}
