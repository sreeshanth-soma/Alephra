/* eslint-disable react/no-unescaped-entities */

"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/use-toast"
import ReportComponent from "@/components/ReportComponent";
import ChatComponent from "@/components/chat/chatcomponent";
import { PrescriptionRecord, prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";
import { Upload, BarChart3, FileStack, Shield, Plus, Trash2 } from "lucide-react";
import { MultiStepLoader as Loader } from "@/components/ui/multi-step-loader";
import { CollaborativeSharing } from "@/components/ui/collaborative-sharing";
import BasicModal from "@/components/ui/modal";
import { 
  extractMetricsFromReport, 
  calculateHealthScore, 
  generateInsights, 
  compareReports,
  HealthScore,
  ReportInsight,
  ReportComparison,
  HealthMetric
} from "@/lib/health-analytics";

const formatRelativeTime = (input: Date) => {
  const diff = Date.now() - input.getTime();
  if (diff < 60 * 1000) return "just now";
  if (diff < 60 * 60 * 1000) {
    const mins = Math.floor(diff / (60 * 1000));
    return `${mins}m ago`;
  }
  if (diff < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(diff / (60 * 60 * 1000));
    return `${hours}h ago`;
  }
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  return `${days}d ago`;
};

type ShareStatsMap = Record<
  string,
  {
    count: number;
    lastShared: Date;
  }
>;

const AnalysisPage = () => {
  const { toast } = useToast()
  const searchParams = useSearchParams();
  const [reportData, setreportData] = useState("");
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [showSharing, setShowSharing] = useState(false);
  const [reportToShare, setReportToShare] = useState<PrescriptionRecord | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [shareStats, setShareStats] = useState<ShareStatsMap>({});
  const [sidebarOpen, setSidebarOpen] = useState(false); // Start closed on mobile
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [shareStatsLoaded, setShareStatsLoaded] = useState(false);
  const [highlightReports, setHighlightReports] = useState(false);

  // Set sidebar open on desktop by default
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) { // lg breakpoint
        setSidebarOpen(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load prescriptions on component mount (using cache)
  useEffect(() => {
    const loadPrescriptions = async () => {
      console.log('🔄 Loading all prescriptions (Full Data)...');
      try {
        // Fetch FULL data immediately. 
        // Since we optimized image size, this is fast enough (~8MB) and prevents loading spinners on click.
        const all = await prescriptionStorage.getAllPrescriptions(true);
        console.log('📦 Got full prescriptions:', all.length);
        const sorted = all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
        setPrescriptions(sorted);
      } catch (err) {
        console.error("Failed to load prescriptions:", err);
        toast({ description: "Failed to load reports. Please refresh.", variant: "destructive" });
      }
    };
    loadPrescriptions();
  }, []);

  // Handle URL params for shared report
  useEffect(() => {
    const reportId = searchParams.get('reportId');
    if (reportId && prescriptions.length > 0) {
      const report = prescriptions.find(p => p.id === reportId);
      if (report) {
        setreportData(report.reportData);
        setSelectedPrescriptionId(report.id);
      }
    }
  }, [searchParams, prescriptions]);

  const refreshShareStats = useCallback(async () => {
    if (shareStatsLoaded) return; // Prevent redundant calls
    
    try {
      const response = await fetch('/api/share-links');
      if (response.ok) {
        const data = await response.json();
        const links = data.shareLinks || []; // Extract shareLinks array from response
        const stats: ShareStatsMap = {};
        links.forEach((link: { reportId: string; createdAt: string }) => {
          if (!stats[link.reportId]) {
            stats[link.reportId] = { count: 0, lastShared: new Date(link.createdAt) };
          }
          stats[link.reportId].count++;
          const linkDate = new Date(link.createdAt);
          if (linkDate > stats[link.reportId].lastShared) {
            stats[link.reportId].lastShared = linkDate;
          }
        });
        setShareStats(stats);
        setShareStatsLoaded(true);
      }
    } catch (error) {
      console.error('Failed to load share stats:', error);
    }
  }, [shareStatsLoaded]);

  // Load share stats only once on mount
  useEffect(() => {
    if (!shareStatsLoaded) {
      refreshShareStats();
    }
  }, [refreshShareStats, shareStatsLoaded]); // Added dependencies

  const onReportConfirmation = async (data: string) => {
    setreportData(data);
    // Fetch with cache - will only hit DB if cache expired
    const all = await prescriptionStorage.getAllPrescriptions();
    const sorted = all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
    setPrescriptions(sorted);
    if (sorted.length > 0) {
      setSelectedPrescriptionId(sorted[0].id);
    }
    // Refresh share stats after new report
    setShareStatsLoaded(false);
  };

  const handleLoadingChange = (isLoading: boolean) => {
    setLoading(isLoading);
  };

  const handlePrescriptionSelect = async (prescription: PrescriptionRecord) => {
    if (selectedPrescriptionId === prescription.id) {
      setreportData("");
      setSelectedPrescriptionId("");
    } else {
      setSelectedPrescriptionId(prescription.id);
      
      // If reportData is missing (metadata only), fetch full content
      if (!prescription.reportData || (prescription as any).isMetadata) {
         setLoading(true);
         try {
             const fullReport = await prescriptionStorage.getPrescriptionById(prescription.id);
             if (fullReport) {
                 setreportData(fullReport.reportData);
                 toast({ description: `Loaded: ${prescription.fileName}` });
             } else {
                 toast({ description: "Failed to load report content", variant: "destructive" });
             }
         } catch (e) {
             console.error(e);
             toast({ description: "Error loading report", variant: "destructive" });
         } finally {
             setLoading(false);
         }
      } else {
          setreportData(prescription.reportData);
          toast({ description: `Loaded: ${prescription.fileName}` });
      }
    }
  };

  const handleDelete = async (id: string) => {
    await prescriptionStorage.deletePrescription(id);
    if (selectedPrescriptionId === id) {
      setreportData("");
      setSelectedPrescriptionId("");
    }
    const all = await prescriptionStorage.getAllPrescriptions();
    setPrescriptions(all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime()));
    toast({ description: "Report deleted" });
  };

  const handleClearAll = async () => {
    for (const p of prescriptions) {
      await prescriptionStorage.deletePrescription(p.id);
    }
    setPrescriptions([]);
    setreportData("");
    setSelectedPrescriptionId("");
    setShowClearModal(false);
    toast({ description: "All reports cleared" });
  };

  return (
    <div className="fixed inset-0 top-4 md:top-16 bg-white dark:bg-gray-950 flex overflow-hidden">
      {/* Loading overlay - no close button to prevent interruption */}
      <Loader 
        loadingStates={[
          { text: "Uploading report" },
          { text: "Processing document" },
          { text: "Extracting values" },
          { text: "Analyzing findings" },
          { text: "Finalizing results" },
        ]} 
        loading={loading} 
        duration={2000}
      />

      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR - Clean Nivaran Style */}
      <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 w-64 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 flex flex-col transition-transform duration-300 fixed lg:relative z-40 lg:z-0 inset-y-0 pt-14 lg:pt-0`}>
        {/* Sidebar Header */}
        <div className="p-4 pl-16 lg:pl-4 border-b border-black dark:border-white flex-shrink-0">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Alephra</h2>
          <p className="text-[11px] text-gray-500 dark:text-gray-500 mt-0.5 font-medium tracking-wide">Medical Reports</p>
        </div>

        {/* Upload Button */}
        <div className="p-4 border-b border-black dark:border-white flex-shrink-0">
          <button
            onClick={() => setShowUploadModal(true)}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-3 bg-emerald-600 dark:bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 dark:hover:bg-emerald-700 transition-all text-[13px] font-semibold tracking-wide"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            New Report
          </button>
        </div>

        {/* Reports List - Scrollable */}
        <div id="report-history" className="flex-1 overflow-y-auto min-h-0">
          <div className="px-4 py-3 border-b border-black dark:border-white">
            <p className="text-[13px] font-bold text-black-400 dark:text-white uppercase tracking-[0.1em] letter-spacing-wider">
              Report History
            </p>
            {highlightReports && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium tracking-wide">
                Select a report to continue
              </p>
            )}
          </div>
          
          {prescriptions.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <div className="inline-flex p-3 rounded-full bg-gray-50 dark:bg-gray-900 mb-4">
                <FileStack className="h-6 w-6 text-gray-300 dark:text-gray-700" />
              </div>
              <p className="text-[13px] text-gray-400 dark:text-gray-600 font-medium">No reports yet</p>
              <p className="text-[11px] text-gray-300 dark:text-gray-700 mt-1">Upload your first report to get started</p>
            </div>
          ) : (
            <div className={`px-3 py-2 relative transition-all duration-500 ${
              highlightReports 
                ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-100/30 to-emerald-50/50 dark:from-emerald-950/30 dark:via-emerald-900/20 dark:to-emerald-950/30 rounded-xl border-l-4 border-emerald-500 dark:border-emerald-400 shadow-lg' 
                : ''
            }`}>
              {highlightReports && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 dark:via-white/10 to-transparent animate-shimmer rounded-xl pointer-events-none" 
                     style={{
                       backgroundSize: '200% 100%',
                       animation: 'shimmer 1.5s ease-in-out infinite'
                     }}
                />
              )}
              {prescriptions.map((prescription) => (
                <div
                  key={prescription.id}
                  className="group relative mb-1"
                >
                  <button
                    onClick={() => handlePrescriptionSelect(prescription)}
                    className={`w-full text-left px-3 py-3 rounded-lg transition-all duration-200 border-2 ${
                      selectedPrescriptionId === prescription.id
                        ? 'bg-emerald-100 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700'
                        : 'bg-transparent border-transparent hover:bg-green-200 dark:hover:bg-green-900/50 hover:border-black dark:hover:border-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex-shrink-0 mt-0.5 ${
                        selectedPrescriptionId === prescription.id
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-black dark:text-white'
                      }`}>
                        <FileStack className="h-4 w-4 stroke-[2]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] truncate leading-tight text-gray-900 dark:text-white font-semibold">
                          {prescription.fileName}
                        </p>
                        <p className={`text-[11px] mt-1.5 font-medium ${
                          selectedPrescriptionId === prescription.id
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-gray-500 dark:text-gray-500'
                        }`}>
                          {formatRelativeTime(prescription.uploadedAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                  
                  {/* Delete button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(prescription.id);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-md opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons Section - Compact Mobile Design */}
        <div className="p-2 sm:p-4 space-y-1.5 sm:space-y-2 border-t border-black dark:border-white flex-shrink-0 pb-20 lg:pb-0">
          {/* Share Report Button */}
          <button
            onClick={() => {
              if (selectedPrescriptionId) {
                const report = prescriptions.find(p => p.id === selectedPrescriptionId);
                if (report) {
                  setReportToShare(report);
                  setShowSharing(true);
                }
              } else {
                toast({
                  title: "No report selected",
                  description: "Please select a report to share",
                  variant: "destructive"
                });
              }
            }}
            className="w-full group relative overflow-hidden"
          >
            <div className="relative px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl border-2 border-emerald-200 dark:border-emerald-800 bg-white dark:bg-gray-950 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all duration-300 shadow-sm hover:shadow-md">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/50 to-transparent dark:from-emerald-950/30 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative flex items-center gap-2 sm:gap-2.5">
                <div className="p-1.5 sm:p-2 rounded-md sm:rounded-lg bg-emerald-100 dark:bg-emerald-900/30 group-hover:scale-110 transition-transform duration-300">
                  <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-600 dark:text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white tracking-tight truncate">Share Report</p>
                  <p className="text-[9px] sm:text-[10px] text-emerald-600 dark:text-emerald-500 mt-0 sm:mt-0.5 font-semibold tracking-wide truncate">
                    {selectedPrescriptionId && shareStats[selectedPrescriptionId]?.count 
                      ? `${shareStats[selectedPrescriptionId].count} ${shareStats[selectedPrescriptionId].count !== 1 ? 'LINKS' : 'LINK'}`
                      : 'CREATE LINK'
                    }
                  </p>
                </div>
                <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-gray-400 dark:text-gray-600 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </button>

          {/* Analytics Button */}
          <button
            onClick={() => window.location.href = '/history'}
            className="w-full group relative overflow-hidden"
          >
            <div className="relative px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl border-2 border-black dark:border-white bg-white dark:bg-gray-950 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all duration-300 shadow-sm hover:shadow-md">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/30 to-transparent dark:from-emerald-950/20 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative flex items-center gap-2 sm:gap-2.5">
                <div className="p-1.5 sm:p-2 rounded-md sm:rounded-lg bg-gray-100 dark:bg-gray-900 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30 group-hover:scale-110 transition-all duration-300">
                  <BarChart3 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-gray-600 dark:text-gray-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors" strokeWidth={2} />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white tracking-tight truncate">Analytics</p>
                  <p className="text-[9px] sm:text-[10px] text-gray-500 dark:text-gray-500 mt-0 sm:mt-0.5 font-semibold tracking-wide uppercase truncate">Insights & Trends</p>
                </div>
                <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-gray-400 dark:text-gray-600 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </button>

          {/* Timeline Button */}
          <button
            onClick={() => window.location.href = '/dashboard/timeline'}
            className="w-full group relative overflow-hidden"
          >
            <div className="relative px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl border-2 border-black dark:border-white bg-white dark:bg-gray-950 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all duration-300 shadow-sm hover:shadow-md">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/30 to-transparent dark:from-emerald-950/20 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative flex items-center gap-2 sm:gap-2.5">
                <div className="p-1.5 sm:p-2 rounded-md sm:rounded-lg bg-gray-100 dark:bg-gray-900 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30 group-hover:scale-110 transition-all duration-300">
                  <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-gray-600 dark:text-gray-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white tracking-tight truncate">Timeline</p>
                  <p className="text-[9px] sm:text-[10px] text-gray-500 dark:text-gray-500 mt-0 sm:mt-0.5 font-semibold tracking-wide uppercase truncate">Report History</p>
                </div>
                <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-gray-400 dark:text-gray-600 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </button>
        </div>

        {/* Sidebar Footer */}
        {prescriptions.length > 0 && (
          <div className="p-4 border-t-2 border-black dark:border-white flex-shrink-0 pb-20 lg:pb-4">
            <button
              onClick={() => setShowClearModal(true)}
              className="w-full text-[13px] font-semibold text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors py-2.5 tracking-wide rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              Clear all reports
            </button>
          </div>
        )}
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col bg-white dark:bg-gray-950 relative overflow-hidden h-full">
        {/* Toggle sidebar button for mobile and tablet */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden fixed top-[688px] md:top-[72px] left-3 md:left-4 z-50 p-2 md:p-2.5 bg-gradient-to-br from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 rounded-lg shadow-lg border border-emerald-400/20 transition-all duration-200 hover:scale-105 active:scale-95"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <svg className="h-5 w-5 md:h-6 md:w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Chat Content - Always Show Chat */}
        <div className="flex-1 flex flex-col h-full w-full p-2 pt-16 pb-24 md:p-4 md:pt-4 md:pb-4 overflow-hidden">
          <ChatComponent 
            reportData={reportData} 
            selectedReportId={selectedPrescriptionId}
            allPrescriptions={prescriptions}
            onChangeReport={() => {
              // On mobile, open the sidebar
              if (window.innerWidth < 1024) {
                setSidebarOpen(true);
              }
              // Trigger highlight animation
              setHighlightReports(true);
              // Scroll to report history
              setTimeout(() => {
                document.getElementById('report-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 100);
              // Remove highlight after animation
              setTimeout(() => {
                setHighlightReports(false);
              }, 2500);
            }}
          />
        </div>
      </main>

      {/* Share Modal */}
      {showSharing && reportToShare !== null && (
        <CollaborativeSharing
          prescription={reportToShare}
          onClose={() => {
            setShowSharing(false);
            setReportToShare(null);
          }}
          onShareActivity={refreshShareStats}
        />
      )}

      {/* Upload Modal */}
      <BasicModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Upload Medical Report"
        size="upload"
        preventClose={loading}
      >
        <ReportComponent 
          onReportConfirmation={(data) => {
            onReportConfirmation(data);
            setShowUploadModal(false);
          }}
          onLoadingChange={handleLoadingChange}
        />
      </BasicModal>

      {/* Clear All Modal */}
      <BasicModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="Clear All Reports"
      >
        <div className="space-y-4">
          <p className="text-gray-600 dark:text-gray-400">
            Are you sure you want to delete all {prescriptions.length} report{prescriptions.length !== 1 ? 's' : ''}? 
            This action cannot be undone.
          </p>
          <div className="flex justify-end space-x-3">
            <Button variant="outline" onClick={() => setShowClearModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleClearAll} className="bg-red-600 hover:bg-red-700 text-white">
              Delete All
            </Button>
          </div>
        </div>
      </BasicModal>
    </div>
  );
};

export default function AnalysisPageWrapper() {
  return (
    <Suspense fallback={
      <div className="h-screen bg-white dark:bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-gray-300 dark:border-gray-700 border-t-gray-900 dark:border-t-white rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    }>
      <AnalysisPage />
    </Suspense>
  );
}
