"use client";

import React from "react";
import { motion } from "framer-motion";

const capabilities = [
  {
    title: "RAG-Powered Medical Search",
    description: "Ask questions in plain language. Get instant answers from your complete medical history.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Search interface with RAG visualization */}
        <defs>
          <linearGradient id="searchGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        
        {/* Search bar */}
        <rect x="30" y="25" width="180" height="35" rx="18" fill="white" stroke="#e5e7eb" strokeWidth="3" className="drop-shadow-lg" />
        <circle cx="55" cy="42.5" r="8" fill="url(#searchGradient)" />
        <text x="75" y="47" fontSize="11" fill="#9ca3af">What does my blood test mean?</text>
        
        {/* RAG retrieval visualization - documents */}
        <g opacity="0.9">
          <rect x="40" y="75" width="50" height="50" rx="8" fill="#dbeafe" className="drop-shadow-md" />
          <rect x="48" y="83" width="34" height="3" rx="1.5" fill="#3b82f6" opacity="0.6" />
          <rect x="48" y="91" width="28" height="3" rx="1.5" fill="#3b82f6" opacity="0.4" />
          <rect x="48" y="99" width="32" height="3" rx="1.5" fill="#3b82f6" opacity="0.6" />
          
          <rect x="95" y="75" width="50" height="50" rx="8" fill="#e0e7ff" className="drop-shadow-md" />
          <rect x="103" y="83" width="34" height="3" rx="1.5" fill="#6366f1" opacity="0.6" />
          <rect x="103" y="91" width="30" height="3" rx="1.5" fill="#6366f1" opacity="0.4" />
          
          <rect x="150" y="75" width="50" height="50" rx="8" fill="#f3e8ff" className="drop-shadow-md" />
          <rect x="158" y="83" width="34" height="3" rx="1.5" fill="#8b5cf6" opacity="0.6" />
          <rect x="158" y="91" width="26" height="3" rx="1.5" fill="#8b5cf6" opacity="0.4" />
        </g>
        
        {/* Connection lines showing RAG */}
        <path d="M 65 60 L 65 75" stroke="#3b82f6" strokeWidth="2" strokeDasharray="3,3" opacity="0.5" />
        <path d="M 120 60 L 120 75" stroke="#6366f1" strokeWidth="2" strokeDasharray="3,3" opacity="0.5" />
        <path d="M 175 60 L 175 75" stroke="#8b5cf6" strokeWidth="2" strokeDasharray="3,3" opacity="0.5" />
      </svg>
    ),
    tags: ["Semantic Search", "Context-Aware", "Cited Sources"],
    color: "blue",
  },
  {
    title: "Multilingual Voice Assistant",
    description: "Talk to Alephra in 10+ languages. Hands-free medical consultations and queries.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Microphone with sound waves */}
        <defs>
          <linearGradient id="micGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        
        {/* Central microphone */}
        <ellipse cx="120" cy="55" rx="20" ry="28" fill="url(#micGradient)" className="drop-shadow-lg" />
        <rect x="110" y="83" width="20" height="8" rx="4" fill="url(#micGradient)" />
        <rect x="115" y="91" width="10" height="20" rx="2" fill="#6b7280" />
        <rect x="105" y="111" width="30" height="4" rx="2" fill="#6b7280" />
        
        {/* Sound waves */}
        <g opacity="0.6">
          <path d="M 80 45 Q 75 55 80 65" stroke="#10b981" strokeWidth="3" fill="none" strokeLinecap="round">
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.5s" repeatCount="indefinite" />
          </path>
          <path d="M 160 45 Q 165 55 160 65" stroke="#10b981" strokeWidth="3" fill="none" strokeLinecap="round">
            <animate attributeName="opacity" values="0.8;0.3;0.8" dur="1.5s" repeatCount="indefinite" />
          </path>
          
          <path d="M 65 35 Q 58 55 65 75" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round">
            <animate attributeName="opacity" values="0.2;0.6;0.2" dur="2s" repeatCount="indefinite" />
          </path>
          <path d="M 175 35 Q 182 55 175 75" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round">
            <animate attributeName="opacity" values="0.6;0.2;0.6" dur="2s" repeatCount="indefinite" />
          </path>
        </g>
        
        {/* Language indicators */}
        <text x="120" y="130" textAnchor="middle" fontSize="10" fill="#6b7280" fontWeight="600">EN • HI • TE • TA • KN</text>
      </svg>
    ),
    tags: ["10+ Languages", "Voice Commands", "Hands-Free"],
    color: "green",
  },
  {
    title: "Intelligent Report Analysis",
    description: "Upload any report. AI extracts values, flags abnormalities, explains in simple terms.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Document being analyzed */}
        <rect x="50" y="15" width="140" height="110" rx="12" fill="white" stroke="#e5e7eb" strokeWidth="3" className="drop-shadow-xl" />
        
        {/* AI scanning beam */}
        <rect x="50" y="50" width="140" height="25" fill="#3b82f6" opacity="0.1">
          <animate attributeName="y" values="15;100;15" dur="3s" repeatCount="indefinite" />
        </rect>
        
        {/* Report content with highlights */}
        <text x="65" y="32" fontSize="10" fontWeight="bold" fill="#1f2937">Blood Test Report</text>
        <line x1="65" y1="36" x2="175" y2="36" stroke="#e5e7eb" strokeWidth="1.5" />
        
        {/* Normal value */}
        <rect x="65" y="45" width="110" height="8" rx="4" fill="#e5e7eb" />
        <circle cx="180" cy="49" r="4" fill="#10b981" />
        
        {/* Highlighted abnormal value */}
        <rect x="65" y="60" width="90" height="8" rx="4" fill="#fee2e2" />
        <circle cx="180" cy="64" r="4" fill="#ef4444">
          <animate attributeName="r" values="4;6;4" dur="1.5s" repeatCount="indefinite" />
        </circle>
        
        {/* Normal value */}
        <rect x="65" y="75" width="100" height="8" rx="4" fill="#e5e7eb" />
        <circle cx="180" cy="79" r="4" fill="#10b981" />
        
        {/* Warning value */}
        <rect x="65" y="90" width="85" height="8" rx="4" fill="#fef3c7" />
        <circle cx="180" cy="94" r="4" fill="#f59e0b">
          <animate attributeName="r" values="4;5.5;4" dur="2s" repeatCount="indefinite" />
        </circle>
        
        {/* AI badge */}
        <circle cx="170" cy="110" r="15" fill="#8b5cf6" className="drop-shadow-md" />
        <text x="170" y="115" textAnchor="middle" fontSize="16" fill="white">🤖</text>
      </svg>
    ),
    tags: ["Auto-Extract", "Flag Abnormalities", "Plain English"],
    color: "purple",
  },
  {
    title: "Report Sharing",
    description: "Share reports securely with doctors or family. Customizable access and expiration.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Share illustration */}
        <defs>
          <linearGradient id="shareGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        
        {/* Central document */}
        <rect x="90" y="30" width="60" height="80" rx="8" fill="white" stroke="#e5e7eb" strokeWidth="3" className="drop-shadow-lg" />
        <rect x="100" y="45" width="40" height="4" rx="2" fill="#d1d5db" />
        <rect x="100" y="55" width="35" height="4" rx="2" fill="#d1d5db" />
        <rect x="100" y="65" width="38" height="4" rx="2" fill="#d1d5db" />
        
        {/* Share arrows */}
        <g opacity="0.8">
          {/* To left */}
          <path d="M 90 70 L 50 50" stroke="url(#shareGradient)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="40" cy="45" r="12" fill="url(#shareGradient)" className="drop-shadow-md" />
          <text x="40" y="50" textAnchor="middle" fontSize="14" fill="white">👨</text>
          
          {/* To right */}
          <path d="M 150 70 L 190 50" stroke="url(#shareGradient)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="200" cy="45" r="12" fill="url(#shareGradient)" className="drop-shadow-md" />
          <text x="200" y="50" textAnchor="middle" fontSize="14" fill="white">👩</text>
          
          {/* To bottom */}
          <path d="M 120 110 L 120 125" stroke="url(#shareGradient)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="120" cy="130" r="12" fill="url(#shareGradient)" className="drop-shadow-md" />
          <text x="120" y="135" textAnchor="middle" fontSize="14" fill="white">🏥</text>
        </g>
        
        {/* Share icon */}
        <circle cx="120" cy="70" r="15" fill="url(#shareGradient)" className="drop-shadow-lg" />
        <text x="120" y="76" textAnchor="middle" fontSize="18" fill="white">🔗</text>
      </svg>
    ),
    tags: ["Secure Links", "Access Control", "Time-Limited"],
    color: "indigo",
  },
  {
    title: "Personal Health Plans",
    description: "Set health goals. Track progress. Get daily reminders to stay motivated.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Health goals dashboard */}
        <defs>
          <linearGradient id="goalGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        
        {/* Main card */}
        <rect x="50" y="25" width="140" height="90" rx="12" fill="white" stroke="#e5e7eb" strokeWidth="3" className="drop-shadow-xl" />
        
        {/* Header */}
        <text x="120" y="45" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#1f2937">Health Goals</text>
        <line x1="65" y1="52" x2="175" y2="52" stroke="#e5e7eb" strokeWidth="2" />
        
        {/* Goal items with progress */}
        {/* Weight goal */}
        <text x="65" y="68" fontSize="10" fill="#6b7280">Weight</text>
        <rect x="65" y="72" width="110" height="6" rx="3" fill="#e5e7eb" />
        <rect x="65" y="72" width="75" height="6" rx="3" fill="url(#goalGradient)" />
        <text x="180" y="77" fontSize="9" fill="#10b981" fontWeight="bold">68%</text>
        
        {/* BP goal */}
        <text x="65" y="92" fontSize="10" fill="#6b7280">Blood Pressure</text>
        <rect x="65" y="96" width="110" height="6" rx="3" fill="#e5e7eb" />
        <rect x="65" y="96" width="90" height="6" rx="3" fill="url(#goalGradient)" />
        <text x="180" y="101" fontSize="9" fill="#10b981" fontWeight="bold">82%</text>
        
        {/* Trophy icon */}
        <circle cx="175" cy="35" r="10" fill="#f59e0b" className="drop-shadow-md" />
        <text x="175" y="40" textAnchor="middle" fontSize="12" fill="white">🏆</text>
      </svg>
    ),
    tags: ["Goal Setting", "Progress Tracking", "Daily Reminders"],
    color: "green",
  },
  {
    title: "Predictive Health Insights",
    description: "Track trends. Get early warnings. AI spots patterns you might miss.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* Chart with trend line */}
        <defs>
          <linearGradient id="chartGradient" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" opacity="0.2" />
            <stop offset="100%" stopColor="#ef4444" opacity="0.6" />
          </linearGradient>
        </defs>
        
        {/* Chart background */}
        <rect x="40" y="20" width="160" height="100" rx="8" fill="white" stroke="#e5e7eb" strokeWidth="2" className="drop-shadow-lg" />
        
        {/* Grid lines */}
        <line x1="40" y1="45" x2="200" y2="45" stroke="#f3f4f6" strokeWidth="1" />
        <line x1="40" y1="70" x2="200" y2="70" stroke="#f3f4f6" strokeWidth="1" />
        <line x1="40" y1="95" x2="200" y2="95" stroke="#f3f4f6" strokeWidth="1" />
        
        {/* Data points and trend line */}
        <circle cx="60" cy="85" r="4" fill="#10b981" />
        <circle cx="90" cy="80" r="4" fill="#10b981" />
        <circle cx="120" cy="70" r="4" fill="#f59e0b" />
        <circle cx="150" cy="55" r="4" fill="#f59e0b" />
        <circle cx="180" cy="40" r="4" fill="#ef4444">
          <animate attributeName="r" values="4;7;4" dur="2s" repeatCount="indefinite" />
        </circle>
        
        {/* Trend line */}
        <path d="M 60 85 L 90 80 L 120 70 L 150 55 L 180 40" 
              stroke="#ef4444" 
              strokeWidth="3" 
              fill="none" 
              strokeLinecap="round" 
              strokeLinejoin="round" />
        
        {/* Area under curve */}
        <path d="M 60 85 L 90 80 L 120 70 L 150 55 L 180 40 L 180 120 L 60 120 Z" 
              fill="url(#chartGradient)" />
        
        {/* Warning badge */}
        <circle cx="190" cy="30" r="12" fill="#ef4444" className="drop-shadow-md" />
        <text x="190" y="35" textAnchor="middle" fontSize="14" fill="white">⚠️</text>
        
        {/* Labels */}
        <text x="120" y="135" textAnchor="middle" fontSize="9" fill="#6b7280" fontWeight="600">Trend Analysis</text>
      </svg>
    ),
    tags: ["Trend Tracking", "Early Warnings", "Pattern Detection"],
    color: "orange",
  },
];

