/* eslint-disable react/no-unescaped-entities */

import React, { ChangeEvent, useState } from 'react'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { Textarea } from './ui/textarea'
import { Label } from './ui/label'
import { useToast } from "@/components/ui/use-toast"
import { Loader2 } from 'lucide-react'
import { prescriptionStorage } from '@/lib/prescription-storage'
import { FileUpload } from '@/components/ui/file-upload'
import { useSession } from 'next-auth/react'
import { SignInPromptModal } from '@/components/ui/signin-prompt-modal'
import type { AnalyzeEvent } from '@/app/api/reports/analyze/route'
import type { ReportExtraction } from '@/lib/ai/report-schema'

type Props = {
    onReportConfirmation: (data: string) => void
    onLoadingChange?: (loading: boolean) => void
}
const ReportComponent = ({ onReportConfirmation, onLoadingChange }: Props) => {
    const { toast } = useToast()
    const { data: session } = useSession()

    const [selectedFile, setSelectedFile] = useState<File | null>(null)
    const [isLoading, setIsLoading] = useState(false);
    const [reportData, setReportData] = useState("");
    const [rows, setRows] = useState<ReportExtraction["tests"]>([]);
    const [showSignInPrompt, setShowSignInPrompt] = useState(false);
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [tempReportData, setTempReportData] = useState("");
    
    function handleSelectedFiles(files: File[]): void {
        // Check if user is signed in before allowing upload
        if (!session) {
            setShowSignInPrompt(true);
            return;
        }

        const file = files[0];
        if (file) {
            let isValidImage = false;
            let isValidDoc = false;
            const validImages = ['image/jpeg', 'image/png', 'image/webp'];
            const validDocs = ['application/pdf'];
            if (validImages.includes(file.type)) {
                isValidImage = true;
            }
            if (validDocs.includes(file.type)) {
                isValidDoc = true;
            }
            if (!(isValidImage || isValidDoc)) {
                toast({
                    variant: 'destructive',
                    description: "File type not supported!",
                });
                return;
            }

            if (isValidImage) {
                compressImage(file, setSelectedFile);
            }

            if (isValidDoc) {
                setSelectedFile(file);
            }
        }
    }

    function handleReportSelection(event: ChangeEvent<HTMLInputElement>): void {
        if (!event.target.files) return;
        handleSelectedFiles(Array.from(event.target.files));
    }

    function compressImage(file: File, callback: (compressedFile: File) => void) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            let objectUrl: string | null = null;
            img.onload = () => {
                try {
                    const maxDimension = 1280; // Reduced from 2000 to save space
                    const { width: origW, height: origH } = img;
                    let targetW = origW;
                    let targetH = origH;
                    if (origW > maxDimension || origH > maxDimension) {
                        const scale = Math.min(maxDimension / origW, maxDimension / origH);
                        targetW = Math.round(origW * scale);
                        targetH = Math.round(origH * scale);
                    }

                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.width = targetW;
                    canvas.height = targetH;
                    ctx!.drawImage(img, 0, 0, targetW, targetH);

                    // Aggressive compression for database storage optimization
                    const sizeMB = file.size / (1024 * 1024);
                    // > 3MB: 0.3 quality | > 1MB: 0.4 quality | Default: 0.6
                    const quality = sizeMB > 3 ? 0.3 : sizeMB > 1 ? 0.4 : 0.6;

                    canvas.toBlob((blob) => {
                        try {
                            if (!blob) {
                                // Fallback: if toBlob failed, use original file
                                callback(file);
                                return;
                            }
                            const compressedFile = new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
                            callback(compressedFile);
                        } finally {
                            // Cleanup canvas resources
                            canvas.width = 0;
                            canvas.height = 0;
                        }
                    }, 'image/jpeg', quality);
                } finally {
                    // Cleanup image and revoke object URL if used
                    img.onload = null as any;
                    if (objectUrl) URL.revokeObjectURL(objectUrl);
                }
            };
            // Prefer object URL to reduce base64 memory footprint when possible
            if (file && 'createObjectURL' in URL) {
                objectUrl = URL.createObjectURL(file);
                img.src = objectUrl;
            } else {
                img.src = e.target!.result as string;
            }
        };
        reader.readAsArrayBuffer(file);
    }

    // One request: the server reads the report, saves it, and streams test rows as they're read
    // (see app/api/reports/analyze/route.ts). Indexing for search is added back in the retrieval step.
    async function handleEvent(event: AnalyzeEvent): Promise<void> {
        if (event.type === 'tests') {
            setRows((prev) => [...prev, ...event.rows]);
        } else if (event.type === 'done') {
            setReportData(event.report.reportText);
            // The report is saved; the server keeps the stream open briefly to store its search vector.
            setIsLoading(false);
            onLoadingChange?.(false);
            await prescriptionStorage.addSavedReport(event.report);
        } else if (event.type === 'rejected') {
            toast({ variant: 'destructive', title: 'Not a medical report', description: event.reason, duration: 6000 });
        } else {
            toast({ variant: 'destructive', description: event.message });
        }
    }

    async function extractDetails(): Promise<void> {
        if (!selectedFile) {
            toast({
                variant: 'destructive',
                description: "Upload a valid report!",
            });
            return;
        }

        setIsLoading(true);
        setRows([]);
        setReportData("");
        // Notify parent about loading state (for preventClose on modal)
        onLoadingChange?.(true);

        try {
            const body = new FormData();
            body.append('file', selectedFile);
            const response = await fetch('/api/reports/analyze', { method: 'POST', body });

            if (!response.ok || !response.body) {
                if (response.status === 401) {
                    setShowSignInPrompt(true);
                    return;
                }
                const errorData = await response.json().catch(() => null);
                toast({
                    variant: 'destructive',
                    description: errorData?.error?.message ?? "Couldn't analyze this report. Please try again.",
                    duration: 6000,
                });
                return;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffered = '';
            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                buffered += decoder.decode(value, { stream: true });
                const lines = buffered.split('\n');
                buffered = lines.pop() ?? '';
                for (const line of lines) {
                    if (line.trim()) await handleEvent(JSON.parse(line) as AnalyzeEvent);
                }
            }
        } catch (error) {
            console.error("Error extracting details:", error);
            toast({
                variant: 'destructive',
                description: "Network error. Please check your connection and try again.",
            });
        } finally {
            setIsLoading(false);
            // Notify parent that loading is complete
            onLoadingChange?.(false);
        }
    }

    return (
        <div className="bg-white dark:bg-gray-950 rounded-lg p-3 md:p-6 h-full">
            <div className="space-y-3 md:space-y-6 h-full flex flex-col">
                <div className="text-center border-b border-gray-200 dark:border-gray-800 pb-2 md:pb-4">
                    <h3 className="text-lg md:text-2xl font-semibold text-gray-900 dark:text-white mb-1 md:mb-2">Upload <span className="text-emerald-600">Medical Report</span></h3>
                    <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400">Upload your medical report for AI-powered analysis</p>
                </div>

                {/* 2-Column Layout */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-6 flex-1 min-h-0">
                    {/* LEFT COLUMN - Upload & Template */}
                    <div className="space-y-2 md:space-y-4 flex flex-col">
                        <div className="relative flex-1">
                            <FileUpload onChange={handleSelectedFiles} />
                        </div>
                        
                        <Button 
                            onClick={() => {
                                if (!session) {
                                    setShowSignInPrompt(true);
                                    return;
                                }
                                extractDetails();
                            }}
                            disabled={!selectedFile || isLoading}
                            className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-800 dark:disabled:text-gray-600 transition-all font-medium text-sm text-white shadow-sm hover:shadow py-2 md:py-3"
                        >
                            {isLoading ? (
                                <div className="flex items-center justify-center space-x-2">
                                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                                    <span>Analyzing report...</span>
                                </div>
                            ) : (
                                "Analyze report"
                            )}
                        </Button>
                    </div>

                    {/* RIGHT COLUMN - Summary & Confirm */}
                    <div className="space-y-2 md:space-y-3 flex flex-col min-h-0 md:flex-1">
                        <div className="flex flex-col space-y-2 md:flex-1 md:min-h-0 md:min-h-[300px]">
                            <Label className="text-sm font-medium text-gray-900 dark:text-white">Report summary <span className="text-gray-500 dark:text-gray-400">(click to edit)</span></Label>
                            <div
                                onClick={() => {
                                    if (isLoading) return;
                                    setTempReportData(reportData);
                                    setShowSummaryModal(true);
                                }}
                                className="min-h-[100px] md:flex-1 md:min-h-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm p-3 md:p-4 cursor-pointer hover:border-emerald-500 dark:hover:border-emerald-600 transition-all overflow-y-auto"
                                >
                                {reportData ? (
                                    <p className="text-gray-900 dark:text-white whitespace-pre-wrap leading-relaxed">{reportData}</p>
                                ) : isLoading ? (
                                    <div className="space-y-2">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {rows.length ? `Reading report: ${rows.length} results so far` : 'Reading report...'}
                                        </p>
                                        {rows.length > 0 && (
                                            <table className="w-full text-xs">
                                                <tbody>
                                                    {rows.map((row, i) => {
                                                        const outOfRange = row.flag === 'low' || row.flag === 'high' || row.flag === 'abnormal';
                                                        return (
                                                            <tr key={i} className="border-t border-gray-200 dark:border-gray-800">
                                                                <td className="py-1 pr-2 text-gray-900 dark:text-white">{row.name}</td>
                                                                <td className="py-1 pr-2 text-right tabular-nums text-gray-900 dark:text-white">
                                                                    {row.value} <span className="text-gray-500 dark:text-gray-400">{row.unit}</span>
                                                                </td>
                                                                <td className={`py-1 text-right capitalize ${outOfRange ? 'font-medium text-red-600 dark:text-red-400' : 'text-gray-400 dark:text-gray-500'}`}>
                                                                    {row.flag === 'unknown' ? '' : row.flag}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-gray-500 dark:text-gray-400">Summary will appear here (click to edit)</p>
                                )}
                            </div>
                        </div>

                        <Button
                            variant="outline"
                            onClick={() => {
                                onReportConfirmation(reportData);
                                setReportData("");
                            }}
                            disabled={!reportData.trim()}
                            className="w-full mt-2 md:mt-4 rounded-lg border border-emerald-600 dark:border-emerald-600 bg-white dark:bg-gray-950 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-gray-900 dark:disabled:text-gray-600 dark:disabled:border-gray-800 transition-all font-medium text-sm py-2 md:py-3"
                        >
                            Confirm & continue
                        </Button>
                    </div>
                </div>

                {/* Summary Edit Modal */}
                {showSummaryModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <div className="bg-white dark:bg-black border-2 border-black dark:border-white rounded-xl shadow-[12px_12px_0px_0px_rgba(0,0,0,0.3)] dark:shadow-[12px_12px_0px_0px_rgba(255,255,255,0.3)] w-full max-w-3xl max-h-[80vh] flex flex-col">
                            {/* Modal Header */}
                            <div className="border-b-2 border-neutral-200 dark:border-neutral-800 p-4 sm:p-6">
                                <h3 className="text-xl sm:text-2xl font-bold font-mono text-black dark:text-white">EDIT REPORT SUMMARY</h3>
                                <p className="text-xs sm:text-sm font-mono text-neutral-500 dark:text-neutral-400 mt-1">MODIFY THE SUMMARY OR ADD ADDITIONAL INFORMATION</p>
                            </div>
                            
                            {/* Modal Content */}
                            <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
                                <Textarea
                                    value={tempReportData}
                                    onChange={(e) => setTempReportData(e.target.value)}
                                    placeholder="ENTER REPORT SUMMARY HERE..."
                                    className="min-h-[300px] resize-none rounded-lg border-2 border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-black font-mono text-sm focus-visible:ring-2 focus-visible:ring-black focus-visible:border-black dark:focus-visible:ring-white dark:focus-visible:border-white transition-all"
                                    autoFocus
                                />
                            </div>
                            
                            {/* Modal Footer */}
                            <div className="border-t-2 border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 flex gap-3">
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setShowSummaryModal(false);
                                        setTempReportData("");
                                    }}
                                    className="flex-1 rounded-lg border-2 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-black text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 font-bold font-mono py-3"
                                >
                                    CANCEL
                                </Button>
                                <Button
                                    onClick={() => {
                                        setReportData(tempReportData);
                                        setShowSummaryModal(false);
                                    }}
                                    className="flex-1 rounded-lg bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 border-2 border-black dark:border-white font-bold font-mono py-3"
                                >
                                    CONFIRM CHANGES
                                </Button>
                            </div>
                        </div>
                    </div>
                )}


            </div>

            {/* Sign-in Prompt Modal */}
            <SignInPromptModal 
                isOpen={showSignInPrompt} 
                onClose={() => setShowSignInPrompt(false)} 
            />
        </div>
    )
}

export default ReportComponent