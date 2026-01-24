"use client";

import React, { useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface LabTrendsChartProps {
  labData: {
    id: string;
    name: string;
    value: number;
    unit: string;
    date: string;
    normalRange: { min: number; max: number };
    category: string;
  }[];
}

const LabTrendsChart: React.FC<LabTrendsChartProps> = ({ labData }) => {
  const [selectedLabType, setSelectedLabType] = useState('all');

  // Helper to generate trend data for chart
  // This needs to be calculated inside the component or passed as prop
  // Re-implementing the logic likely found in the parent component
  const chartData = React.useMemo(() => {
    // Generate some trend data based on the lab results
    // Group by date
    const dateMap = new Map<string, any>();
    
    // Sort lab data by date
    const sortedLabs = [...labData].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    sortedLabs.forEach(lab => {
      const dateKey = lab.date.split('T')[0];
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, { date: dateKey });
      }
      const entry = dateMap.get(dateKey);
      
      // Map common lab names to keys
      if (lab.name.toLowerCase().includes('hdl')) entry['HDL'] = lab.value;
      else if (lab.name.toLowerCase().includes('ldl')) entry['LDL'] = lab.value;
      else if (lab.name.toLowerCase().includes('triglycerides')) entry['Triglycerides'] = lab.value;
      else if (lab.name.toLowerCase().includes('cholesterol')) entry['Total Cholesterol'] = lab.value;
    });

    return Array.from(dateMap.values());
  }, [labData]);

  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-black dark:text-white">Lab Trends</h4>
        <div className="flex items-center gap-2">
          <div className="text-xs text-black dark:text-white opacity-60">
            {labData.length} results
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => setSelectedLabType('all')}
              className={`px-2 py-1 text-xs rounded-full ${
                selectedLabType === 'all'
                  ? 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300'
                  : 'bg-gray-100 text-black dark:text-white opacity-70 dark:bg-gray-700 dark:text-black dark:text-white opacity-50'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setSelectedLabType('HDL')}
              className={`px-2 py-1 text-xs rounded-full ${
                selectedLabType === 'HDL'
                  ? 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300'
                  : 'bg-gray-100 text-black dark:text-white opacity-70 dark:bg-gray-700 dark:text-black dark:text-white opacity-50'
              }`}
            >
              HDL
            </button>
            <button
              onClick={() => setSelectedLabType('LDL')}
              className={`px-2 py-1 text-xs rounded-full ${
                selectedLabType === 'LDL'
                  ? 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300'
                  : 'bg-gray-100 text-black dark:text-white opacity-70 dark:bg-gray-700 dark:text-black dark:text-white opacity-50'
              }`}
            >
              LDL
            </button>
          </div>
        </div>
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-zinc-700" />
            <XAxis 
              dataKey="date" 
              stroke="#9ca3af" 
              tick={{ fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            />
            <YAxis 
              stroke="#9ca3af" 
              tick={{ fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'white', 
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                fontSize: '12px',
                padding: '8px'
              }}
              labelFormatter={(value) => new Date(value).toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            />
            {selectedLabType === 'all' || selectedLabType === 'HDL' ? (
              <Line 
                type="monotone" 
                dataKey="HDL" 
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: '#3b82f6', strokeWidth: 2 }}
              />
            ) : null}
            {selectedLabType === 'all' || selectedLabType === 'LDL' ? (
              <Line 
                type="monotone" 
                dataKey="LDL" 
                stroke="#ef4444" 
                strokeWidth={2}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: '#ef4444', strokeWidth: 2 }}
              />
            ) : null}
            {selectedLabType === 'all' || selectedLabType === 'Triglycerides' ? (
              <Line 
                type="monotone" 
                dataKey="Triglycerides" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2 }}
              />
            ) : null}
            {selectedLabType === 'all' || selectedLabType === 'Total Cholesterol' ? (
              <Line 
                type="monotone" 
                dataKey="Total Cholesterol" 
                stroke="#8b5cf6" 
                strokeWidth={2}
                dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: '#8b5cf6', strokeWidth: 2 }}
              />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 text-xs text-black dark:text-white opacity-60 text-center">
        Hover over lines to see detailed values • Click filter buttons to view specific lab types
      </div>
    </div>
  );
};

export default LabTrendsChart;
