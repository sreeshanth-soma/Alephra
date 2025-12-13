"use client";

import React, { useState, useRef, useEffect } from 'react';
import { X, Check, Search, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import Image from 'next/image';

interface SelectOption {
  value: string;
  label: string;
  icon?: string | React.ReactNode;
  description?: string;
}

interface FloatingSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  searchable?: boolean;
  className?: string;
}

export function FloatingSelectModal({
  isOpen,
  onClose,
  title,
  options,
  value,
  onChange,
  searchable = true,
  className
}: FloatingSelectModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find(opt => opt.value === value);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
        setSearchTerm('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Focus search input when modal opens
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
        setSearchTerm('');
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Filter options based on search
  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
    option.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    onClose();
    setSearchTerm('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop with subtle gradient */}
          <motion.div
            className="fixed inset-0 z-[99998] bg-gradient-to-br from-black/60 via-black/50 to-black/60 dark:from-black/70 dark:via-black/60 dark:to-black/70 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />

          {/* Modal */}
          <motion.div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4 pointer-events-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'fixed' }}
          >
            <motion.div
              ref={modalRef}
              className={cn(
                "relative w-full max-w-xl overflow-hidden rounded-3xl pointer-events-auto",
                "bg-gradient-to-br from-white via-gray-50 to-white dark:from-zinc-900 dark:via-black dark:to-zinc-900",
                "border border-gray-200/80 dark:border-white/20",
                "shadow-2xl shadow-black/20 dark:shadow-black/50",
                className
              )}
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 350 }}
            >
              {/* Subtle gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-gray-100/50 dark:to-black/30 pointer-events-none" />
              
              {/* Header with gradient */}
              <div className="relative flex items-center justify-between px-6 py-5 border-b border-gray-200/80 dark:border-white/10 bg-gradient-to-r from-transparent via-gray-50/50 to-transparent dark:via-white/5">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 dark:from-indigo-400/20 dark:to-purple-400/20">
                    <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                    {title}
                  </h3>
                </div>
                <button
                  onClick={onClose}
                  className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5 text-gray-600 dark:text-gray-300" strokeWidth={2} />
                </button>
              </div>

              {/* Search Input with enhanced styling */}
              {searchable && options.length > 5 && (
                <div className="relative px-5 py-4 border-b border-gray-200/60 dark:border-white/10 bg-gradient-to-b from-gray-50/50 to-transparent dark:from-white/5 dark:to-transparent">
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search languages..."
                      className="w-full pl-12 pr-4 py-3.5 text-base rounded-2xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 dark:focus:border-indigo-500 transition-all duration-200"
                      aria-label="Search options"
                    />
                  </div>
                </div>
              )}

              {/* Options List with enhanced items */}
              <div className="relative max-h-[26rem] overflow-y-auto px-3 py-3 space-y-1.5">
                {filteredOptions.length > 0 ? (
                  filteredOptions.map((option, index) => (
                    <motion.button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        "w-full px-4 py-4 flex items-center justify-between gap-3 rounded-2xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40",
                        option.value === value 
                          ? "bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/25" 
                          : "bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-gray-900 dark:text-white border border-gray-100 dark:border-white/10 hover:border-gray-200 dark:hover:border-white/20"
                      )}
                      aria-label={`Select ${option.label}`}
                      aria-pressed={option.value === value}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03, duration: 0.2 }}
                    >
                      <div className="flex items-center gap-3 flex-1 text-left">
                        {option.icon && (
                          <div className={cn(
                            "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center",
                            option.value === value 
                              ? "bg-white/20" 
                              : "bg-gradient-to-br from-gray-100 to-gray-50 dark:from-white/10 dark:to-white/5"
                          )}>
                            {typeof option.icon === 'string' ? (
                              <span className="text-2xl">{option.icon}</span>
                            ) : (
                              <div className="w-6 h-6 flex items-center justify-center">
                                {option.icon}
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex flex-col flex-1">
                          <span className={cn(
                            "text-base font-semibold",
                            option.value === value 
                              ? "text-white" 
                              : "text-gray-900 dark:text-white"
                          )}>
                            {option.label}
                          </span>
                          {option.description && (
                            <span className={cn(
                              "text-sm mt-0.5",
                              option.value === value 
                                ? "text-white/75" 
                                : "text-gray-500 dark:text-gray-400"
                            )}>
                              {option.description}
                            </span>
                          )}
                        </div>
                      </div>
                      {option.value === value && (
                        <div className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center">
                          <Check className="w-4 h-4 text-white" strokeWidth={3} />
                        </div>
                      )}
                    </motion.button>
                  ))
                ) : (
                  <div className="px-6 py-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 dark:bg-white/10 flex items-center justify-center">
                      <Search className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                    </div>
                    <div className="text-gray-500 dark:text-gray-400 text-sm font-medium">
                      No options found
                    </div>
                    <div className="text-gray-400 dark:text-gray-500 text-xs mt-1">
                      Try a different search term
                    </div>
                  </div>
                )}
              </div>

              {/* Footer with subtle gradient */}
              <div className="px-5 py-4 border-t border-gray-200/60 dark:border-white/10 bg-gradient-to-t from-gray-50/80 to-transparent dark:from-black/30 dark:to-transparent">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" />
                  <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                    {filteredOptions.length} of {options.length} options available
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
