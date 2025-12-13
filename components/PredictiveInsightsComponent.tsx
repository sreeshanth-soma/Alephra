"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, AlertTriangle, CheckCircle2, TrendingUp, TrendingDown, Minus, Lightbulb, Activity, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Risk {
  condition: string;
  currentIndicator: string;
  timeframe: string;
  severity: string;
}

interface WatchArea {
  metric: string;
  currentValue: string;
  concern: string;
  severity: string;
}

interface PositiveIndicator {
  metric: string;
  status: string;
  severity: string;
}

interface Trend {
  metric: string;
  direction: "improving" | "worsening" | "stable";
  change: string;
  interpretation: string;
}

interface Recommendation {
  priority: string;
  action: string;
  reason: string;
  impact: string;
}

interface PredictiveResponse {
  highRisks: Risk[];
  watchAreas: WatchArea[];
  positiveIndicators: PositiveIndicator[];
  trends: Trend[];
  recommendations: Recommendation[];
  overallRiskScore: number;
  summary: string;
}

interface PredictiveInsightsProps {
  reportText: string;
  previousReports?: string[];
  disabled?: boolean;
}

export function PredictiveInsightsComponent({ reportText, previousReports, disabled }: PredictiveInsightsProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PredictiveResponse | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Track the report text that was used to generate the current predictions
  const lastReportTextRef = useRef<string>("");

  // Clear cached data when reportText changes (user selected a different report)
  useEffect(() => {
    if (reportText !== lastReportTextRef.current) {
      // Report changed - clear old predictions so we fetch fresh ones
      setData(null);
      setError(null);
      lastReportTextRef.current = reportText;
    }
  }, [reportText]);

  const fetchPredictions = async () => {
    if (!reportText) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportText, previousReports }),
      });

      if (!response.ok) throw new Error("Failed to fetch predictions");

      const result = await response.json();
      setData(result);
    } catch (err) {
      console.error(err);
      setError("Failed to generate predictions. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && !data && !loading) {
      fetchPredictions();
    }
  };

  const getRiskLevel = (score: number) => {
    if (score <= 3) return { label: "Low Risk", color: "text-emerald-500" };
    if (score <= 6) return { label: "Moderate", color: "text-amber-500" };
    return { label: "Elevated", color: "text-rose-500" };
  };

  const TrendIcon = ({ direction }: { direction: string }) => {
    if (direction === "improving") return <TrendingUp className="h-4 w-4 text-emerald-500" />;
    if (direction === "worsening") return <TrendingDown className="h-4 w-4 text-rose-500" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          className="gap-2 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-900"
          disabled={disabled}
        >
          <Activity className="h-4 w-4" />
          Predictive Insights
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[800px] max-h-[85vh] flex flex-col bg-white dark:bg-gray-950">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-semibold text-gray-900 dark:text-white">
            <Activity className="h-5 w-5" />
            Health Predictions
          </DialogTitle>
          <DialogDescription className="text-base text-gray-600 dark:text-gray-300">
            AI-powered analysis based on your medical report
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden mt-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
              <p className="text-base text-gray-600 dark:text-gray-300">Analyzing health data...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-base text-gray-600 dark:text-gray-300 mb-4">{error}</p>
              <Button variant="outline" onClick={fetchPredictions}>
                Try Again
              </Button>
            </div>
          ) : data ? (
            <ScrollArea className="h-[58vh] pr-3">
              <div className="space-y-6">
                
                {/* Risk Score */}
                <div className="p-5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Risk Assessment</p>
                  <div className="flex items-baseline gap-3 mb-3">
                    <span className={`text-4xl font-bold ${getRiskLevel(data.overallRiskScore).color}`}>
                      {data.overallRiskScore}/10
                    </span>
                    <span className={`text-lg font-medium ${getRiskLevel(data.overallRiskScore).color}`}>
                      {getRiskLevel(data.overallRiskScore).label}
                    </span>
                  </div>
                  <p className="text-base text-gray-700 dark:text-gray-200 leading-relaxed">
                    {data.summary}
                  </p>
                </div>

                {/* High Risks */}
                {data.highRisks && data.highRisks.length > 0 && (
                  <div>
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
                      <AlertTriangle className="h-4 w-4 text-rose-500" />
                      Attention Required
                    </h4>
                    <div className="space-y-3">
                      {data.highRisks.map((risk, idx) => (
                        <div key={idx} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <p className="font-semibold text-lg text-gray-900 dark:text-white">{risk.condition}</p>
                            <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap px-2 py-1 rounded bg-gray-100 dark:bg-gray-800">
                              {risk.timeframe}
                            </span>
                          </div>
                          <p className="text-base text-gray-600 dark:text-gray-300">{risk.currentIndicator}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Watch Areas */}
                {data.watchAreas && data.watchAreas.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
                      📊 Monitor These
                    </h4>
                    <div className="space-y-3">
                      {data.watchAreas.map((area, idx) => (
                        <div key={idx} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <p className="font-semibold text-lg text-gray-900 dark:text-white">{area.metric}</p>
                            <span className="text-sm font-medium text-amber-600 dark:text-amber-400 px-2 py-1 rounded bg-amber-50 dark:bg-amber-900/30">
                              {area.currentValue}
                            </span>
                          </div>
                          <p className="text-base text-gray-600 dark:text-gray-300">{area.concern}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Positive Indicators */}
                {data.positiveIndicators && data.positiveIndicators.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
                      ✓ Healthy Markers
                    </h4>
                    <div className="flex flex-wrap gap-3">
                      {data.positiveIndicators.map((indicator, idx) => (
                        <div key={idx} className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/30">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-base font-medium text-emerald-700 dark:text-emerald-300">{indicator.metric}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Trends */}
                {data.trends && data.trends.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
                      📈 Trends
                    </h4>
                    <div className="space-y-2">
                      {data.trends.map((trend, idx) => (
                        <div key={idx} className="flex items-center gap-4 py-3 px-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                          <TrendIcon direction={trend.direction} />
                          <span className="text-base font-medium text-gray-900 dark:text-white flex-1">{trend.metric}</span>
                          <span className="text-base text-gray-500 dark:text-gray-400">{trend.change}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                {data.recommendations && data.recommendations.length > 0 && (
                  <div>
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-4">
                      <Lightbulb className="h-4 w-4" />
                      Recommendations
                    </h4>
                    <div className="space-y-3">
                      {data.recommendations.map((rec, idx) => (
                        <div key={idx} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                          <div className="flex items-start gap-3">
                            <ChevronRight className="h-5 w-5 text-gray-400 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-base font-medium text-gray-900 dark:text-white">{rec.action}</p>
                              <p className="text-base text-gray-600 dark:text-gray-300 mt-1">{rec.reason}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
