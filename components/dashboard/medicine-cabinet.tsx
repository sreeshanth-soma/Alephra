"use client";

import React, { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Pill, AlertCircle, CheckCircle2, Search, Clock, ChevronLeft, ChevronRight, User, Stethoscope } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
  prescriptionId?: string;
  doctorName?: string;
}

interface MedicineCabinetProps {
  prescriptions: any[]; // Using any[] for now to match parent structure
  medicineStock: {[key: string]: {status: string, quantity: number}};
  onUpdateStock: (medicineName: string, status: string, quantity: number) => void;
  onAddReminder: (medicine: any) => void;
}

export const MedicineCabinet: React.FC<MedicineCabinetProps> = ({ 
  prescriptions, 
  medicineStock, 
  onUpdateStock,
  onAddReminder
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Flatten prescriptions to get all medicines
  const allMedicines = useMemo(() => {
    const meds: Medicine[] = [];
    prescriptions.forEach(p => {
      p.medicines.forEach((m: any) => {
        meds.push({
          ...m,
          prescriptionId: p.id,
          doctorName: p.doctorName
        });
      });
    });
    return meds;
  }, [prescriptions]);

  // Filter medicines
  const filteredMedicines = allMedicines.filter(med => {
    const matchesSearch = med.name.toLowerCase().includes(searchTerm.toLowerCase());
    const stockStatus = medicineStock[med.name]?.status || 'In Stock';
    
    if (filter === 'low') return matchesSearch && stockStatus === 'Low Stock';
    if (filter === 'out') return matchesSearch && stockStatus === 'Out of Stock';
    return matchesSearch;
  });

  const totalPages = Math.ceil(filteredMedicines.length / itemsPerPage);

  const getStockStatus = (name: string) => medicineStock[name]?.status || 'In Stock';
  
  const getStockConfig = (status: string) => {
    switch (status) {
      case 'Out of Stock': return {
        color: 'text-red-700 dark:text-red-400',
        bg: 'bg-red-50 dark:bg-red-900/10',
        border: 'border-red-200 dark:border-red-900/30',
        indicator: 'bg-red-500',
        icon: AlertCircle
      };
      case 'Low Stock': return {
        color: 'text-amber-700 dark:text-amber-400',
        bg: 'bg-amber-50 dark:bg-amber-900/10',
        border: 'border-amber-200 dark:border-amber-900/30',
        indicator: 'bg-amber-500',
        icon: AlertCircle
      };
      default: return {
        color: 'text-emerald-700 dark:text-emerald-400',
        bg: 'bg-emerald-50 dark:bg-emerald-900/10',
        border: 'border-emerald-200 dark:border-emerald-900/30',
        indicator: 'bg-emerald-500',
        icon: CheckCircle2
      };
    }
  };

  const cycleStockStatus = (medName: string) => {
    const current = medicineStock[medName]?.status || 'In Stock';
    const next = current === 'In Stock' ? 'Low Stock' : current === 'Low Stock' ? 'Out of Stock' : 'In Stock';
    const quantity = next === 'Out of Stock' ? 0 : next === 'Low Stock' ? 5 : 30;
    onUpdateStock(medName, next, quantity);
  };

  if (allMedicines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <div className="w-16 h-16 mb-4 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
          <Pill className="w-8 h-8 text-blue-500" />
        </div>
        <h3 className="text-xl font-semibold text-zinc-900 dark:text-white mb-2">Your Cabinet is Empty</h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm text-center">
          Prescriptions you add will automatically appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search your medicines..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-sm font-medium text-black dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-zinc-500"
          />
        </div>
        
        <div className="flex bg-zinc-100 dark:bg-zinc-800/50 p-1 rounded-lg">
          {(['all', 'low', 'out'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${
                filter === f
                  ? 'bg-white dark:bg-zinc-700 text-black dark:text-white shadow-sm'
                  : 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white'
              }`}
            >
              {f === 'all' ? 'All Items' : f === 'low' ? 'Low Stock' : 'Out of Stock'}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredMedicines.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((med, idx) => {
          const stock = getStockConfig(getStockStatus(med.name));
          const StatusIcon = stock.icon;

          return (
            <motion.div
              key={med.id + idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="group flex flex-col bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden"
            >
              {/* Card Header with Status Strip */}
              <div className="relative p-3 pb-2">
                <div className={`absolute top-0 left-0 w-1 h-full ${stock.indicator}`} />
                
                <div className="flex justify-between items-start mb-1.5 pl-2">
                  <h4 className="font-bold text-base text-zinc-900 dark:text-white truncate pr-2" title={med.name}>
                    {med.name}
                  </h4>
                  <button
                    onClick={() => cycleStockStatus(med.name)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] uppercase font-bold tracking-wider border transition-colors ${stock.bg} ${stock.color} ${stock.border}`}
                  >
                    <StatusIcon className="w-2.5 h-2.5" />
                    {getStockStatus(med.name)}
                  </button>
                </div>

                <div className="flex items-center gap-2 pl-2 mb-2">
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px] bg-zinc-100 dark:bg-zinc-800 text-black dark:text-white border border-zinc-300 dark:border-zinc-600 hover:bg-zinc-200">
                    {med.dosage}
                  </Badge>
                  <span className="text-[10px] text-black dark:text-white">•</span>
                  <span className="text-[10px] font-bold text-black dark:text-white">
                    {med.frequency}
                  </span>
                </div>
              </div>

              {/* Instructions / Doctor Info */}
              <div className="px-3 pl-5 py-2 bg-zinc-50/50 dark:bg-zinc-800/20 border-t border-b border-zinc-100 dark:border-zinc-800/50 min-h-[60px]">
                {med.instructions ? (
                  <p className="text-[10px] italic font-medium text-black dark:text-white line-clamp-2 leading-relaxed">
                    &quot;{med.instructions}&quot;
                  </p>
                ) : (
                  <p className="text-[10px] text-black/60 dark:text-white/60 italic">No specific instructions.</p>
                )}
                
                {med.doctorName && (
                  <div className="flex items-center gap-1 mt-1.5 text-[10px] font-medium text-black dark:text-white">
                    <Stethoscope className="w-3 h-3 text-black dark:text-white" />
                    <span>Dr. {med.doctorName}</span>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="mt-auto p-2 pl-4">
                <button
                  onClick={() => onAddReminder(med)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-200 transition-all group-hover:shadow-sm"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Set Reminder
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-4">
            Page <span className="text-zinc-900 dark:text-white">{currentPage}</span> of {totalPages}
          </div>
          
          <button
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
