"use client";
import React, { useRef, useState, useEffect } from "react";
import { motion, MotionValue, useMotionValue, useSpring } from "framer-motion";

export const ContainerScroll = ({
  titleComponent,
  children,
}: {
  titleComponent: string | React.ReactNode;
  children: React.ReactNode;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const scrollProgress = useMotionValue(0);
  
  // Smooth the raw scroll progress to reduce jitter
  const smoothProgress = useSpring(scrollProgress, { stiffness: 100, damping: 30, mass: 0.2 });

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
    };
  }, []);

  useEffect(() => {
    let rafId: number;
    
    const handleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      
      rafId = requestAnimationFrame(() => {
        if (!containerRef.current) return;
        
        const rect = containerRef.current.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        
        // Calculate progress: 0 when container enters, 1 when it leaves
        const totalDistance = rect.height + windowHeight;
        const traveled = windowHeight - rect.top;
        const rawProgress = traveled / totalDistance;
        
        // Clamp between 0 and 1
        const clampedProgress = Math.max(0, Math.min(1, rawProgress));
        scrollProgress.set(clampedProgress);
      });
    };

    handleScroll();
    
    window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    document.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll, { capture: true });
      document.removeEventListener("scroll", handleScroll, { capture: true });
      window.removeEventListener("resize", handleScroll);
    };
  }, [scrollProgress]);

  const scaleDimensions = () => {
    return isMobile ? [0.7, 0.9] : [1.05, 1];
  };

  // Create transforms based on progress
  const [rotate, setRotate] = useState(20);
  const [scale, setScale] = useState(isMobile ? 0.7 : 1.05);
  const [translate, setTranslate] = useState(0);

  useEffect(() => {
    const unsubscribe = smoothProgress.on("change", (v) => {
      // Map progress to values
      setRotate(20 - v * 20); // 20 -> 0
      const [scaleStart, scaleEnd] = isMobile ? [0.7, 0.9] : [1.05, 1];
      setScale(scaleStart + v * (scaleEnd - scaleStart));
      setTranslate(v * -100); // 0 -> -100
    });
    return () => unsubscribe();
  }, [smoothProgress, isMobile]);

  return (
    <div
      className="h-[60rem] md:h-[80rem] flex items-center justify-center relative p-2 md:p-20"
      ref={containerRef}
      style={{ position: 'relative' }}
    >
      <div
        className="py-10 md:py-40 w-full relative"
        style={{ perspective: "1000px" }}
      >
        <Header translate={translate} titleComponent={titleComponent} />
        <Card rotate={rotate} scale={scale}>
          {children}
        </Card>
      </div>
    </div>
  );
};

export const Header = ({ translate, titleComponent }: { translate: number; titleComponent: React.ReactNode }) => {
  return (
    <motion.div
      animate={{ translateY: translate }}
      transition={{ duration: 0.1, ease: "linear" }}
      className="div max-w-5xl mx-auto text-center"
    >
      {titleComponent}
    </motion.div>
  );
};

export const Card = ({
  rotate,
  scale,
  children,
}: {
  rotate: number;
  scale: number;
  children: React.ReactNode;
}) => {
  return (
    <motion.div
      animate={{
        rotateX: rotate,
        scale,
      }}
      transition={{ duration: 0.1, ease: "linear" }}
      style={{
        boxShadow:
          "0 0 #0000004d, 0 9px 20px #0000004a, 0 37px 37px #00000042, 0 84px 50px #00000026, 0 149px 60px #0000000a, 0 233px 65px #00000003",
        willChange: "transform",
        transform: "translateZ(0)"
      }}
      className="max-w-5xl -mt-12 mx-auto h-[30rem] md:h-[40rem] w-full border-4 border-[#6C6C6C] p-2 md:p-6 bg-[#222222] rounded-[30px] shadow-2xl"
    >
      <div className=" h-full w-full  overflow-hidden rounded-2xl bg-gray-100 dark:bg-zinc-900 md:rounded-2xl md:p-4 will-change-transform ">
        {children}
      </div>
    </motion.div>
  );
};
