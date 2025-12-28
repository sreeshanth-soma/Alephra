/* eslint-disable react/no-unescaped-entities */
"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Download } from "lucide-react";
import { exportVitalsToCSV } from "@/lib/export-utils";

type VitalsPoint = { 
  date: string; 
  hr?: number; 
  spo2?: number;
  bp?: { systolic: number; diastolic: number };
  weight?: number;
  temperature?: number;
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

function safeSetItem<T>(key: string, value: T): boolean {
  try {
    if (!isLocalStorageAvailable()) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export default function VitalsPage() {
  const [vitals, setVitals] = useState<VitalsPoint[]>([]);
  const [notesByDate, setNotesByDate] = useState<Record<string, string>>({});
  const [editDate, setEditDate] = useState<string | null>(null);
  const [editText, setEditText] = useState<string>("");

  useEffect(() => {
    const v = safeGetItem<VitalsPoint[]>("alephra.vitals", []);
    setVitals(Array.isArray(v) ? v : []);
    const n = safeGetItem<Record<string, string>>("alephra.vitalsNotes", {});
    setNotesByDate(n || {});
  }, []);

  useEffect(() => {
    safeSetItem("alephra.vitalsNotes", notesByDate);
  }, [notesByDate]);

  const daily = useMemo(() => {
    // Group by date (YYYY-MM-DD) and compute daily averages
    const map = new Map<string, { hr: number[]; spo2: number[]; bpSys: number[]; bpDia: number[]; weight: number[]; temp: number[] }>();
    for (const p of vitals) {
      const day = (p.date || "").split("T")[0] || p.date;
      if (!map.has(day)) map.set(day, { hr: [], spo2: [], bpSys: [], bpDia: [], weight: [], temp: [] });
      const bucket = map.get(day)!;
      if (typeof p.hr === 'number') bucket.hr.push(p.hr);
      if (typeof p.spo2 === 'number') bucket.spo2.push(p.spo2);
      if (p.bp?.systolic) bucket.bpSys.push(p.bp.systolic);
      if (p.bp?.diastolic) bucket.bpDia.push(p.bp.diastolic);
      if (typeof p.weight === 'number') bucket.weight.push(p.weight);
      if (typeof p.temperature === 'number') bucket.temp.push(p.temperature);
    }
    const rows = Array.from(map.entries()).map(([day, vals]) => {
      const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : undefined;
      const avgDecimal = (arr: number[]) => arr.length ? parseFloat((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : undefined;
      return { 
        day, 
        hr: avg(vals.hr), 
        spo2: avg(vals.spo2),
        bpSys: avg(vals.bpSys),
        bpDia: avg(vals.bpDia),
        weight: avgDecimal(vals.weight),
        temp: avgDecimal(vals.temp)
      };
    });
    rows.sort((a, b) => a.day.localeCompare(b.day));
    // Add trend vs previous day
    return rows.map((row, i) => {
      const prev = i > 0 ? rows[i - 1] : undefined;
      const hrTrend = typeof row.hr === 'number' && typeof prev?.hr === 'number' ? row.hr - prev.hr : undefined;
      const spo2Trend = typeof row.spo2 === 'number' && typeof prev?.spo2 === 'number' ? row.spo2 - prev.spo2 : undefined;
      return { ...row, hrTrend, spo2Trend };
    });
  }, [vitals]);

  const openNotes = (day: string) => {
    setEditDate(day);
    setEditText(notesByDate[day] || "");
  };
  const saveNotes = () => {
    if (!editDate) return;
    setNotesByDate(prev => ({ ...prev, [editDate]: editText }));
    setEditDate(null);
    setEditText("");
  };

  const handleExportVitals = () => {
    const exportData = vitals.map(v => ({
      date: v.date,
      hr: v.hr,
      spo2: v.spo2,
      bp: v.bp,
      weight: v.weight,
      temperature: v.temperature
    }));
    exportVitalsToCSV(exportData);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Vitals</h1>
          <Link href="/dashboard" className="text-sm text-cyan-600">← Back to dashboard</Link>
        </div>
        
        {/* Complete Vitals History Section */}
        <div>
          <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-gray-800">
            <CardContent className="p-4">
              <div className="text-sm font-medium mb-4 text-gray-900 dark:text-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>Complete Vitals History</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{daily.length} day(s) recorded</span>
                </div>
                <button
                  onClick={handleExportVitals}
                  disabled={vitals.length === 0}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                  title="Export vitals to CSV"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Vitals
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Heart Rate</th>
                      <th className="py-2 pr-4 font-medium">SpO2</th>
                      <th className="py-2 pr-4 font-medium">Blood Pressure</th>
                      <th className="py-2 pr-4 font-medium">Weight</th>
                      <th className="py-2 pr-4 font-medium">Temperature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.length === 0 && (
                      <tr><td className="py-4 text-center text-gray-500" colSpan={6}>No vitals recorded yet. Add vitals from the dashboard.</td></tr>
                    )}
                    {daily.slice().reverse().map(row => (
                      <tr key={row.day} className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors">
                        <td className="py-3 pr-4 font-medium text-gray-900 dark:text-gray-100">{row.day}</td>
                        <td className="py-3 pr-4">
                          {typeof row.hr === 'number' ? (
                            <span className={`${row.hr < 60 ? 'text-blue-600' : row.hr > 100 ? 'text-red-600' : 'text-gray-900 dark:text-gray-100'}`}>
                              {row.hr} bpm
                            </span>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="py-3 pr-4">
                          {typeof row.spo2 === 'number' ? (
                            <span className={`${row.spo2 < 95 ? 'text-red-600' : 'text-gray-900 dark:text-gray-100'}`}>
                              {row.spo2}%
                            </span>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="py-3 pr-4">
                          {typeof row.bpSys === 'number' && typeof row.bpDia === 'number' ? (
                            <span className={`${row.bpSys > 140 || row.bpDia > 90 ? 'text-red-600' : row.bpSys < 90 || row.bpDia < 60 ? 'text-blue-600' : 'text-gray-900 dark:text-gray-100'}`}>
                              {row.bpSys}/{row.bpDia} mmHg
                            </span>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="py-3 pr-4">
                          {typeof row.weight === 'number' ? (
                            <span className="text-gray-900 dark:text-gray-100">{row.weight} kg</span>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="py-3 pr-4">
                          {typeof row.temp === 'number' ? (
                            <span className={`${row.temp > 37.5 ? 'text-red-600' : row.temp < 36 ? 'text-blue-600' : 'text-gray-900 dark:text-gray-100'}`}>
                              {row.temp}°C
                            </span>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6">
          <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-gray-800">
            <CardContent className="p-4">
              <div className="text-sm font-medium mb-3 text-gray-900 dark:text-gray-100">Day-to-day notes and trend</div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-600 dark:text-gray-300">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Avg HR</th>
                      <th className="py-2 pr-4">Avg SpO2</th>
                      <th className="py-2 pr-4">Trend</th>
                      <th className="py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.length === 0 && (
                      <tr><td className="py-3 text-gray-500" colSpan={5}>No vitals recorded yet.</td></tr>
                    )}
                    {daily.map(row => (
                      <tr key={row.day} className="border-t border-gray-200 dark:border-gray-800">
                        <td className="py-3 pr-4 text-gray-900 dark:text-gray-100">{row.day}</td>
                        <td className="py-3 pr-4">{typeof row.hr === 'number' ? `${row.hr} bpm` : '-'}</td>
                        <td className="py-3 pr-4">{typeof row.spo2 === 'number' ? `${row.spo2}%` : '-'}</td>
                        <td className="py-3 pr-4">
                          <span className={
                            row.hrTrend && row.spo2Trend
                              ? (row.spo2Trend > 0 && row.hrTrend < 0 ? 'text-green-600' : (row.spo2Trend < 0 && row.hrTrend > 0 ? 'text-red-600' : 'text-gray-600'))
                              : 'text-gray-600'
                          }>
                            {row.hrTrend || row.spo2Trend ? (
                              <>
                                {row.hrTrend !== undefined && (row.hrTrend > 0 ? 'HR ↑ ' : row.hrTrend < 0 ? 'HR ↓ ' : 'HR → ')}
                                {row.spo2Trend !== undefined && (row.spo2Trend > 0 ? 'SpO2 ↑' : row.spo2Trend < 0 ? 'SpO2 ↓' : 'SpO2 →')}
                              </>
                            ) : '—'}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600 dark:text-gray-300 truncate max-w-[240px]">{notesByDate[row.day] || 'No notes'}</span>
                            <button onClick={() => openNotes(row.day)} className="text-xs text-cyan-600 hover:underline">Edit</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {editDate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/50" onClick={() => setEditDate(null)}></div>
            <div className="relative z-10 w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl border border-gray-300 dark:border-gray-700 shadow-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-medium text-gray-900 dark:text-gray-100">Notes for {editDate}</div>
                <button onClick={() => setEditDate(null)} className="text-xs text-gray-600 dark:text-gray-300 hover:underline">Close</button>
              </div>
              <textarea
                value={editText}
                onChange={e => setEditText(e.target.value)}
                rows={6}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-zinc-900 p-2 text-sm text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-cyan-500"
                placeholder="Add notes about symptoms, exercise, sleep, etc."
              />
              <div className="mt-3 flex justify-end gap-2">
                <button onClick={() => setEditDate(null)} className="text-xs text-gray-600 hover:underline">Cancel</button>
                <button onClick={saveNotes} className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium rounded-lg">Save</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


