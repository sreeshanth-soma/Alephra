"use client";

import { useState } from "react";
import { Loader2, Landmark, ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface Scheme {
  name: string;
  description: string;
  eligibility: string;
  website: string | null;
}

interface SchemesResponse {
  conditions: string[];
  schemes: Scheme[];
}

interface SchemesComponentProps {
  reportText: string;
  disabled?: boolean;
}

export function SchemesComponent({ reportText, disabled }: SchemesComponentProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SchemesResponse | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSchemes = async () => {
    if (!reportText) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/schemes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reportText }),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch schemes");
      }

      const result = await response.json();
      setData(result);
    } catch (err) {
      console.error(err);
      setError("Failed to load schemes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && !data && !loading) {
      fetchSchemes();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          className="gap-2 border-orange-500 text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:border-orange-400 dark:text-orange-400 dark:hover:bg-orange-950"
          disabled={disabled}
        >
          <Landmark className="h-4 w-4" />
          Bharat Health Schemes
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[800px] max-h-[85vh] flex flex-col bg-white dark:bg-gray-950">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl font-semibold text-gray-900 dark:text-white">
            <span className="text-orange-600 dark:text-orange-500">🇮🇳</span> 
            Government Health Schemes
          </DialogTitle>
          <DialogDescription className="text-base text-gray-600 dark:text-gray-300">
            Based on your medical report, here are some Indian government schemes you might be eligible for.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden mt-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 space-y-4">
              <Loader2 className="h-10 w-10 animate-spin text-orange-500" />
              <p className="text-lg text-gray-600 dark:text-gray-300">Analyzing report for eligible schemes...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">{error}</p>
              <Button variant="outline" onClick={fetchSchemes}>
                Try Again
              </Button>
            </div>
          ) : data ? (
            <ScrollArea className="h-[60vh] pr-4">
              <div className="space-y-6">
                {/* Conditions Section */}
                {data.conditions && data.conditions.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                      Identified Conditions
                    </h4>
                    <div className="flex flex-wrap gap-3">
                      {data.conditions.map((condition, idx) => (
                        <Badge key={idx} variant="secondary" className="text-base px-4 py-2 bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                          {condition}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Schemes List */}
                <div className="space-y-4">
                  {data.schemes.map((scheme, idx) => (
                    <div 
                      key={idx} 
                      className="p-5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                    >
                      <h3 className="font-semibold text-xl text-gray-900 dark:text-white mb-2">
                        {scheme.name}
                      </h3>
                      <p className="text-base text-gray-600 dark:text-gray-300 leading-relaxed">
                        {scheme.description}
                      </p>
                      
                      <div className="mt-4 flex items-start gap-3 rounded-lg bg-gray-50 dark:bg-gray-800 p-4">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <span className="font-semibold text-base text-gray-900 dark:text-white">Eligibility: </span>
                          <span className="text-base text-gray-700 dark:text-gray-300">{scheme.eligibility}</span>
                        </div>
                      </div>

                      {scheme.website && (
                        <div className="mt-4 flex justify-end">
                          <a
                            href={scheme.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center text-base font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300"
                          >
                            Visit Official Website
                            <ExternalLink className="ml-2 h-4 w-4" />
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {data.schemes.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-lg text-gray-600 dark:text-gray-300">No specific schemes found for the conditions in this report.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
