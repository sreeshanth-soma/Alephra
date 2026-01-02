"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"

interface BasicModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  size?: "sm" | "md" | "lg" | "xl" | "full" | "upload"
  preventClose?: boolean // When true, prevents closing via outside click, X button, or Escape key
}

const modalSizes = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-xl",
  xl: "max-w-2xl",
  full: "max-w-4xl",
  upload: "max-w-4xl",
}

export default function BasicModal({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
  preventClose = false,
}: BasicModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const modalRef = useRef<HTMLDivElement>(null) as React.RefObject<HTMLDivElement>
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  // Close on outside click (unless preventClose is true)
  useEffect(() => {
    function handlePointerDown(e: MouseEvent | TouchEvent) {
      const target = e.target as Node | null
      if (!isOpen || preventClose) return
      if (modalRef.current && target && !modalRef.current.contains(target)) {
        onClose()
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("touchstart", handlePointerDown)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("touchstart", handlePointerDown)
    }
  }, [isOpen, onClose, preventClose])

  // Close on Escape key press (unless preventClose is true)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !preventClose) onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose, preventClose])

  // Prevent body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [isOpen])

  const content = (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop (black) */}
          <motion.div
            ref={overlayRef}
            className="fixed inset-0 z-40 bg-black/80"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === overlayRef.current) onClose()
            }}
          />

          {/* Modal container */}
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-6 sm:p-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={title ? "basic-modal-title" : undefined}
              className={`${modalSizes[size]} relative mx-auto w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 text-gray-900 dark:text-white shadow-xl flex flex-col ${size === 'upload' ? 'h-[80vh]' : ''}`}
              initial={{ scale: 0.96, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.98, y: 8, opacity: 0, transition: { duration: 0.15 } }}
              transition={{ type: "spring", damping: 24, stiffness: 300 }}
            >
              {/* Header */}
              {title && (
                <div className="p-6 pb-0 flex items-center justify-between gap-2 shrink-0">
                  <h3 id="basic-modal-title" className="text-xl font-semibold leading-6">
                    {title}
                  </h3>
                  <button
                    onClick={onClose}
                    disabled={preventClose}
                    className={`text-gray-400 transition-colors ${preventClose ? 'opacity-30 cursor-not-allowed' : 'hover:text-gray-600 dark:hover:text-gray-300'}`}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              )}

              {/* Content - Scrollable */}
              <div className={`relative px-6 pb-6 ${title ? 'pt-4' : 'pt-6'} ${size === 'upload' ? 'flex-1 overflow-y-auto' : ''}`}>{children}</div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )

  if (!mounted) return null
  const target = typeof window !== 'undefined' ? document.body : null
  return target ? createPortal(content, target) : null
}
