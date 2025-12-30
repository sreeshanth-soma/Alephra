"use client"

import { Home, FileText, LayoutDashboard, Mic } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

const navItems = [
  {
    href: "/",
    icon: Home,
    label: "Home"
  },
  {
    href: "/analysis",
    icon: FileText,
    label: "Analysis"
  },
  {
    href: "/dashboard",
    icon: LayoutDashboard,
    label: "Dashboard"
  },
  {
    href: "/voice",
    icon: Mic,
    label: "Voice"
  }
]

export function MobileBottomNav() {
  const pathname = usePathname()

  return (
    <>
      {/* Spacer to prevent content from being hidden behind fixed nav */}
      <div className="h-24 md:hidden" />
      
      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
        {/* Gradient fade effect at top */}
        <div className="absolute -top-6 left-0 right-0 h-6 bg-gradient-to-t from-white/80 dark:from-black/80 to-transparent pointer-events-none" />
        
        {/* Main nav container */}
        <div className="mx-3 mb-3 rounded-2xl bg-white/70 dark:bg-gray-900/70 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg shadow-black/10 dark:shadow-black/30">
          <div className="flex justify-around items-center h-[68px] px-1 relative">
            {navItems.map((item) => {
              // Fix active state detection for home page
              const isActive = item.href === "/" 
                ? pathname === "/" 
                : pathname === item.href || pathname.startsWith(item.href + "/")
              const Icon = item.icon
              
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center justify-center flex-1 h-full relative py-2",
                    "touch-manipulation select-none",
                    "active:scale-95 transition-transform duration-150"
                  )}
                >
                  <motion.div
                    className="flex flex-col items-center justify-center relative"
                    whileTap={{ scale: 0.9 }}
                  >
                    {/* Background pill for active state */}
                    {isActive && (
                      <motion.div
                        layoutId="bottomNavPill"
                        className="absolute inset-0 -top-1 -bottom-1 -left-3 -right-3 bg-gradient-to-r from-gray-900 to-black dark:from-white dark:to-gray-200 rounded-xl shadow-lg"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 30
                        }}
                      />
                    )}
                    
                    <div className={cn(
                      "relative z-10 p-1.5 transition-all duration-200",
                      isActive 
                        ? "text-white dark:text-black" 
                        : "text-gray-500 dark:text-gray-400"
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className={cn(
                      "relative z-10 text-[10px] mt-0.5 font-semibold transition-colors duration-200",
                      isActive 
                        ? "text-white dark:text-black" 
                        : "text-gray-500 dark:text-gray-400"
                    )}>
                      {item.label}
                    </span>
                  </motion.div>
                </Link>
              )
            })}
          </div>
        </div>
      </nav>
    </>
  )
}
