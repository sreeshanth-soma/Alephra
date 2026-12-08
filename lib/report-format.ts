import type { MedicalReport } from "@prisma/client";

/** A MedicalReport row in the shape the client keeps (lib/prescription-storage.ts). */
export function toClientReport(report: MedicalReport) {
  return {
    id: report.id,
    fileName: report.fileName,
    fileUrl: report.fileUrl,
    fileType: report.fileType,
    fileSize: report.fileSize,
    reportText: report.reportText,
    summary: report.summary,
    extractedData: report.extractedData ? JSON.parse(report.extractedData) : null,
    uploadDate: report.uploadDate.toISOString(),
    reportDate: report.reportDate?.toISOString(),
    category: report.category,
    status: report.status,
  };
}

export type ClientReport = ReturnType<typeof toClientReport>;
