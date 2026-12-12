/* eslint-disable react/no-unescaped-entities */
"use client";
import React, { useState, useEffect } from 'react'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button';
import { CornerDownLeft, Loader2, Trash2, FileText, RefreshCw } from 'lucide-react';
import BasicModal from '../ui/modal';
import { Badge } from '../ui/badge';
import Messages from './messages';
import type { UIMessage as Message } from 'ai';
import { prescriptionStorage } from '@/lib/prescription-storage';
import { PlaceholdersAndVanishInput } from '@/components/ui/placeholders-and-vanish-input';
import { useSession } from 'next-auth/react';
import { SignInPromptModal } from '@/components/ui/signin-prompt-modal';
import type { ChatEvent } from '@/app/api/chat/route';

type Props = {
  reportData?: string
  selectedReportId?: string
  allPrescriptions?: any[]
  onChangeReport?: () => void
  onToggleSidebar?: () => void
}

const ChatComponent = ({ reportData, selectedReportId, allPrescriptions, onChangeReport, onToggleSidebar }: Props) => {
  const { data: session } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasReports, setHasReports] = useState<boolean>(false);
  const [showClearModal, setShowClearModal] = useState<boolean>(false);
  const [prescriptionCount, setPrescriptionCount] = useState<number>(0);
  const [showSignInPrompt, setShowSignInPrompt] = useState<boolean>(false);
  const [selectedReportName, setSelectedReportName] = useState<string>("");



  // Load chat history from localStorage on component mount
  useEffect(() => {
    const savedMessages = localStorage.getItem('alephra-chat-messages');
    if (savedMessages) {
      try {
        const parsedMessages = JSON.parse(savedMessages);
        if (Array.isArray(parsedMessages) && parsedMessages.length > 0) {
          setMessages(parsedMessages);
        } else {
          const welcome = { id: crypto.randomUUID(), role: 'assistant', parts: [{ type: 'text', text: 'Hello, how can I help you?' }] } as Message;
          setMessages([welcome]);
        }
      } catch (error) {
        console.error('Error parsing saved messages:', error);
        const welcome = { id: crypto.randomUUID(), role: 'assistant', parts: [{ type: 'text', text: 'Hello, how can I help you?' }] } as Message;
        setMessages([welcome]);
      }
    } else {
      const welcome = { id: crypto.randomUUID(), role: 'assistant', parts: [{ type: 'text', text: 'Hello, how can I help you?' }] } as Message;
      setMessages([welcome]);
    }
  }, []);

  // Save messages to localStorage whenever messages change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('alephra-chat-messages', JSON.stringify(messages));
    }
  }, [messages]);

  // Load all reports when no specific report is provided
  useEffect(() => {
    const loadReports = async () => {
      if (!reportData) {
        // Check if a specific report ID is selected (from props only)
        const effectiveReportId = selectedReportId;
        
        const prescriptionsToUse = allPrescriptions || await prescriptionStorage.getAllPrescriptions();
        const count = await prescriptionStorage.getPrescriptionsCount();
        setPrescriptionCount(count);
        
        if (effectiveReportId) {
          // Load only the selected report
          const selectedReport = prescriptionsToUse.find(p => p.id === effectiveReportId);
          if (selectedReport) {
            setHasReports(true);
            setSelectedReportName(selectedReport.fileName);
            setPrescriptionCount(1); // Show as 1 report loaded
            return;
          }
        }
        
        // No report open: chat uses all of them (the server loads them)
        setHasReports(prescriptionsToUse.length > 0);
        setSelectedReportName("");
      } else {
        // If reportData is provided directly, check if we have a selected report name from props
        if (selectedReportId && allPrescriptions) {
          const selectedReport = allPrescriptions.find(p => p.id === selectedReportId);
          if (selectedReport) {
            setSelectedReportName(selectedReport.fileName);
          }
        } else {
          setSelectedReportName("");
        }
      }
    };
    loadReports();
  }, [reportData, selectedReportId, allPrescriptions]);

  // Preserve chat when a new report is selected
  // (Previously cleared messages on report change.)

  // Sends the conversation and streams the answer into a new assistant message. The server loads the records itself;
  // only the open report's id is sent.
  const askChat = async (conversation: Message[]) => {
    const answerId = crypto.randomUUID();
    const show = (text: string) =>
      setMessages((prev) =>
        prev.some((m) => m.id === answerId)
          ? prev.map((m) => (m.id === answerId ? { ...m, parts: [{ type: 'text', text }] } : m))
          : [...prev, { id: answerId, role: 'assistant', parts: [{ type: 'text', text }] }],
      );
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // The server uses the question and the three exchanges before it.
          messages: conversation
            .map((m) => ({ role: m.role, content: m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('').trim() }))
            .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content)
            .slice(-7),
          selectedReportId: selectedReportId || undefined,
        }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? 'Chat request failed');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffered = '';
      let answer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffered += decoder.decode(value, { stream: true });
        const lines = buffered.split('\n');
        buffered = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as ChatEvent;
          if (event.type === 'text') answer += event.delta;
          else if (event.type === 'replace') answer = event.text;
          else if (event.type === 'error') throw new Error(event.message);
          else continue;
          setIsLoading(false);
          show(answer);
        }
      }
    } catch (err) {
      console.error('Chat error:', err);
      show(err instanceof Error && err.message ? err.message : "Couldn't answer just now. Please try again.");
    }
  };

  // Clear chat function
  const clearChat = () => {
    const welcome = { id: crypto.randomUUID(), role: 'assistant', parts: [{ type: 'text', text: 'Hello, how can I help you?' }] } as Message;
    setMessages([welcome]);
    localStorage.removeItem('alephra-chat-messages');
    setShowClearModal(false);
  };
    
  return (
    <div className="flex-1 h-full max-h-full bg-white dark:bg-black relative flex flex-col rounded-xl border-2 border-black dark:border-white shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,0.1)] overflow-hidden">
      {/* New Prominent Header */}
      <div className="border-b-2 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 p-2 sm:p-4 pl-2 sm:pl-4 rounded-t-lg flex items-center justify-between shrink-0">
        <div className="flex items-center justify-center gap-1.5 sm:gap-3 min-w-0 flex-1 mr-2 sm:mr-4">
          
          {/* Mobile Sidebar Toggle - Integrated into Header */}
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 -ml-1 mr-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="bg-white dark:bg-black border-2 border-neutral-200 dark:border-neutral-700 p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl shrink-0 shadow-sm">
            <FileText className="w-4 h-4 sm:w-6 sm:h-6 text-black dark:text-white" strokeWidth={2} />
          </div>
          <div className="min-w-0 text-center">
            <p className="text-[8px] sm:text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-widest mb-0">
              Current Context
            </p>
            <h3 className="text-xs sm:text-base md:text-lg font-bold text-black dark:text-white leading-tight truncate font-mono">
              {selectedReportName 
                ? selectedReportName
                : reportData || (hasReports && prescriptionCount === 1)
                  ? "Report Loaded"
                  : hasReports
                    ? `All Reports (${prescriptionCount})` 
                    : "No Report Selected"}
            </h3>
          </div>
        </div>
        
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Button 
            variant="outline" 
            onClick={() => {
              if (onChangeReport) {
                onChangeReport();
              } else {
                document.getElementById('report-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }}
            className="h-7 sm:h-9 px-2 sm:px-4 border-2 border-neutral-200 dark:border-neutral-700 bg-white dark:bg-black text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black font-bold font-mono text-[10px] sm:text-xs uppercase tracking-wide shadow-sm hover:shadow-md active:translate-y-[1px] transition-all"
          >
            <RefreshCw className="w-3 h-3 sm:mr-2" />
            <span className="ml-1 sm:ml-0">Change</span>
          </Button>
          
          {messages.length > 0 && (
            <Button
              onClick={() => setShowClearModal(true)}
              size="sm"
              variant="ghost"
              className="h-7 w-7 sm:h-9 sm:w-9 p-0 rounded-lg hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-colors"
              title="Clear chat history"
            >
              <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" strokeWidth={2.5} />
            </Button>
          )}
        </div>
      </div>
      
      <div className="flex-1 px-2 sm:px-6 pt-2 sm:pt-4 pb-2 sm:pb-4 overflow-y-auto min-h-0" style={{ WebkitOverflowScrolling: 'touch' }}>
        <Messages messages={messages} isLoading={isLoading} />
      </div>
      
      <div className="px-2 pb-2 pt-2 sm:px-6 sm:pb-6 sm:pt-4 shrink-0">
        <PlaceholdersAndVanishInput
          placeholders={[
            "What do my lab results mean?",
            "Explain my blood pressure readings",
            "Are there any concerning values?",
            "What should I discuss with my doctor?",
            "Summarize my health status",
            "What lifestyle changes should I make?",
            "Explain my cholesterol levels",
            "What do these test results indicate?"
          ]}
          onChange={(e) => {
            const next = e.target.value;
            setInput(next);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            
            // Check if user is signed in
            if (!session) {
              setShowSignInPrompt(true);
              return;
            }
            
            const msg = input.trim();
            if (!msg) return;
            const nextMessages: Message[] = [...messages, { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text: msg }] }];
            setMessages(nextMessages);
            setInput("");
            setIsLoading(true);
            askChat(nextMessages).finally(() => setIsLoading(false));
          }}
        />
      </div>

      {/* Clear Chat Confirmation Modal */}
      <BasicModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="CLEAR CHAT HISTORY"
      >
        <div className="space-y-4">
          <p className="font-mono text-sm text-gray-600 dark:text-gray-400">
            ARE YOU SURE YOU WANT TO CLEAR ALL CHAT MESSAGES? THIS ACTION CANNOT BE UNDONE.
          </p>
          <div className="flex justify-end space-x-3">
            <Button
              variant="outline"
              onClick={() => setShowClearModal(false)}
              className="border-2 border-black dark:border-white bg-white dark:bg-black text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black font-bold font-mono"
            >
              CANCEL
            </Button>
            <Button
              onClick={clearChat}
              className="bg-red-600 hover:bg-white hover:text-red-600 text-white border-2 border-red-600 font-bold font-mono"
            >
              CLEAR CHAT
            </Button>
          </div>
        </div>
      </BasicModal>

      {/* Sign-in Prompt Modal */}
      <SignInPromptModal 
        isOpen={showSignInPrompt} 
        onClose={() => setShowSignInPrompt(false)} 
      />
    </div>
  )
}

export default ChatComponent