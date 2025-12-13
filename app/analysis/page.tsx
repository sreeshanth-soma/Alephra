/* eslint-disable react/no-unescaped-entities */

"use client";

import { useState, useEffect, useMemo, useCallback, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/use-toast"
import ReportComponent from "@/components/ReportComponent";
import ChatComponent from "@/components/chat/chatcomponent";
import EnhancedHistoryList from "@/components/EnhancedHistory";
import { PrescriptionRecord, prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, BarChart3, Share2, FileStack, Calendar, Shield, X } from "lucide-react";
import Link from "next/link";
import { HoverButton } from "@/components/ui/hover-button";
import { Squares } from "@/components/ui/squares-background";
import { MultiStepLoader as Loader } from "@/components/ui/multi-step-loader";
import { ReportTimeline } from "@/components/ui/report-timeline";
import { ReportCategories, ReportTemplate } from "@/components/ui/report-categories";
import { CollaborativeSharing } from "@/components/ui/collaborative-sharing";
import BasicModal from "@/components/ui/modal";
import { SchemesComponent } from "@/components/SchemesComponent";
import { PredictiveInsightsComponent } from "@/components/PredictiveInsightsComponent";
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
  const [historyRefreshTrigger, setHistoryRefreshTrigger] = useState(0);
  const [loading, setLoading] = useState(false);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  // New states for enhanced features
  const [showTimeline, setShowTimeline] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSharing, setShowSharing] = useState(false);
  const [reportToShare, setReportToShare] = useState<PrescriptionRecord | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [shareStats, setShareStats] = useState<ShareStatsMap>({});

  const selectedPrescription = useMemo(
    () => prescriptions.find((p) => p.id === selectedPrescriptionId) || null,
    [prescriptions, selectedPrescriptionId]
  );

  const prescriptionIdsKey = useMemo(
    () => prescriptions.map((p) => p.id).sort().join("|"),
    [prescriptions]
  );

  // Memoized analytics data
  const analytics = useMemo(() => {
    const healthScores = new Map<string, HealthScore>();
    const insights = new Map<string, ReportInsight[]>();
    const comparisons = new Map<string, ReportComparison>();
    const metrics = new Map<string, HealthMetric[]>();

    const sortedPrescriptions = [...prescriptions].sort((a,b) => a.uploadedAt.getTime() - b.uploadedAt.getTime());

    for (let i = 0; i < sortedPrescriptions.length; i++) {
      const p = sortedPrescriptions[i];
      const currentMetrics = extractMetricsFromReport(p.reportData);
      const score = calculateHealthScore(currentMetrics);
      const reportInsights = generateInsights(currentMetrics);

      metrics.set(p.id, currentMetrics);
      healthScores.set(p.id, score);
      insights.set(p.id, reportInsights);
      
      if (i > 0) {
        const prev = sortedPrescriptions[i-1];
        const prevMetrics = metrics.get(prev.id) || [];
        const comp = compareReports(currentMetrics, prevMetrics);
        comparisons.set(p.id, comp);
      }
    }
    return { healthScores, insights, comparisons, metrics };
  }, [prescriptions]);

  // Filter prescriptions based on search term
  const filteredPrescriptions = useMemo(() => {
    if (!searchTerm) return prescriptions;
    return prescriptions.filter(p => 
      p.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.summary.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [prescriptions, searchTerm]);

  // Load prescriptions on component mount
  useEffect(() => {
    const loadPrescriptions = async () => {
      // Force fresh fetch to get reportText
      prescriptionStorage.invalidateCache();
      const all = await prescriptionStorage.getAllPrescriptions();
      const sorted = all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
      setPrescriptions(sorted);
    };
    loadPrescriptions();
  }, [historyRefreshTrigger]);

  // Handle report selection from URL parameter (from history page)
  useEffect(() => {
    const reportIdFromUrl = searchParams.get('reportId');
    if (reportIdFromUrl && prescriptions.length > 0) {
      const reportExists = prescriptions.find(p => p.id === reportIdFromUrl);
      if (reportExists) {
        setSelectedPrescriptionId(reportIdFromUrl);
        setreportData(reportExists.reportData);
        // Clear the URL parameter after selecting
        window.history.replaceState({}, '', '/analysis');
      }
    }
  }, [searchParams, prescriptions]);

  const refreshShareStats = useCallback(async () => {
    if (!prescriptions.length) {
      setShareStats({});
      return;
    }

    try {
      const response = await fetch("/api/share-links");
      if (response.status === 401) {
        setShareStats({});
        return;
      }
      if (!response.ok) {
        throw new Error("Failed to fetch share links");
      }

      const data = await response.json();
      const now = Date.now();
      const stats: ShareStatsMap = {};

      if (Array.isArray(data.shareLinks)) {
        data.shareLinks.forEach((link: any) => {
          if (!link.reportId) return;
          const expiresAt = new Date(link.expiresAt);
          const createdAt = new Date(link.createdAt);
          const isExpired = expiresAt.getTime() < now;
          const isMaxed =
            typeof link.maxViews === "number" &&
            link.maxViews > 0 &&
            link.viewCount >= link.maxViews;
          if (isExpired || isMaxed) {
            return;
          }

          if (!stats[link.reportId]) {
            stats[link.reportId] = {
              count: 1,
              lastShared: createdAt,
            };
          } else {
            stats[link.reportId].count += 1;
            if (createdAt > stats[link.reportId].lastShared) {
              stats[link.reportId].lastShared = createdAt;
            }
          }
        });
      }

      setShareStats(stats);
    } catch (error) {
      console.error("Failed to load share stats:", error);
    }
  }, [prescriptions.length]);

  useEffect(() => {
    refreshShareStats();
  }, [refreshShareStats]);

  const onReportConfirmation = (data: string) => {
    setreportData(data);
    setHistoryRefreshTrigger(prev => prev + 1);
    toast({
      description: "Report loaded successfully! You can now ask questions about it."
    });
  };

  const handleShareCallout = () => {
    if (selectedPrescription) {
      setReportToShare(selectedPrescription);
      setShowSharing(true);
      return;
    }

    if (prescriptions.length === 0) {
      toast({
        description: "Upload a report first to create a secure share link.",
        variant: "destructive",
      });
      return;
    }

    toast({
      description: "Select a report from the list below, then tap Share.",
    });
  };

  const handleLoadingChange = (loading: boolean) => {
    setLoading(loading);
  }

  // Track if we've already auto-scrolled to prevent repeated scrolling
  const hasAutoScrolled = useRef(false);

  // Auto-scroll only once when report data is first loaded
  useEffect(() => {
    if (reportData && !hasAutoScrolled.current) {
      hasAutoScrolled.current = true;
      setTimeout(() => {
        document.getElementById('upload')?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center' 
        });
      }, 500);
    }
  }, [reportData]);

  const handlePrescriptionSelect = async (prescription: PrescriptionRecord) => {
    // Toggle selection: if already selected, deselect it
    if (selectedPrescriptionId === prescription.id) {
      setSelectedPrescriptionId("");
      setreportData("");
      localStorage.removeItem('selectedReportId'); // Clear from localStorage to switch back to All Reports
      console.log('Report deselected');
      toast({
        description: "Report deselected"
      });
    } else {
      // Fetch full report data lazily
      toast({
        description: `Loading ${prescription.fileName}...`
      });
      
      try {
        const fullReport = await prescriptionStorage.getPrescriptionById(prescription.id);
        
        if (fullReport && fullReport.reportData) {
          console.log('Loaded full report:', {
            fileName: fullReport.fileName,
            reportDataLength: fullReport.reportData.length,
            hasReportData: !!fullReport.reportData
          });
          setreportData(fullReport.reportData);
          setSelectedPrescriptionId(prescription.id);
          toast({
            description: `✓ Loaded: ${prescription.fileName}`
          });
        } else {
          throw new Error('Report data not found');
        }
      } catch (error) {
        console.error('Error loading report:', error);
        toast({
          variant: 'destructive',
          description: `Failed to load ${prescription.fileName}`
        });
      }
    }
  }

  const handleDelete = async (id: string) => {
    await prescriptionStorage.deletePrescription(id);
    const all = await prescriptionStorage.getAllPrescriptions();
    const sorted = all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
    setPrescriptions(sorted);
    if (selectedPrescriptionId === id) {
      setSelectedPrescriptionId("");
      setreportData("");
    }
    toast({
      description: "Report deleted successfully",
    });
    refreshShareStats();
  };

  const handleClearAll = () => {
    prescriptionStorage.clearAllPrescriptions();
    setPrescriptions([]);
    setSelectedPrescriptionId("");
    setreportData("");
    setShowClearModal(false);
    toast({
      description: "All reports cleared",
    });
    refreshShareStats();
  };

  const handleExport = (prescription: PrescriptionRecord) => {
    const data = {
      ...prescription,
      analytics: {
        healthScore: analytics.healthScores.get(prescription.id),
        insights: analytics.insights.get(prescription.id),
        comparison: analytics.comparisons.get(prescription.id)
      }
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${prescription.fileName}_enhanced_${prescription.uploadedAt.toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      description: "Report exported successfully",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black relative pt-12 md:pt-16">
      {/* Squares Background */}
      <div className="absolute inset-0 z-0">
        <Squares 
          direction="diagonal"
          speed={0.5}
          squareSize={40}
          borderColor="#333333" 
          hoverFillColor="#ffffff"
        />
      </div>
      
      {/* Overlay for better contrast and spotlight effect */}
      <div className="absolute inset-0 z-5 bg-gradient-to-b from-white/0 via-white/50 to-white dark:from-black/0 dark:via-black/50 dark:to-black pointer-events-none" />
      
      
      
      <div className="w-full max-w-[80%] mx-auto px-4 pt-6 pb-6 relative z-10">
        <Loader 
          loadingStates={[
            { text: "Uploading report" },
            { text: "Extracting values" },
            { text: "Structuring data" },
            { text: "Analyzing findings" },
            { text: "Preparing insights" },
          ]} 
          loading={loading} 
          duration={2000}
          onClose={() => setLoading(false)}
        />
        
        {/* Premium Header Section */}
        <div className="text-center mb-8 relative">
          <div className="inline-block mb-3">
            <div className="h-1 w-16 bg-gradient-to-r from-transparent via-black to-transparent dark:via-white mx-auto mb-4"></div>
          </div>
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-3 tracking-tight">
            MEDICAL REPORT ANALYSIS
          </h1>
          <p className="text-xs md:text-sm text-neutral-600 dark:text-neutral-400 uppercase tracking-[0.3em] font-semibold">
            AI-POWERED CLINICAL INTELLIGENCE
          </p>
          <div className="inline-block mt-3">
            <div className="h-1 w-16 bg-gradient-to-r from-transparent via-black to-transparent dark:via-white mx-auto"></div>
          </div>
          
          {/* Quick Actions - Enhanced User-Friendly Buttons */}
          <div className="flex flex-wrap justify-center items-center gap-3 md:gap-4 mt-4">
              <HoverButton
                onClick={() => {
                  setShowTimeline(!showTimeline);
                  if (!showTimeline) setShowTemplates(false);
                }}
                className={`px-5 py-2.5 text-sm font-medium ${
                  showTimeline
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : ''
                }`}
                title="View your reports in chronological order"
              >
                {showTimeline ? (
                  <>
                    <svg className="h-4 w-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Close Timeline</span>
                  </>
                ) : (
                  <>
                    <Calendar className="h-4 w-4 mr-2 inline" />
                    <span>Report Timeline</span>
                  </>
                )}
              </HoverButton>
            
              <HoverButton
                data-templates-button
                onClick={() => {
                  setShowTemplates(!showTemplates);
                  if (!showTemplates) setShowTimeline(false);
                }}
                className="px-4 md:px-5 py-2 md:py-2.5 text-xs sm:text-sm font-medium"
                title="Browse pre-made templates for common report types"
              >
                {showTemplates ? (
                  <>
                    <X className="h-4 w-4 mr-2 inline" />
                    <span className="hidden sm:inline">Close Templates</span>
                    <span className="sm:hidden">Close</span>
                  </>
                ) : (
                  <>
                    <FileStack className="h-4 w-4 mr-2 inline" />
                    <span className="hidden sm:inline">Quick Templates</span>
                    <span className="sm:hidden">Templates</span>
                  </>
                )}
              </HoverButton>

            
            <a href="#history">
              <HoverButton
                className="px-4 md:px-5 py-2 md:py-2.5 text-xs sm:text-sm font-medium"
                title="View and manage all your uploaded reports"
              >
                <BarChart3 className="h-4 w-4 mr-2 inline" />
                <span className="hidden sm:inline">My Reports</span>
                <span className="sm:hidden">Reports</span>
              </HoverButton>
            </a>
            
            <SchemesComponent 
              reportText={reportData} 
              disabled={!reportData}
            />
            
            <PredictiveInsightsComponent 
              reportText={reportData} 
              disabled={!reportData}
            />
          </div>
        </div>
        
        {/* Floating Share Reports Section - Top Right */}
        {prescriptions.length > 0 && (
          <div className="hidden lg:block absolute top-6 right-4 z-40">
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4 shadow-[8px_8px_0px_rgba(0,0,0,0.2)] dark:shadow-[8px_8px_0px_rgba(255,255,255,0.2)] max-w-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100 uppercase tracking-wider mb-1">
                    SHARE REPORTS SECURELY
                  </p>
                  <p className="text-[10px] text-gray-900 dark:text-gray-100 opacity-70 font-mono">
                    Share expiring, password-protected links. Track views and revoke anytime.
                  </p>
                </div>
                <button
                  onClick={() => document.getElementById('share-section')?.scrollIntoView({ behavior: 'smooth' })}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-black dark:bg-white text-white dark:text-black hover:bg-amber-900 dark:hover:bg-amber-100 font-mono text-[10px] rounded-lg border-2 border-black dark:border-white transition-colors whitespace-nowrap"
                >
                  <BarChart3 className="h-3 w-3" />
                  REPORTS
                </button>
              </div>
            </div>
          </div>
        )}
        

        
        
        <div className="w-full space-y-6">
          {/* Timeline Section */}
          {showTimeline && (
            <div className="mb-8">
              <ReportTimeline 
                prescriptions={prescriptions} 
                onReportSelect={(prescription) => {
                  // Toggle: if clicking the same report, deselect it
                  if (selectedPrescriptionId === prescription.id) {
                    setreportData("");
                    setSelectedPrescriptionId("");
                    toast({
                      description: "Report deselected"
                    });
                  } else {
                    // Select new report
                    setreportData(prescription.reportData);
                    setSelectedPrescriptionId(prescription.id);
                    toast({
                      description: `Loaded: ${prescription.fileName}`
                    });
                  }
                }}
              />
            </div>
          )}

          {/* Templates Section */}
          {showTemplates && (
            <div className="mb-8">
              <ReportCategories
                onSelectTemplate={(template: ReportTemplate) => {
                  toast({
                    description: `Selected template: ${template.name}`,
                  });
                  setShowTemplates(false);
                }}
                onCreateCustom={() => {
                  toast({
                    description: "Custom template creation coming soon!",
                  });
                }}
              />
            </div>
          )}

          {/* Premium Analysis Section */}
          <div className="mb-12">
            <div id="upload" className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-start">
              <div className="w-full lg:col-span-6">
                <div className="relative">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-neutral-200 to-neutral-100 dark:from-neutral-800 dark:to-neutral-900 rounded-xl blur opacity-30"></div>
                  <div className="relative">
                    <ReportComponent onReportConfirmation={onReportConfirmation} onLoadingChange={handleLoadingChange} />
                  </div>
                </div>
              </div>
              <div className="w-full lg:col-span-6 lg:sticky lg:top-6">
                <div className="relative">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-neutral-100 to-neutral-200 dark:from-neutral-900 dark:to-neutral-800 rounded-xl blur opacity-30"></div>
                  <div className="relative">
                    <ChatComponent 
                      reportData={reportData} 
                      selectedReportId={selectedPrescriptionId}
                      allPrescriptions={prescriptions}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Premium Reports Section */}
          <div id="history" className="space-y-6 md:space-y-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-neutral-300 to-neutral-300 dark:via-neutral-700 dark:to-neutral-700"></div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 ">
                Report Archive
              </h2>
              <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-neutral-300 to-neutral-300 dark:via-neutral-700 dark:to-neutral-700"></div>
            </div>
            
            {prescriptions.length > 0 && (

              <div id="share-section" className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl md:rounded-2xl p-4 md:p-6 flex flex-col md:flex-row items-start md:items-center gap-3 md:gap-4 shadow-[8px_8px_0px_rgba(0,0,0,0.2)] md:shadow-[12px_12px_0px_rgba(0,0,0,0.2)] dark:shadow-[8px_8px_0px_rgba(255,255,255,0.2)] md:dark:shadow-[12px_12px_0px_rgba(255,255,255,0.2)]">
                <div className="flex items-start gap-3 md:gap-4 w-full md:w-auto">
                  <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg md:rounded-xl border-2 border-black dark:border-white flex items-center justify-center bg-white dark:bg-black shrink-0">
                    <Share2 className="h-5 w-5 md:h-6 md:w-6 text-gray-900 dark:text-gray-100" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] md:text-xs font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-[0.15em] md:tracking-[0.2em] mb-1">
                      SECURE REPORT SHARING
                    </p>
                    <p className="text-xs md:text-sm text-gray-900 dark:text-gray-100 font-mono opacity-70">
                      {selectedPrescriptionId 
                        ? "Generate secure links to share reports"
                        : "Instantly generate a password-protected link for your doctor or caregiver. Select a report below and click the Share icon—or use the button to jump right in."}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (selectedPrescriptionId) {
                      // If a report is selected, open the sharing modal
                      const selected = prescriptions.find(p => p.id === selectedPrescriptionId);
                      if (selected) {
                        setReportToShare(selected);
                        setShowSharing(true);
                      }
                    } else {
                      // If no report selected, show toast
                      toast({
                        title: "No Report Selected",
                        description: "Please select a report first to share it.",
                        variant: "destructive",
                      });
                    }
                  }}
                  className="w-full md:w-auto md:ml-auto px-4 py-2 bg-black dark:bg-white text-white dark:text-black hover:bg-amber-900 dark:hover:bg-amber-100 font-mono text-xs md:text-sm rounded-lg border-2 border-black dark:border-white transition-colors"
                >
                  {selectedPrescriptionId ? 'SHARE SELECTED REPORT' : 'SHARE A REPORT'}
                </button>
              </div>
            )}
            <div className="w-full">
              <div className="bg-white dark:bg-black border-2 border-slate-200 dark:border-slate-800 rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,0.1)] overflow-hidden">
                <div className="p-6 border-b-2 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 tracking-tight font-mono">
                        REPORT HISTORY · {filteredPrescriptions.length}
                      </h3>
                    </div>

                    <div className="flex-shrink-0">
                      <Link 
                        href="/history"
                        className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-white border-2 border-slate-200 dark:border-slate-700 hover:bg-black hover:text-white hover:border-black dark:hover:bg-white dark:hover:text-black transition-all"
                      >
                        <BarChart3 className="h-4 w-4 mr-2" />
                        ANALYTICS
                      </Link>
                    </div>
                  </div>
                  
                  {/* Search Bar */}
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="SEARCH REPORTS..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-black text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-black focus:border-black dark:focus:ring-white dark:focus:border-white font-mono text-sm transition-all"
                    />
                    <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-900 dark:text-gray-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>
                
                <div className="max-h-96 overflow-y-auto bg-white dark:bg-black scrollbar-hide">
                  {filteredPrescriptions.length === 0 ? (
                    <div className="text-center py-16 border-t-2 border-black dark:border-white">
                      <div className="relative inline-block mb-6">
                        <BarChart3 className="mx-auto h-16 w-16 text-gray-900 dark:text-gray-100" strokeWidth={2.5} />
                        <div className="absolute -top-1 -right-1 h-4 w-4 bg-black dark:bg-white rounded-full animate-pulse" />
                      </div>
                      <h4 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                        {searchTerm ? "No Matching Reports" : "Get Started"}
                      </h4>
                      <p className="text-sm font-mono text-gray-900 dark:text-gray-100 opacity-70 mb-6">
                        {searchTerm ? "Try a different search term" : "Upload your first medical report above"}
                      </p>
                      {!searchTerm && (
                        <button
                          onClick={() => {
                            document.getElementById("upload")?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                          }}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-black dark:border-white bg-black text-white dark:bg-white dark:text-black font-semibold text-sm uppercase tracking-wide transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(0,0,0,0.25)] dark:hover:shadow-[0_8px_20px_rgba(255,255,255,0.25)]"
                        >
                          <Upload className="h-4 w-4" />
                          Upload Report
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredPrescriptions.map((prescription) => (
                        <div
                          key={prescription.id}
                          onClick={() => handlePrescriptionSelect(prescription)}
                          className={`group p-4 md:p-5 cursor-pointer transition-all duration-300 border-2 rounded-lg ${
                            selectedPrescriptionId === prescription.id 
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-black border-slate-900 dark:border-white shadow-lg scale-[1.02]' 
                              : 'border-black dark:border-white hover:shadow-md hover:scale-[1.01] hover:border-black dark:hover:border-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <FileStack className="h-4 w-4 md:h-5 md:w-5 flex-shrink-0" strokeWidth={2.5} />
                                <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full ${
                                  selectedPrescriptionId === prescription.id
                                    ? 'bg-white text-black dark:bg-black dark:text-white border border-white dark:border-black'
                                    : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                                }`}>
                                  REPORT
                                </span>
                                <h4 className={`text-sm md:text-base font-semibold truncate ${
                                  selectedPrescriptionId === prescription.id 
                                    ? 'text-white dark:text-black' 
                                    : 'text-gray-900 dark:text-gray-100'
                                }`}>
                                  {prescription.fileName}
                                </h4>
                                {shareStats[prescription.id] && (
                                  <span 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReportToShare(prescription);
                                      setShowSharing(true);
                                    }}
                                    className="px-2 py-0.5 text-[10px] font-semibold tracking-widest uppercase rounded-full border border-emerald-500 text-emerald-600 dark:text-emerald-300 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors flex items-center gap-1"
                                    title="Manage share links"
                                  >
                                    Shared {shareStats[prescription.id].count > 0 && `(${shareStats[prescription.id].count})`}
                                  </span>
                                )}
                                {selectedPrescriptionId === prescription.id && (
                                  <span className="px-2 py-0.5 text-[10px] font-black uppercase border border-white dark:border-black rounded-full">
                                    Active
                                  </span>
                                )}
                              </div>
                              <p className={`text-xs md:text-sm font-mono mt-2 line-clamp-2 ${
                                selectedPrescriptionId === prescription.id 
                                  ? 'text-white dark:text-black opacity-70' 
                                  : 'text-gray-900 dark:text-gray-100 opacity-70'
                              }`}>
                                {prescription.summary}
                              </p>
                              <div className={`flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-2 md:gap-4 mt-3 text-[10px] md:text-xs font-mono font-bold ${
                                selectedPrescriptionId === prescription.id 
                                  ? 'text-gray-400 dark:text-gray-600' 
                                  : 'text-gray-500 dark:text-gray-500'
                              }`}>
                    <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {prescription.uploadedAt.toLocaleDateString()}
                                </span>
                                <span className="hidden sm:inline">{prescription.uploadedAt.toLocaleTimeString()}</span>
                                {shareStats[prescription.id] ? (
                                  <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                                    <Share2 className="h-3 w-3" />
                                    {shareStats[prescription.id].count} active
                                    {shareStats[prescription.id].count > 1 ? " shares" : " share"}
                                    <span className="hidden sm:inline">
                                      · {formatRelativeTime(shareStats[prescription.id].lastShared)}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-gray-400 dark:text-gray-500">
                                    <Share2 className="h-3 w-3" />
                                    Not shared
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 ml-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReportToShare(prescription);
                                  setShowSharing(true);
                                }}
                                className={`p-2 rounded-lg border-2 transition-all ${
                                  selectedPrescriptionId === prescription.id
                                    ? 'border-white/20 dark:border-black/20 hover:bg-white hover:text-black dark:hover:bg-black dark:hover:text-white'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 hover:border-slate-300 hover:text-black dark:hover:bg-slate-800 dark:hover:border-slate-600 dark:hover:text-white'
                                }`}
                                title={shareStats[prescription.id] ? "Manage share links" : "Share report"}
                              >
                                <Share2 className="h-4 w-4" strokeWidth={2.5} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExport(prescription);
                                }}
                                className={`p-2 rounded-lg border-2 transition-all ${
                                  selectedPrescriptionId === prescription.id
                                    ? 'border-white/20 dark:border-black/20 hover:bg-white hover:text-black dark:hover:bg-black dark:hover:text-white'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 hover:border-slate-300 hover:text-black dark:hover:bg-slate-800 dark:hover:border-slate-600 dark:hover:text-white'
                                }`}
                                title="Export report"
                              >
                                <Upload className="h-4 w-4" strokeWidth={2.5} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(prescription.id);
                                }}
                                className={`p-2 rounded-lg border-2 transition-all ${
                                  selectedPrescriptionId === prescription.id
                                    ? 'border-white/20 dark:border-black/20 hover:bg-orange-600 hover:text-white dark:hover:bg-orange-500 dark:hover:text-white'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-orange-50 hover:border-orange-200 hover:text-orange-600 dark:hover:bg-slate-800 dark:hover:border-slate-600 dark:hover:text-orange-400'
                                }`}
                                title="Delete report"
                              >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {prescriptions.length > 0 && (
                  <div className="p-4 border-t-2 border-black dark:border-white bg-white dark:bg-black">
                    <button
                      onClick={() => setShowClearModal(true)}
                      className="w-full py-3 text-sm font-semibold bg-red-600 text-white border-2 border-red-600 hover:bg-white hover:text-red-600 dark:hover:bg-black dark:hover:text-red-600 transition-all"
                    >
                      CLEAR ALL REPORTS
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Collaborative Sharing Modal */}
      {showSharing && reportToShare && (
        <CollaborativeSharing
          prescription={reportToShare!}
          onClose={() => {
            setShowSharing(false);
            setReportToShare(null);
          }}
          onShareActivity={refreshShareStats}
        />
      )}

      {/* Clear All Reports Confirmation Modal */}
      <BasicModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="Clear All Reports"
      >
        <div className="space-y-4">
          <p className="text-gray-600 dark:text-gray-400">
            Are you sure you want to delete all {prescriptions.length} report{prescriptions.length !== 1 ? 's' : ''}? 
            This action cannot be undone and all your medical reports will be permanently removed.
          </p>
          <div className="flex justify-end space-x-3">
            <Button
              variant="outline"
              onClick={() => setShowClearModal(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleClearAll}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete All Reports
            </Button>
          </div>
        </div>
      </BasicModal>
    </div>
  );
};

// Wrap in Suspense to fix Next.js build error with useSearchParams
export default function AnalysisPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 dark:bg-black flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-gray-300 dark:border-gray-700 border-t-black dark:border-t-white rounded-full animate-spin mx-auto mb-2"></div>
        <p className="text-sm font-mono text-gray-900 dark:text-gray-100">Loading...</p>
      </div>
    </div>}>
      <AnalysisPage />
    </Suspense>
  );
}

