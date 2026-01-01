"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";

const steps = [
  {
    label: "STEP 1",
    title: "Upload Report",
    description: "Upload your medical reports - blood tests, scans, or prescriptions. Our AI securely processes and extracts all key information.",
  },
  {
    label: "STEP 2",
    title: "AI Analysis",
    description: "Advanced AI analyzes your reports, flags abnormalities, identifies trends, and compares values against medical standards.",
  },
  {
    label: "STEP 3",
    title: "Get Insights",
    description: "Receive personalized health insights, recommendations, and early warnings. Ask questions and get answers in plain language.",
  },
];

export function VerticalTimeline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId: number;
    
    const handleScroll = () => {
      // Cancel any pending animation frame
      if (rafId) cancelAnimationFrame(rafId);
      
      rafId = requestAnimationFrame(() => {
        if (!containerRef.current) return;
        
        const rect = containerRef.current.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        
        // Calculate progress: 0 when top of container hits bottom of viewport
        // 1 when bottom of container hits top of viewport
        const totalDistance = rect.height + windowHeight;
        const traveled = windowHeight - rect.top;
        const rawProgress = traveled / totalDistance;
        
        // Clamp between 0 and 1
        const clampedProgress = Math.max(0, Math.min(1, rawProgress));
        setProgress(clampedProgress);
      });
    };

    // Initial calculation
    handleScroll();
    
    // Listen to scroll on multiple targets
    window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    document.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    
    // Also use IntersectionObserver as a backup trigger
    const observer = new IntersectionObserver(
      () => handleScroll(),
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }
    );
    
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll, { capture: true });
      document.removeEventListener("scroll", handleScroll, { capture: true });
      window.removeEventListener("resize", handleScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative max-w-4xl mx-auto py-20 px-4 md:px-8">
      {/* Timeline container - centered with proper offset */}
      <div className="relative ml-8 md:ml-12">
        {/* Background line */}
        <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-800" />

        {/* Animated progress line with vibrant gradient */}
        <motion.div
          className="absolute left-0 top-0 w-0.5 bg-gradient-to-b from-blue-500 via-purple-500 to-pink-500"
          animate={{ height: `${progress * 100}%` }}
          transition={{ duration: 0.1, ease: "linear" }}
        />

        {/* Moving circle tracker with glow effect */}
        <motion.div
          className="absolute left-0 -translate-x-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 shadow-lg shadow-purple-500/50 z-10"
          animate={{ top: `${progress * 100}%` }}
          transition={{ duration: 0.1, ease: "linear" }}
        >
          {/* Inner white dot for contrast */}
          <div className="absolute inset-1 rounded-full bg-white dark:bg-gray-900" />
        </motion.div>

        {/* Steps */}
        <div className="space-y-24 md:space-y-32">
          {steps.map((step, index) => (
            <TimelineStep 
              key={index} 
              step={step} 
              index={index}
              totalSteps={steps.length}
              progress={progress}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface TimelineStepProps {
  step: {
    label: string;
    title: string;
    description: string;
  };
  index: number;
  totalSteps: number;
  progress: number;
}

function TimelineStep({ step, index, totalSteps, progress }: TimelineStepProps) {
  // Calculate when this step should be active based on scroll progress
  const stepStart = index / totalSteps;
  const stepEnd = (index + 1) / totalSteps;
  
  // Calculate opacity based on progress
  let opacity = 0.4;
  if (progress >= stepStart - 0.2 && progress <= stepEnd + 0.2) {
    if (progress < stepStart) {
      opacity = 0.4 + (progress - (stepStart - 0.2)) / 0.2 * 0.6;
    } else if (progress > stepEnd) {
      opacity = 1 - (progress - stepEnd) / 0.2 * 0.6;
    } else {
      opacity = 1;
    }
  }

  return (
    <motion.div 
      className="relative pl-10 md:pl-14"
      animate={{ opacity }}
      transition={{ duration: 0.15 }}
    >
      {/* Content */}
      <div>
        {/* Label with gradient text */}
        <p className="text-sm font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent mb-3 tracking-wider uppercase">
          {step.label}
        </p>

        {/* Title */}
        <h3 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white mb-4 leading-tight">
          {step.title}
        </h3>

        {/* Description */}
        <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          {step.description}
        </p>
      </div>
    </motion.div>
  );
}