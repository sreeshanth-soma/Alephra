import { embed } from "ai";
import { EMBEDDING_DIMENSIONS, embeddingModel, embeddingProviderOptions } from "./models";
import type { ReportExtraction } from "./report-schema";

type Described = Pick<ReportExtraction, "reportType" | "facility" | "reportDate" | "summary" | "notes">;

/** What chat matches a question against to pick the related reports (approach C2 in docs/benchmarks.md). */
export const reportDescriptor = (r: Described) =>
  `${r.reportType}, ${r.facility}, ${r.reportDate}. ${r.summary} ${r.notes.slice(0, 400)}`;

/** Embeds a report's descriptor for MedicalReport.descriptorEmbedding, so chat doesn't embed reports per question. */
export async function embedDescriptor(r: Described) {
  const { embedding } = await embed({
    model: embeddingModel(),
    value: reportDescriptor(r),
    providerOptions: embeddingProviderOptions,
  });
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`);
  }
  return vectorToBytes(embedding);
}

/** float32, little-endian: 4 KB for 1024 dimensions. */
export function vectorToBytes(vector: number[]) {
  const bytes = new Uint8Array(vector.length * 4);
  const view = new DataView(bytes.buffer);
  vector.forEach((x, i) => view.setFloat32(i * 4, x, true));
  return bytes;
}

export function bytesToVector(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: bytes.byteLength / 4 }, (_, i) => view.getFloat32(i * 4, true));
}
