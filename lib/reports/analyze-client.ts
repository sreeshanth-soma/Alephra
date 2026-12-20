// Browser side of upload: shrink photos, send the file to /api/reports/analyze, and read its event stream.
import type { AnalyzeEvent } from "@/app/api/reports/analyze/route";

/** What the analyze route accepts. */
export const UPLOAD_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/**
 * Photos are scaled to at most 1280 px and re-encoded as JPEG (quality 0.6, or lower for big files) so they stay
 * under the upload limit and small in the database. Returns the original file if the browser can't decode it.
 */
export function compressImage(file: File): Promise<File> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const mb = file.size / (1024 * 1024);
      const quality = mb > 3 ? 0.3 : mb > 1 ? 0.4 : 0.6;
      canvas.toBlob(
        (blob) => {
          canvas.width = 0;
          canvas.height = 0;
          resolve(blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file);
        },
        "image/jpeg",
        quality,
      );
    };
    img.src = url;
  });
}

/** Why a file can't be uploaded, or null if it can. */
export function uploadProblem(file: File): string | null {
  if (!UPLOAD_TYPES.includes(file.type)) return "Choose a PDF, JPEG, PNG or WebP file.";
  if (!file.type.startsWith("image/") && file.size > MAX_UPLOAD_BYTES) return "The file must be smaller than 4 MB.";
  return null;
}

/**
 * Sends the file, or names an earlier report whose saved file is to be read, and calls onEvent for each event as it
 * arrives. Resolves when the stream ends; the report is saved once a "done" event has arrived. Returns an error
 * message when the request itself was refused.
 */
export async function analyzeReport(
  source: File | { reportId: string },
  onEvent: (event: AnalyzeEvent) => void | Promise<void>,
): Promise<{ status: number; message: string } | null> {
  const body = new FormData();
  if (source instanceof File) body.append("file", source);
  else body.append("reportId", source.reportId);
  const response = await fetch("/api/reports/analyze", { method: "POST", body });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    return { status: response.status, message: data?.error?.message ?? "Couldn't read this report. Please try again." };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, { stream: true });
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) await onEvent(JSON.parse(line) as AnalyzeEvent);
  }
  return null;
}
