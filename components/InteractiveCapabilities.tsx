"use client";

import React from "react";
import { motion } from "framer-motion";

const capabilities = [
  {
    title: "RAG-Powered Medical Search",
    description: "Ask questions in plain language. Get instant answers from your complete medical history.",
    illustration: (
      <svg viewBox="0 0 240 140" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="searchGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <filter id="softShadow1" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="8" floodOpacity="0.15"/>
          </filter>
        </defs>
        
        {/* Search bar - clean pill shape */}
        <rect x="30" y="20" width="180" height="40" rx="20" fill="white" filter="url(#softShadow1)" />
        <circle cx="55" cy="40" r="10" fill="url(#searchGrad1)" />
        <text x="75" y="44" fontSize="8" fill="#000000" fontFamily="system-ui">What does my blood test mean?</text>
        
        {/* Connecting lines - dashed */}
        <line x1="65" y1="60" x2="65" y2="80" stroke="#6366f1" strokeWidth="2" strokeDasharray="4,4" opacity="0.4" />
        <line x1="120" y1="60" x2="120" y2="80" stroke="#818cf8" strokeWidth="2" strokeDasharray="4,4" opacity="0.4" />
        <line x1="175" y1="60" x2="175" y2="80" stroke="#a78bfa" strokeWidth="2" strokeDasharray="4,4" opacity="0.4" />
        
        {/* Document cards - soft rounded */}
        <rect x="40" y="80" width="50" height="45" rx="10" fill="#dbeafe" />
        <rect x="48" y="90" width="34" height="4" rx="2" fill="#3b82f6" opacity="0.5" />
        <rect x="48" y="98" width="28" height="4" rx="2" fill="#3b82f6" opacity="0.3" />
        <rect x="48" y="106" width="32" height="4" rx="2" fill="#3b82f6" opacity="0.5" />
        
        <rect x="95" y="80" width="50" height="45" rx="10" fill="#e0e7ff" />
        <rect x="103" y="90" width="34" height="4" rx="2" fill="#6366f1" opacity="0.5" />
        <rect x="103" y="98" width="30" height="4" rx="2" fill="#6366f1" opacity="0.3" />
        <rect x="103" y="106" width="26" height="4" rx="2" fill="#6366f1" opacity="0.5" />
        
        <rect x="150" y="80" width="50" height="45" rx="10" fill="#ede9fe" />
        <rect x="158" y="90" width="34" height="4" rx="2" fill="#8b5cf6" opacity="0.5" />
        <rect x="158" y="98" width="26" height="4" rx="2" fill="#8b5cf6" opacity="0.3" />
        <rect x="158" y="106" width="30" height="4" rx="2" fill="#8b5cf6" opacity="0.5" />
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
        <defs>
          <linearGradient id="voiceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {/* Center microphone circle */}
        <circle cx="120" cy="55" r="35" fill="#d1fae5" />
        <circle cx="120" cy="55" r="25" fill="url(#voiceGrad)" filter="url(#softGlow)" />
        
        {/* Mic icon */}
        <rect x="114" y="42" width="12" height="20" rx="6" fill="white" />
        <path d="M108 55 Q108 68 120 68 Q132 68 132 55" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
        <line x1="120" y1="68" x2="120" y2="75" stroke="white" strokeWidth="3" strokeLinecap="round" />
        
        {/* Sound waves - animated */}
        <path d="M75 45 Q68 55 75 65" stroke="#10b981" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6">
          <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.5s" repeatCount="indefinite" />
        </path>
        <path d="M60 35 Q50 55 60 75" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.4">
          <animate attributeName="opacity" values="0.2;0.5;0.2" dur="2s" repeatCount="indefinite" />
        </path>
        
        <path d="M165 45 Q172 55 165 65" stroke="#10b981" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6">
          <animate attributeName="opacity" values="0.8;0.3;0.8" dur="1.5s" repeatCount="indefinite" />
        </path>
        <path d="M180 35 Q190 55 180 75" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.4">
          <animate attributeName="opacity" values="0.5;0.2;0.5" dur="2s" repeatCount="indefinite" />
        </path>
        
        {/* Language pills */}
        <rect x="45" y="100" width="35" height="22" rx="11" fill="#ecfdf5" />
        <text x="62.5" y="115" textAnchor="middle" fontSize="10" fill="#059669" fontWeight="600">EN</text>
        
        <rect x="85" y="100" width="35" height="22" rx="11" fill="#ecfdf5" />
        <text x="102.5" y="115" textAnchor="middle" fontSize="10" fill="#059669" fontWeight="600">हिं</text>
        
        <rect x="125" y="100" width="35" height="22" rx="11" fill="#ecfdf5" />
        <text x="142.5" y="115" textAnchor="middle" fontSize="10" fill="#059669" fontWeight="600">తె</text>
        
        <rect x="165" y="100" width="35" height="22" rx="11" fill="#ecfdf5" />
        <text x="182.5" y="115" textAnchor="middle" fontSize="10" fill="#059669" fontWeight="600">+7</text>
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
        <defs>
          <linearGradient id="purpleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <filter id="cardShadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="6" stdDeviation="10" floodOpacity="0.12"/>
          </filter>
        </defs>
        
        {/* Main document */}
        <rect x="60" y="15" width="120" height="100" rx="14" fill="white" filter="url(#cardShadow)" />
        
        {/* Header */}
        <rect x="60" y="15" width="120" height="30" rx="14" fill="#faf5ff" />
        <rect x="60" y="35" width="120" height="10" fill="#faf5ff" />
        <text x="120" y="35" textAnchor="middle" fontSize="11" fill="#7c3aed" fontWeight="600">Blood Report</text>
        
        {/* Scan line animation */}
        <rect x="60" y="45" width="120" height="3" fill="#8b5cf6" opacity="0.3">
          <animate attributeName="y" values="45;105;45" dur="2.5s" repeatCount="indefinite" />
        </rect>
        
        {/* Report rows */}
        <g>
          <rect x="75" y="55" width="70" height="10" rx="5" fill="#f3f4f6" />
          <circle cx="160" cy="60" r="6" fill="#22c55e" />
          <path d="M157 60 L159 62 L163 58" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        
        <g>
          <rect x="75" y="72" width="55" height="10" rx="5" fill="#fef2f2" />
          <circle cx="160" cy="77" r="6" fill="#ef4444">
            <animate attributeName="r" values="6;8;6" dur="1.5s" repeatCount="indefinite" />
          </circle>
          <text x="160" y="80" textAnchor="middle" fontSize="8" fill="white" fontWeight="bold">!</text>
        </g>
        
        <g>
          <rect x="75" y="89" width="65" height="10" rx="5" fill="#fffbeb" />
          <circle cx="160" cy="94" r="6" fill="#f59e0b" />
          <text x="160" y="97" textAnchor="middle" fontSize="8" fill="white" fontWeight="bold">~</text>
        </g>
        
        {/* AI Badge */}
        <circle cx="175" cy="110" r="18" fill="url(#purpleGrad)" filter="url(#cardShadow)" />
        <text x="175" y="114" textAnchor="middle" fontSize="11" fill="white" fontWeight="600">AI</text>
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
        <defs>
          <linearGradient id="indigoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <filter id="nodeShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="3" stdDeviation="5" floodOpacity="0.15"/>
          </filter>
        </defs>
        
        {/* Central document */}
        <rect x="95" y="35" width="50" height="65" rx="10" fill="white" filter="url(#nodeShadow)" />
        <rect x="103" y="48" width="34" height="4" rx="2" fill="#e0e7ff" />
        <rect x="103" y="56" width="28" height="4" rx="2" fill="#e0e7ff" />
        <rect x="103" y="64" width="32" height="4" rx="2" fill="#e0e7ff" />
        <rect x="103" y="72" width="26" height="4" rx="2" fill="#e0e7ff" />
        
        {/* Share center icon */}
        <circle cx="120" cy="67" r="12" fill="url(#indigoGrad)" />
        <circle cx="120" cy="67" r="4" fill="white" />
        
        {/* Connection lines with animated dash */}
        <line x1="108" y1="55" x2="60" y2="35" stroke="#6366f1" strokeWidth="2" strokeDasharray="4,4" opacity="0.5">
          <animate attributeName="stroke-dashoffset" values="0;8" dur="1s" repeatCount="indefinite" />
        </line>
        <line x1="132" y1="55" x2="180" y2="35" stroke="#6366f1" strokeWidth="2" strokeDasharray="4,4" opacity="0.5">
          <animate attributeName="stroke-dashoffset" values="0;8" dur="1s" repeatCount="indefinite" />
        </line>
        <line x1="120" y1="100" x2="120" y2="120" stroke="#6366f1" strokeWidth="2" strokeDasharray="4,4" opacity="0.5">
          <animate attributeName="stroke-dashoffset" values="0;8" dur="1s" repeatCount="indefinite" />
        </line>
        
        {/* User nodes */}
        <circle cx="50" cy="28" r="18" fill="#eef2ff" />
        <circle cx="50" cy="25" r="7" fill="#c7d2fe" />
        <ellipse cx="50" cy="38" rx="10" ry="6" fill="#c7d2fe" />
        
        <circle cx="190" cy="28" r="18" fill="#eef2ff" />
        <circle cx="190" cy="25" r="7" fill="#c7d2fe" />
        <ellipse cx="190" cy="38" rx="10" ry="6" fill="#c7d2fe" />
        
        {/* Hospital icon */}
        <circle cx="120" cy="125" r="14" fill="#eef2ff" />
        <rect x="114" y="118" width="12" height="14" rx="2" fill="#6366f1" />
        <rect x="117" y="121" width="2" height="4" fill="white" />
        <rect x="121" y="121" width="2" height="4" fill="white" />
        <rect x="118" y="127" width="4" height="5" fill="white" />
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
        <defs>
          <linearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id="progressGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
          <filter id="healthShadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.1"/>
          </filter>
        </defs>
        
        {/* Main card - centered */}
        <rect x="50" y="15" width="140" height="105" rx="14" fill="white" filter="url(#healthShadow)" />
        
        {/* Header with trophy */}
        <rect x="50" y="15" width="140" height="32" rx="14" fill="#f0fdf4" />
        <rect x="50" y="37" width="140" height="10" fill="#f0fdf4" />
        <text x="90" y="36" fontSize="11" fill="#166534" fontWeight="600">Health Goals</text>
        <circle cx="165" cy="31" r="12" fill="#fef3c7" />
        <text x="165" y="36" textAnchor="middle" fontSize="12">🏆</text>
        
        {/* Progress bars - properly contained */}
        <text x="62" y="62" fontSize="9" fill="#6b7280">Weight Goal</text>
        <rect x="62" y="67" width="100" height="7" rx="3.5" fill="#e5e7eb" />
        <rect x="62" y="67" width="70" height="7" rx="3.5" fill="url(#progressGrad)" />
        <text x="168" y="73" fontSize="8" fill="#10b981" fontWeight="600">70%</text>
        
        <text x="62" y="90" fontSize="9" fill="#6b7280">Daily Steps</text>
        <rect x="62" y="95" width="100" height="7" rx="3.5" fill="#e5e7eb" />
        <rect x="62" y="95" width="85" height="7" rx="3.5" fill="url(#progressGrad2)" />
        <text x="168" y="101" fontSize="8" fill="#3b82f6" fontWeight="600">85%</text>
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
        <defs>
          <linearGradient id="chartFill" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#fed7aa" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        
        {/* Chart container */}
        <rect x="35" y="15" width="170" height="95" rx="14" fill="white" filter="url(#cardShadow)" />
        
        {/* Grid lines - subtle */}
        <line x1="50" y1="40" x2="190" y2="40" stroke="#f3f4f6" strokeWidth="1" />
        <line x1="50" y1="60" x2="190" y2="60" stroke="#f3f4f6" strokeWidth="1" />
        <line x1="50" y1="80" x2="190" y2="80" stroke="#f3f4f6" strokeWidth="1" />
        
        {/* Area fill */}
        <path d="M55 85 L80 80 L110 70 L140 55 L170 35 L185 30 L185 95 L55 95 Z" fill="url(#chartFill)" />
        
        {/* Trend line */}
        <path d="M55 85 L80 80 L110 70 L140 55 L170 35 L185 30" 
              stroke="url(#lineGrad)" 
              strokeWidth="3" 
              fill="none" 
              strokeLinecap="round" 
              strokeLinejoin="round" />
        
        {/* Data points */}
        <circle cx="55" cy="85" r="5" fill="white" stroke="#22c55e" strokeWidth="2" />
        <circle cx="80" cy="80" r="5" fill="white" stroke="#22c55e" strokeWidth="2" />
        <circle cx="110" cy="70" r="5" fill="white" stroke="#f59e0b" strokeWidth="2" />
        <circle cx="140" cy="55" r="5" fill="white" stroke="#f59e0b" strokeWidth="2" />
        <circle cx="170" cy="35" r="5" fill="white" stroke="#ef4444" strokeWidth="2" />
        <circle cx="185" cy="30" r="6" fill="#ef4444" stroke="white" strokeWidth="2">
          <animate attributeName="r" values="6;8;6" dur="1.5s" repeatCount="indefinite" />
        </circle>
        
        {/* Warning badge */}
        <rect x="150" y="115" width="55" height="22" rx="11" fill="#fef2f2" />
        <circle cx="163" cy="126" r="6" fill="#ef4444" />
        <text x="162" y="129" textAnchor="middle" fontSize="8" fill="white" fontWeight="bold">!</text>
        <text x="185" y="130" fontSize="9" fill="#dc2626" fontWeight="500">Alert</text>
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

  // Color configurations for gradient effects
  const colorConfig: Record<string, { gradient: string; border: string; glow: string; tag: string }> = {
    green: {
      gradient: "from-emerald-500/20 via-teal-500/10 to-cyan-500/20",
      border: "group-hover:border-emerald-500/50",
      glow: "bg-emerald-500/30",
      tag: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    },
    blue: {
      gradient: "from-blue-500/20 via-indigo-500/10 to-violet-500/20",
      border: "group-hover:border-blue-500/50",
      glow: "bg-blue-500/30",
      tag: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    },
    purple: {
      gradient: "from-purple-500/20 via-fuchsia-500/10 to-pink-500/20",
      border: "group-hover:border-purple-500/50",
      glow: "bg-purple-500/30",
      tag: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    },
    indigo: {
      gradient: "from-indigo-500/20 via-purple-500/10 to-blue-500/20",
      border: "group-hover:border-indigo-500/50",
      glow: "bg-indigo-500/30",
      tag: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
    },
    orange: {
      gradient: "from-orange-500/20 via-amber-500/10 to-yellow-500/20",
      border: "group-hover:border-orange-500/50",
      glow: "bg-orange-500/30",
      tag: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
    },
  };

  const config = colorConfig[color] || colorConfig.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="group relative"
    >
      {/* Animated gradient background glow */}
      <div className={`absolute -inset-1 rounded-[28px] bg-gradient-to-r ${config.gradient} opacity-0 group-hover:opacity-100 blur-xl transition-all duration-700`} />
      
      {/* Spotlight effect that follows hover */}
      <motion.div
        className={`absolute -inset-px rounded-[26px] ${config.glow} opacity-0`}
        animate={{
          opacity: isHovered ? 0.15 : 0,
        }}
        transition={{ duration: 0.4 }}
      />

      {/* Main Card */}
      <motion.div
        className={`
          relative h-full overflow-hidden rounded-[24px] 
          bg-white/80 dark:bg-gray-900/80 
          backdrop-blur-xl backdrop-saturate-150
          border border-gray-200/80 dark:border-gray-700/50
          ${config.border}
          transition-all duration-500
        `}
        animate={{
          y: isHovered ? -6 : 0,
        }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{
          boxShadow: isHovered 
            ? "0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.05) inset"
            : "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
        }}
      >
        {/* Inner gradient overlay */}
        <div className={`absolute inset-0 bg-gradient-to-br ${config.gradient} opacity-0 group-hover:opacity-50 transition-opacity duration-500`} />
        
        {/* Noise texture for depth */}
        <div className="absolute inset-0 opacity-[0.015] dark:opacity-[0.03]" 
             style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")" }} 
        />

        {/* Content Container */}
        <div className="relative p-6 sm:p-8">
          {/* Illustration Container with subtle background */}
          <motion.div
            className="w-full h-32 sm:h-36 mb-6 flex items-center justify-center relative"
            animate={{
              scale: isHovered ? 1.03 : 1,
            }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            {/* Subtle radial glow behind illustration */}
            <div className={`absolute inset-0 rounded-2xl bg-gradient-radial ${config.gradient} opacity-30 blur-2xl`} />
            <div className="relative z-10">
              {illustration}
            </div>
          </motion.div>

          {/* Title with gradient on hover */}
          <motion.h3 
            className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-3 leading-snug tracking-tight"
            animate={{
              letterSpacing: isHovered ? "0.01em" : "0em",
            }}
            transition={{ duration: 0.3 }}
          >
            {title}
          </motion.h3>

          {/* Description with better typography */}
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6 leading-relaxed font-light">
            {description}
          </p>

          {/* Premium Tags */}
          <div className="flex flex-wrap gap-2">
            {tags.map((tag, idx) => (
              <motion.span
                key={idx}
                className={`
                  px-3 py-1.5 rounded-full text-xs font-medium 
                  ${config.tag}
                  border backdrop-blur-sm
                  transition-all duration-300
                `}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + idx * 0.1 }}
                whileHover={{ 
                  scale: 1.05,
                  y: -2,
                }}
              >
                {tag}
              </motion.span>
            ))}
          </div>
        </div>

        {/* Bottom accent line */}
        <motion.div 
          className={`absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r ${config.gradient.replace('/20', '/60').replace('/10', '/40')}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: isHovered ? 1 : 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          style={{ transformOrigin: "left" }}
        />
      </motion.div>
    </motion.div>
  );
}
