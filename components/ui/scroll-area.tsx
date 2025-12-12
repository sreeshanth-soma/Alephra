"use client";

import { ReactNode, forwardRef } from "react";

interface ScrollAreaProps {
  children: ReactNode;
  className?: string;
}

export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ children, className }, ref) => (
    <div 
      ref={ref} 
      className={`overflow-auto ${className || ""}`}
      style={{ scrollbarWidth: "thin" }}
    >
      {children}
    </div>
  )
);

ScrollArea.displayName = "ScrollArea";
