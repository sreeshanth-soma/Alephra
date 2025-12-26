"use client";

import React, { useState, useRef, useEffect } from 'react';
import { X, Check, Search } from 'lucide-react';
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
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-[99998] bg-black/50 dark:bg-white/10 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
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
                "relative w-full max-w-xl bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg pointer-events-auto",
                className
              )}
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {title}
                </h3>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5 text-gray-600 dark:text-gray-300" strokeWidth={2} />
                </button>
              </div>

              {/* Search Input */}
              {searchable && options.length > 5 && (
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-emerald-600 dark:text-emerald-500" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search options..."
                      className="w-full pl-10 pr-4 py-3 text-base rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-0 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      aria-label="Search options"
                    />
                  </div>
                </div>
              )}

              {/* Options List */}
              <div className="max-h-[28rem] overflow-y-auto">
                {filteredOptions.length > 0 ? (
                  filteredOptions.map((option, index) => (
                    <motion.button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        "w-full px-6 py-4 flex items-center justify-between gap-3 transition-all duration-200 border-b border-gray-100 dark:border-gray-800 last:border-b-0 focus:outline-none focus:ring-2 focus:ring-offset-0 focus:ring-emerald-500",
                        option.value === value 
                          ? "bg-emerald-50 dark:bg-emerald-900/20 text-gray-900 dark:text-gray-100 border-emerald-200 dark:border-emerald-800" 
                          : "hover:bg-gray-50 dark:hover:bg-gray-900/50 text-gray-900 dark:text-gray-100"
                      )}
                      aria-label={`Select ${option.label}`}
                      aria-pressed={option.value === value}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <div className="flex items-center gap-3 flex-1 text-left">
                        {option.icon && (
                          <div className="flex-shrink-0">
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
                            "text-base font-medium",
                            option.value === value 
                              ? "text-emerald-700 dark:text-emerald-400" 
                              : "text-gray-900 dark:text-gray-100"
                          )}>
                            {option.label}
                          </span>
                          {option.description && (
                            <span className={cn(
                              "text-sm mt-1",
                              option.value === value 
                                ? "text-emerald-600 dark:text-emerald-500" 
                                : "text-gray-500 dark:text-gray-400"
                            )}>
                              {option.description}
                            </span>
                          )}
                        </div>
                      </div>
                      {option.value === value && (
                        <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-500 flex-shrink-0" strokeWidth={2} />
                      )}
                    </motion.button>
                  ))
                ) : (
                  <div className="px-6 py-12 text-center">
                    <div className="text-gray-500 dark:text-gray-400 text-sm">
                      No options found
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                <div className="text-sm text-gray-500 dark:text-gray-400 text-center">
                  {filteredOptions.length} of {options.length} options
                </div>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
