"use client";

import { useState } from "react";
import { Loader2, Landmark, ExternalLink, ChevronRight, ShieldCheck } from "lucide-react";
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
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <span className="text-orange-600 dark:text-orange-500">🇮🇳</span> 
            Government Health Schemes
          </DialogTitle>
          <DialogDescription>
            Based on your medical report, here are some Indian government schemes you might be eligible for.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden mt-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-40 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
              <p className="text-sm text-muted-foreground">Analyzing report for eligible schemes...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8 text-red-500">
              <p>{error}</p>
              <Button variant="link" onClick={fetchSchemes} className="mt-2">
                Try Again
              </Button>
            </div>
          ) : data ? (
            <ScrollArea className="h-[50vh] pr-4">
              <div className="space-y-6">
                {/* Conditions Section */}
                {data.conditions && data.conditions.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-sm font-medium text-muted-foreground mb-2 uppercase tracking-wider">
                      Identified Conditions
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {data.conditions.map((condition, idx) => (
                        <Badge key={idx} variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 hover:bg-orange-200">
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
                      className="group relative rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg text-slate-900 dark:text-slate-100 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                            {scheme.name}
                          </h3>
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                            {scheme.description}
                          </p>
                          
                          <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/50">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600 dark:text-green-500" />
                            <p className="text-xs text-slate-700 dark:text-slate-300">
                              <span className="font-medium">Eligibility:</span> {scheme.eligibility}
                            </p>
                          </div>
                        </div>
                      </div>

                      {scheme.website && (
                        <div className="mt-4 flex justify-end">
                          <a
                            href={scheme.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center text-xs font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300"
                          >
                            Visit Official Website
                            <ExternalLink className="ml-1 h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {data.schemes.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No specific schemes found for the conditions in this report.</p>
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
