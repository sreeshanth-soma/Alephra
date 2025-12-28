/* eslint-disable react/no-unescaped-entities */
"use client";
import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Download } from "lucide-react";
import { exportLabsToCSV } from "@/lib/export-utils";

type LabData = { 
  id: string; 
  name: string; 
  value: number; 
  unit: string; 
  date: string; 
  normalRange: { min: number; max: number }; 
  category: string;
};

function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const key = '__ls_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function safeGetItem<T>(key: string, fallback: T): T {
  try {
    if (!isLocalStorageAvailable()) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

export default function LabsPage() {
  const [labData, setLabData] = useState<LabData[]>([]);

  useEffect(() => {
    const labs = safeGetItem<LabData[]>("alephra.labs", []);
    setLabData(Array.isArray(labs) ? labs : []);
  }, []);

  const sortedLabs = useMemo(() => {
    return [...labData].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [labData]);

  const handleExportLabs = () => {
    exportLabsToCSV(labData);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Labs</h1>
          <Link href="/dashboard" className="text-sm text-cyan-600">← Back to dashboard</Link>
        </div>
        {/* Complete Labs History Section */}
        <div className="mt-6">
          <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-gray-800">
            <CardContent className="p-4">
              <div className="text-sm font-medium mb-4 text-gray-900 dark:text-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>Complete Labs History</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{labData.length} test(s) recorded</span>
                </div>
                <button
                  onClick={handleExportLabs}
                  disabled={labData.length === 0}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                  title="Export labs to CSV"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Labs
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Test Name</th>
                      <th className="py-2 pr-4 font-medium">Value</th>
                      <th className="py-2 pr-4 font-medium">Normal Range</th>
                      <th className="py-2 pr-4 font-medium">Category</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLabs.length === 0 && (
                      <tr><td className="py-4 text-center text-gray-500" colSpan={6}>No lab results recorded yet. Add labs from the dashboard.</td></tr>
                    )}
                    {sortedLabs.map(lab => {
                      const isNormal = lab.value >= lab.normalRange.min && lab.value <= lab.normalRange.max;
                      const isHigh = lab.value > lab.normalRange.max;
                      const isLow = lab.value < lab.normalRange.min;
                      return (
                        <tr key={lab.id} className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors">
                          <td className="py-3 pr-4 font-medium text-gray-900 dark:text-gray-100">{lab.date}</td>
                          <td className="py-3 pr-4 text-gray-900 dark:text-gray-100">{lab.name}</td>
                          <td className="py-3 pr-4">
                            <span className={`${isHigh ? 'text-red-600' : isLow ? 'text-blue-600' : 'text-gray-900 dark:text-gray-100'}`}>
                              {lab.value} {lab.unit}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">
                            {lab.normalRange.min} - {lab.normalRange.max} {lab.unit}
                          </td>
                          <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">{lab.category}</td>
                          <td className="py-3 pr-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              isNormal 
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' 
                                : isHigh 
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                            }`}>
                              {isNormal ? 'Normal' : isHigh ? 'High' : 'Low'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}


