/* eslint-disable react/no-unescaped-entities */
"use client";
import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { prescriptionStorage, PrescriptionRecord } from "@/lib/prescription-storage";
import { FileText, Calendar, Clock } from "lucide-react";
import Link from "next/link";

export default function TimelinePage() {
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPrescriptions = async () => {
      try {
        prescriptionStorage.invalidateCache();
        const all = await prescriptionStorage.getAllPrescriptions();
        const sorted = all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
        setPrescriptions(sorted);
      } catch (error) {
        console.error("Error loading prescriptions:", error);
      } finally {
        setLoading(false);
      }
    };
    loadPrescriptions();
  }, []);

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  };

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const groupByDate = (records: PrescriptionRecord[]) => {
    const groups: { [key: string]: PrescriptionRecord[] } = {};
    records.forEach(record => {
      const dateKey = formatDate(record.uploadedAt);
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(record);
    });
    return groups;
  };

  const groupedPrescriptions = groupByDate(prescriptions);

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link 
            href="/analysis" 
            className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4 transition-colors"
          >
            ← Back to Analysis
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Report Timeline</h1>
          <p className="text-gray-500 dark:text-gray-400">View all your uploaded medical reports in chronological order</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-gray-200 dark:border-gray-800 border-t-emerald-600 dark:border-t-emerald-500 rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading timeline...</p>
            </div>
          </div>
        ) : prescriptions.length === 0 ? (
          <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800">
            <CardContent className="p-12 text-center">
              <FileText className="h-12 w-12 mx-auto text-gray-300 dark:text-gray-700 mb-4" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">No reports uploaded yet</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Upload your first report to see it here</p>
              <Link 
                href="/analysis"
                className="inline-block mt-4 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium text-sm"
              >
                Upload Report
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {Object.entries(groupedPrescriptions).map(([date, records]) => (
              <div key={date}>
                {/* Date Header */}
                <div className="flex items-center gap-3 mb-4">
                  <Calendar className="h-5 w-5 text-emerald-600 dark:text-emerald-500" />
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">{date}</h2>
                  <div className="flex-1 h-px bg-gray-200 dark:bg-gray-800"></div>
                </div>

                {/* Timeline Items */}
                <div className="space-y-4 pl-4 border-l-2 border-gray-200 dark:border-gray-800">
                  {records.map((record, index) => (
                    <div key={record.id} className="relative pl-6">
                      {/* Timeline dot */}
                      <div className="absolute left-0 top-2 -translate-x-[9px] h-4 w-4 rounded-full bg-emerald-600 dark:bg-emerald-500 border-4 border-white dark:border-gray-950"></div>
                      
                      {/* Card */}
                      <Link href={`/analysis?reportId=${record.id}`}>
                        <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all hover:shadow-md group cursor-pointer">
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3 flex-1">
                                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/40 transition-colors">
                                  <FileText className="h-5 w-5 text-emerald-600 dark:text-emerald-500" />
                                </div>
                                <div className="flex-1">
                                  <h3 className="font-semibold text-gray-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors">
                                    {record.fileName}
                                  </h3>
                                  <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                                    <Clock className="h-3.5 w-3.5" />
                                    <span>{formatTime(record.uploadedAt)}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-xs text-gray-400 dark:text-gray-600">
                                #{prescriptions.indexOf(record) + 1}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
