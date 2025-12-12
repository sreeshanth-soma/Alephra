"use client";

import { ReactNode, useEffect, HTMLAttributes, forwardRef } from "react";
import BasicModal from "@/components/ui/modal";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>
      {children}
    </DialogContext.Provider>
  );
}

import { createContext, useContext } from "react";

interface DialogContextType {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DialogContext = createContext<DialogContextType | null>(null);

function useDialogContext() {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("Dialog components must be used within a Dialog");
  }
  return context;
}

interface DialogTriggerProps {
  children: ReactNode;
  asChild?: boolean;
}

export function DialogTrigger({ children, asChild }: DialogTriggerProps) {
  const { onOpenChange } = useDialogContext();
  
  if (asChild) {
    // Clone child and add onClick
    return (
      <span onClick={() => onOpenChange(true)} style={{ display: "contents" }}>
        {children}
      </span>
    );
  }
  
  return (
    <button onClick={() => onOpenChange(true)}>
      {children}
    </button>
  );
}

interface DialogContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
  ({ children, className, ...props }, ref) => {
    const { open, onOpenChange } = useDialogContext();
    
    if (!open) return null;
    
    return (
      <BasicModal isOpen={open} onClose={() => onOpenChange(false)} size="lg">
        <div ref={ref} className={className} {...props}>
          {children}
        </div>
      </BasicModal>
    );
  }
);

DialogContent.displayName = "DialogContent";

interface DialogHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export const DialogHeader = forwardRef<HTMLDivElement, DialogHeaderProps>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={`mb-4 ${className || ""}`} {...props}>
      {children}
    </div>
  )
);

DialogHeader.displayName = "DialogHeader";

interface DialogTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
}

export const DialogTitle = forwardRef<HTMLHeadingElement, DialogTitleProps>(
  ({ children, className, ...props }, ref) => (
    <h2 ref={ref} className={`text-xl font-semibold ${className || ""}`} {...props}>
      {children}
    </h2>
  )
);

DialogTitle.displayName = "DialogTitle";

interface DialogDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
}

export const DialogDescription = forwardRef<HTMLParagraphElement, DialogDescriptionProps>(
  ({ children, className, ...props }, ref) => (
    <p ref={ref} className={`text-sm text-muted-foreground ${className || ""}`} {...props}>
      {children}
    </p>
  )
);

DialogDescription.displayName = "DialogDescription";