export function InteractiveCapabilities() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 max-w-7xl mx-auto px-4">
      {capabilities.map((capability, index) => (
        <CapabilityCard key={index} {...capability} index={index} />
      ))}
    </div>
  );
}

interface CapabilityCardProps {
  title: string;
  description: string;
  illustration: React.ReactNode;
  tags: string[];
  color: string;
  index: number;
}

function CapabilityCard({
  title,
  description,
  illustration,
  tags,
  color,
  index,
}: CapabilityCardProps) {
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay: index * 0.08, ease: "easeOut" }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="group relative"
    >
      {/* Glow effect on hover */}
      <motion.div
        className={`absolute -inset-0.5 rounded-3xl blur-xl opacity-0 transition-opacity duration-500
          ${color === 'green' ? 'bg-green-400/20' : ''}
          ${color === 'blue' ? 'bg-blue-400/20' : ''}
          ${color === 'purple' ? 'bg-purple-400/20' : ''}
          ${color === 'indigo' ? 'bg-indigo-400/20' : ''}
          ${color === 'orange' ? 'bg-orange-400/20' : ''}
        `}
        animate={{
          opacity: isHovered ? 1 : 0,
        }}
        transition={{ duration: 0.3 }}
      />

      {/* Card */}
      <motion.div
        className="relative h-full bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-gray-800 shadow-sm transition-all duration-300"
        animate={{
          y: isHovered ? -8 : 0,
          boxShadow: isHovered 
            ? "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)"
            : "0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)",
        }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        
        {/* Illustration */}
        <motion.div
          className="w-full h-28 sm:h-32 mb-5 sm:mb-6 flex items-center justify-center"
          animate={{
            scale: isHovered ? 1.05 : 1,
          }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          {illustration}
        </motion.div>

        {/* Title */}
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-2 sm:mb-3 leading-snug">
          {title}
        </h3>

        {/* Description */}
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-4 sm:mb-6 leading-relaxed">
          {description}
        </p>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {tags.map((tag, idx) => (
            <motion.span
              key={idx}
              className={`
                px-2.5 sm:px-3 py-1 rounded-full text-xs font-medium transition-all duration-200
                ${color === 'green' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : ''}
                ${color === 'blue' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : ''}
                ${color === 'purple' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : ''}
                ${color === 'indigo' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' : ''}
                ${color === 'orange' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' : ''}
              `}
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              {tag}
            </motion.span>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
