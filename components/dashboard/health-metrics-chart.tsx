"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Heart, Activity } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { cn } from "@/lib/utils";

// Types
type VitalsPoint = { time: string; hr: number; spo2: number; date: string; bp?: { systolic: number; diastolic: number }; weight?: number; temperature?: number };

interface HealthData {
  date: string;
  heartRate: number;
  spo2: number;
  timestamp: number;
}

interface SelectedPoint {
  date: string;
  heartRate: number;
  spo2: number;
  x: number;
  y: number;
}

// Custom tooltip component for chart points
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4">
        <p className="font-semibold text-black dark:text-white mb-2">
          {new Date(label).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          })}
        </p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center justify-between gap-4 mb-1">
            <span className="text-sm font-medium" style={{ color: entry.color }}>
              {entry.name === 'heartRate' ? 'Heart Rate' : 'SpO2'}:
            </span>
            <span className="text-sm font-bold" style={{ color: entry.color }}>
              {entry.value} {entry.name === 'heartRate' ? 'bpm' : '%'}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

// Detail card component
const DetailCard: React.FC<{
  data: SelectedPoint;
  onClose: () => void;
  position: { x: number; y: number };
}> = ({ data, onClose, position }) => {
  const getHeartRateStatus = (hr: number) => {
    if (hr < 60) return { status: "Low", color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950" };
    if (hr > 100) return { status: "High", color: "text-red-500", bg: "bg-red-50 dark:bg-red-950" };
    return { status: "Normal", color: "text-green-500", bg: "bg-green-50 dark:bg-green-950" };
  };

  const getSpo2Status = (spo2: number) => {
    if (spo2 < 95) return { status: "Low", color: "text-red-500", bg: "bg-red-50 dark:bg-red-950" };
    if (spo2 >= 98) return { status: "Excellent", color: "text-green-500", bg: "bg-green-50 dark:bg-green-950" };
    return { status: "Normal", color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950" };
  };

  const hrStatus = getHeartRateStatus(data.heartRate);
  const spo2Status = getSpo2Status(data.spo2);

  return (
    <div
      className="absolute z-50 w-80 rounded-lg border bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm shadow-lg animate-in fade-in-0 zoom-in-95"
      style={{
        left: Math.min(position.x, window.innerWidth - 320),
        top: Math.max(position.y - 100, 10),
      }}
    >
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-black dark:text-white">Health Metrics</h3>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0">
            ×
          </Button>
        </div>
        
        <div className="space-y-3">
          <div className="text-sm text-black dark:text-white opacity-60">
            {new Date(data.date).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </div>
          
          <div className={cn("p-3 rounded-lg", hrStatus.bg)}>
            <div className="flex items-center gap-2 mb-1">
              <Heart className="h-4 w-4 text-red-500" />
              <span className="font-medium text-black dark:text-white">Heart Rate</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold text-black dark:text-white">{data.heartRate}</span>
              <span className="text-sm text-black dark:text-white opacity-60">bpm</span>
            </div>
            <div className={cn("text-sm font-medium", hrStatus.color)}>
              {hrStatus.status}
            </div>
          </div>
          
          <div className={cn("p-3 rounded-lg", spo2Status.bg)}>
            <div className="flex items-center gap-2 mb-1">
              <Activity className="h-4 w-4 text-blue-500" />
              <span className="font-medium text-black dark:text-white">SpO2</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold text-black dark:text-white">{data.spo2}</span>
              <span className="text-sm text-black dark:text-white opacity-60">%</span>
            </div>
            <div className={cn("text-sm font-medium", spo2Status.color)}>
              {spo2Status.status}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Functional Health Metrics Chart Component
export interface HealthMetricsChartProps {
  vitalsData: VitalsPoint[];
}

const HealthMetricsChart: React.FC<HealthMetricsChartProps> = ({ vitalsData }) => {
  const [data, setData] = useState<HealthData[]>([]);
  const [selectedMetric, setSelectedMetric] = useState<'both' | 'heartRate' | 'spo2'>('both');
  const [selectedPoint, setSelectedPoint] = useState<SelectedPoint | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [realData, setRealData] = useState<HealthData[]>([]);

  // Convert vitals data to chart format
  useEffect(() => {
    if (!isDemoMode) {
      const chartData: HealthData[] = vitalsData.map((vital) => ({
        date: vital.date || vital.time,
        heartRate: vital.hr,
        spo2: vital.spo2,
        timestamp: new Date(vital.date || vital.time).getTime()
      })).sort((a, b) => a.timestamp - b.timestamp);
      
      setData(chartData);
    }
  }, [vitalsData, isDemoMode]);

  const handleChartClick = (event: any) => {
    if (event && event.activePayload && event.activePayload.length > 0) {
      const payload = event.activePayload[0].payload;
      setSelectedPoint({
        date: payload.date,
        heartRate: payload.heartRate,
        spo2: payload.spo2,
        x: event.chartX || 0,
        y: event.chartY || 0
      });
    }
  };

  const loadDemoData = () => {
    if (isDemoMode) {
      // Switch back to real data
      setData(realData);
      setIsDemoMode(false);
    } else {
      // Save real data and load demo
      setRealData(data);
      
      const demoData: HealthData[] = [];
      const today = new Date();
      
      // Generate 15 sample points over the last 30 days
      for (let i = 0; i < 15; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() - (i * 2));
        
        demoData.push({
          date: date.toISOString().split('T')[0],
          heartRate: Math.floor(Math.random() * 30) + 65, // 65-95 bpm
          spo2: Math.floor(Math.random() * 4) + 96, // 96-99%
          timestamp: date.getTime()
        });
      }
      
      setData(demoData.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
      setIsDemoMode(true);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Indicator */}
      {isDemoMode && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800">
          <svg className="h-4 w-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
            Demo Mode Active - Showing sample data
          </span>
        </div>
      )}
      
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedMetric === 'both' ? 'default' : 'outline'}
            onClick={() => setSelectedMetric('both')}
            className="flex items-center gap-2 text-xs"
            size="sm"
          >
            <Heart className="h-3 w-3" />
            <Activity className="h-3 w-3" />
            Both
          </Button>
          <Button
            variant={selectedMetric === 'heartRate' ? 'default' : 'outline'}
            onClick={() => setSelectedMetric('heartRate')}
            className="flex items-center gap-2 text-xs"
            size="sm"
          >
            <Heart className="h-3 w-3" />
            Heart Rate
          </Button>
          <Button
            variant={selectedMetric === 'spo2' ? 'default' : 'outline'}
            onClick={() => setSelectedMetric('spo2')}
            className="flex items-center gap-2 text-xs"
            size="sm"
          >
            <Activity className="h-3 w-3" />
            SpO2
          </Button>
        </div>
        
        <div className="flex gap-2 items-center">
          {/* Export Button */}
          {data.length > 0 && (
            <Button
              onClick={() => {
                // Export chart data to CSV
                const csvContent = [
                  ['Date', 'Heart Rate (bpm)', 'SpO2 (%)'].join(','),
                  ...data.map(d => [
                    new Date(d.date).toLocaleDateString(),
                    d.heartRate,
                    d.spo2
                  ].join(','))
                ].join('\n');
                
                const blob = new Blob([csvContent], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `health-metrics-${new Date().toISOString().split('T')[0]}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              variant="outline"
              className="flex items-center gap-2 text-xs bg-green-600 hover:bg-green-700 text-white border-green-600"
              size="sm"
              aria-label="Export health data to CSV"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV
            </Button>
          )}
          
          {/* Demo Mode Toggle */}
          <div className="relative group">
            <Button
              variant={isDemoMode ? 'default' : 'outline'}
              onClick={loadDemoData}
              className={`flex items-center gap-2 text-xs ${
                isDemoMode 
                  ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                  : 'border-blue-500 text-blue-600 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-400 dark:hover:bg-blue-950'
              }`}
              size="sm"
              aria-label={isDemoMode ? 'Exit Demo Mode' : 'Enter Demo Mode'}
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              {isDemoMode ? 'Exit Demo' : 'Demo'}
            </Button>
            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-4 py-3 bg-gray-900 dark:bg-gray-700 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl min-w-max">
              <div className="text-sm font-medium mb-1">
                {isDemoMode 
                  ? '🔄 Click to return to your real data' 
                  : '⚡ Preview with sample health data'}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">
                {isDemoMode 
                  ? 'Your real data is safely preserved' 
                  : 'Your real data will be preserved'}
              </div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                <div className="border-[6px] border-transparent border-t-gray-900 dark:border-t-gray-700"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="relative h-80 w-full">
        {data.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-20 h-20 mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <Heart className="w-10 h-10 text-black dark:text-white opacity-50" />
            </div>
            <div className="text-lg font-semibold text-black dark:text-white mb-2">
              No health data yet
            </div>
            <div className="text-sm text-black dark:text-white opacity-60 mb-4">
              Add vitals data below to start tracking your heart rate and SpO2
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 5, right: 5, left: 25, bottom: 5 }}
              onClick={handleChartClick}
            >
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-700" />
              <XAxis 
                dataKey="date" 
                className="fill-gray-600 dark:fill-gray-400"
                tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                fontSize={10}
              />
              <YAxis 
                yAxisId="heartRate"
                orientation="left"
                domain={['dataMin - 10', 'dataMax + 10']}
                className="fill-gray-600 dark:fill-gray-400"
                hide={selectedMetric === 'spo2'}
                fontSize={10}
                width={40}
              />
              <YAxis 
                yAxisId="spo2"
                orientation="right"
                domain={['dataMin - 5', 'dataMax + 2']}
                className="fill-gray-600 dark:fill-gray-400"
                hide={selectedMetric === 'heartRate'}
                fontSize={10}
                width={40}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Reference lines for normal ranges */}
              {(selectedMetric === 'both' || selectedMetric === 'heartRate') && (
                <>
                  <ReferenceLine yAxisId="heartRate" y={60} stroke="#ef4444" strokeDasharray="2 2" />
                  <ReferenceLine yAxisId="heartRate" y={100} stroke="#ef4444" strokeDasharray="2 2" />
                </>
              )}
              
              {(selectedMetric === 'both' || selectedMetric === 'spo2') && (
                <ReferenceLine yAxisId="spo2" y={95} stroke="#3b82f6" strokeDasharray="2 2" />
              )}
              
              {(selectedMetric === 'both' || selectedMetric === 'heartRate') && (
                <Line
                  yAxisId="heartRate"
                  type="monotone"
                dataKey="heartRate"
                name="heartRate"
                stroke="#ef4444"
                strokeWidth={2}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 8, stroke: '#ef4444', strokeWidth: 3, fill: '#ffffff' }}
              />
            )}
            
            {(selectedMetric === 'both' || selectedMetric === 'spo2') && (
              <Line
                yAxisId="spo2"
                type="monotone"
                dataKey="spo2"
                name="spo2"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 8, stroke: '#3b82f6', strokeWidth: 3, fill: '#ffffff' }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
        )}
        
        {/* Detail Card Overlay */}
        {selectedPoint && (
          <DetailCard
            data={selectedPoint}
            onClose={() => setSelectedPoint(null)}
            position={{ x: selectedPoint.x, y: selectedPoint.y }}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 sm:gap-8 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-6 h-0.5 bg-red-500"></div>
          <Heart className="w-3.5 h-3.5 text-red-500" />
          <span className="font-medium text-gray-700 dark:text-gray-300">Heart Rate (60-100 bpm)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-0.5 bg-blue-500"></div>
          <Activity className="w-3.5 h-3.5 text-blue-500" />
          <span className="font-medium text-gray-700 dark:text-gray-300">SpO2 (95%+)</span>
        </div>
      </div>
    </div>
  );
};

export default HealthMetricsChart;
