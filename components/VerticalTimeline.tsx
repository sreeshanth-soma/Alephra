"use client";

import React from "react";
import { motion, useScroll, useTransform } from "framer-motion";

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
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.5", "end 0.5"],
  });

  return (
    <div ref={containerRef} className="relative max-w-4xl mx-auto py-20 px-4 md:px-8">
      {/* Timeline container - centered with proper offset */}
      <div className="relative ml-8 md:ml-12">
        {/* Background line */}
        <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-800" />

        {/* Animated progress line with vibrant gradient */}
        <motion.div
          className="absolute left-0 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-500 via-purple-500 to-pink-500"
          style={{
            scaleY: scrollYProgress,
            transformOrigin: "top",
          }}
        />

        {/* Moving circle tracker with glow effect */}
        <motion.div
          className="absolute left-0 -translate-x-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 shadow-lg shadow-purple-500/50 z-10"
          style={{
            top: useTransform(scrollYProgress, [0, 1], ["0%", "100%"]),
          }}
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
              scrollProgress={scrollYProgress}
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
  scrollProgress: any;
}

function TimelineStep({ step, index, totalSteps, scrollProgress }: TimelineStepProps) {
  const ref = React.useRef(null);
  
  // Calculate when this step should be active based on scroll progress
  const stepStart = index / totalSteps;
  const stepEnd = (index + 1) / totalSteps;
  
  const opacity = useTransform(
    scrollProgress,
    [stepStart - 0.2, stepStart, stepEnd, stepEnd + 0.2],
    [0.4, 1, 1, 0.4]
  );

  return (
    <motion.div 
      ref={ref} 
      className="relative pl-10 md:pl-14"
      style={{ opacity }}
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

