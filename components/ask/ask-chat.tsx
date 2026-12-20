"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, Mic, Square, Trash2, Upload, X } from "lucide-react";
import type { ChatEvent } from "@/app/api/chat/route";
import { formatDate, plural } from "@/lib/reports/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AnswerText } from "./answer-text";
import { LANGUAGES, VOICES, useVoice } from "./use-voice";

export type AskReport = { id: string; title: string; date: string; facility: string };

type Turn = { id: string; role: "user" | "assistant"; text: string; error?: boolean };

// The conversation stays in this browser, in the format the old chat page saved, so it carries over.
const STORAGE_KEY = "alephra-chat-messages";
const OLD_GREETING = "Hello, how can I help you?";
const FAILED = "Couldn't answer just now. Please try again.";
/** Shorter spoken questions are put in the box to check, rather than sent: they are often a misheard word or two. */
const SEND_SPOKEN_FROM = 12;

const newId = () => crypto.randomUUID();

function textOf(m: { parts?: unknown; content?: unknown }): string {
  const text = Array.isArray(m.parts)
    ? m.parts.map((p: { type?: string; text?: string }) => (p?.type === "text" ? (p.text ?? "") : "")).join("")
    : String(m.content ?? "");
  // A very old API saved some answers as JSON with the answer in "text".
  if (text.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed?.text === "string") return parsed.text;
    } catch {}
  }
  return text;
}

function loadTurns(): Turn[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved
      .map((m): Turn => ({
        id: String(m?.id ?? newId()),
        role: m?.role === "user" ? "user" : "assistant",
        text: textOf(m ?? {}),
        error: !!m?.metadata?.error,
      }))
      .filter((t) => t.text.trim() && !(t.role === "assistant" && t.text === OLD_GREETING));
  } catch {
    return [];
  }
}

function saveTurns(turns: Turn[]) {
  try {
    if (!turns.length) localStorage.removeItem(STORAGE_KEY);
    else
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(
          turns.map((t) => ({ id: t.id, role: t.role, parts: [{ type: "text", text: t.text }], ...(t.error ? { metadata: { error: true } } : {}) })),
        ),
      );
  } catch {}
}

/** What the server reads: the question and the three exchanges before it, without failed answers. */
const history = (turns: Turn[]) =>
  turns
    .filter((t) => !t.error && t.text.trim())
    .map((t) => ({ role: t.role, content: t.text.trim().slice(0, 8000) }))
    .slice(-7);

export function AskChat({
  reports,
  initialReportId,
  suggestions,
  openVoice,
  initialQuestion = "",
}: {
  reports: AskReport[];
  initialReportId: string;
  suggestions: string[];
  openVoice: boolean;
  /** A question to ask once on arrival (from a link such as a test page's "Ask about it"). */
  initialQuestion?: string;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [scope, setScope] = useState(initialReportId);
  const [voiceOpen, setVoiceOpen] = useState(openVoice);

  const busyRef = useRef(false);
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTurns(loadTurns());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) saveTurns(turns);
  }, [turns, loaded]);

  // Ask the question the link brought, once, and take it out of the address so a reload doesn't ask it again.
  const askedOnArrival = useRef(false);
  useEffect(() => {
    if (!loaded || !initialQuestion || askedOnArrival.current) return;
    askedOnArrival.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
    ask(initialQuestion);
    // ask reads its state through refs; this runs once, after the saved conversation has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // Follow the answer as it arrives, unless the user scrolled up to read.
  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [turns, busy]);

  // The box grows with the question, up to its max height.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  const put = useCallback((turn: Turn) => {
    setTurns((prev) => (prev.some((t) => t.id === turn.id) ? prev.map((t) => (t.id === turn.id ? turn : t)) : [...prev, turn]));
  }, []);

  const voice = useVoice({
    onHeard: (text) => setInput(text),
    onTranscript: (text, language) => {
      if (text.length >= SEND_SPOKEN_FROM) ask(text, language);
      else {
        setInput(text);
        box.current?.focus();
      }
    },
  });

  async function ask(question: string, spokenIn?: string) {
    const q = question.trim();
    if (!q || busyRef.current) return;
    const asked = [...turnsRef.current, { id: newId(), role: "user" as const, text: q }];
    setTurns(asked);
    setInput("");
    busyRef.current = true;
    setBusy(true);
    stick.current = true;
    voice.stopSpeaking();

    const controller = new AbortController();
    abort.current = controller;
    const answerId = newId();
    const body = { messages: history(asked), selectedReportId: scope || undefined };
    try {
      if (spokenIn) {
        // Spoken questions get a short spoken answer in the language they were asked in.
        const res = await fetch("/api/voice/respond", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, language: spokenIn }),
          signal: controller.signal,
        });
        const result = await res.json().catch(() => null);
        if (!res.ok || !result?.text) throw new Error(result?.error?.message ?? FAILED);
        put({ id: answerId, role: "assistant", text: result.text });
        voice.speak(result.text, spokenIn);
      } else {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const err = await res.json().catch(() => null);
          throw new Error(err?.error?.message ?? FAILED);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffered = "";
        let answer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffered += decoder.decode(value, { stream: true });
          const lines = buffered.split("\n");
          buffered = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const event = JSON.parse(line) as ChatEvent;
            if (event.type === "text") answer += event.delta;
            else if (event.type === "replace") answer = event.text;
            else if (event.type === "error") throw new Error(event.message);
            else continue;
            put({ id: answerId, role: "assistant", text: answer });
          }
        }
      }
    } catch (e) {
      // Stopped by the user: keep whatever part of the answer arrived.
      if (!controller.signal.aborted) put({ id: answerId, role: "assistant", text: e instanceof Error && e.message ? e.message : FAILED, error: true });
    } finally {
      abort.current = null;
      busyRef.current = false;
      setBusy(false);
    }
  }

  function chooseScope(id: string) {
    setScope(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("reportId", id);
    else url.searchParams.delete("reportId");
    url.searchParams.delete("voice");
    window.history.replaceState(null, "", url);
  }

  function clear() {
    abort.current?.abort();
    voice.stopSpeaking();
    setTurns([]);
  }

  function micPressed() {
    setVoiceOpen(true);
    if (voice.state === "listening") voice.stop();
    else voice.start();
  }

  const answering = busy && turns.at(-1)?.role === "user";
  const report = reports.find((r) => r.id === scope);

  return (
    <div className="flex h-[calc(100dvh-152px)] flex-col lg:h-[calc(100dvh-var(--bar))]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-8 sm:py-5 lg:px-11">
        <h1 className="sr-only font-serif text-[28px] font-normal leading-none tracking-[-0.015em] sm:not-sr-only">Ask</h1>
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <ScopePicker reports={reports} scope={scope} onChange={chooseScope} />
          {turns.length > 0 && <ClearConversation onClear={clear} />}
        </div>
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-7 lg:px-11"
      >
        <div className="mx-auto max-w-[700px]">
          {loaded && turns.length === 0 && (
            <Welcome
              reportCount={reports.length}
              suggestions={report ? ["What does this report show?", "Is anything in this report outside the range?"] : suggestions}
              onAsk={(q) => ask(q)}
              scoped={!!report}
            />
          )}
          {turns.map((t) =>
            t.role === "user" ? (
              <p
                key={t.id}
                className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-[12px_12px_4px_12px] border bg-card px-3.5 py-2.5 text-[15px] sm:max-w-[78%]"
              >
                {t.text}
              </p>
            ) : (
              <div key={t.id} className="mb-7 mt-5">
                <p className="mb-1.5 text-[12.5px] font-medium text-muted-foreground">Alephra</p>
                {t.error ? <p className="text-[15px]">{t.text}</p> : <AnswerText text={t.text} />}
              </div>
            ),
          )}
          <p role="status" className={cn("mb-7 mt-5 text-sm text-muted-foreground", !answering && "sr-only")}>
            {answering ? "Reading your records" : ""}
          </p>
        </div>
      </div>

      <div className="border-t bg-background px-3 pb-3 pt-3 sm:px-8 sm:pb-4 lg:px-11">
        <div className="mx-auto max-w-[700px]">
          {voiceOpen && (
            <VoiceBar
              voice={voice}
              onClose={() => {
                voice.cancel();
                voice.stopSpeaking();
                setVoiceOpen(false);
              }}
            />
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex items-end gap-2 rounded-xl border border-line-strong bg-card p-2 pl-3.5 focus-within:border-muted-foreground"
          >
            <label htmlFor="ask-box" className="sr-only">
              Your question
            </label>
            <textarea
              id="ask-box"
              ref={box}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              placeholder={report ? "Ask about this report" : "Ask about your records"}
              className="max-h-40 min-h-[28px] flex-1 resize-none self-center bg-transparent py-1.5 text-[15px] leading-6 outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={micPressed}
              disabled={busy || voice.state === "transcribing"}
              aria-pressed={voice.state === "listening"}
              aria-label={voice.state === "listening" ? "Finish speaking" : "Ask by voice"}
              className={cn(
                "grid h-11 w-11 flex-none place-items-center rounded-[9px] border border-line-strong bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-10 sm:w-10",
                voice.state === "listening" && "border-primary bg-primary text-primary-foreground",
              )}
            >
              <Mic className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
            </button>
            {busy ? (
              <button
                type="button"
                onClick={() => abort.current?.abort()}
                aria-label="Stop answering"
                className="grid h-11 w-11 flex-none place-items-center rounded-[9px] border border-line-strong bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-10"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send"
                className="grid h-11 w-11 flex-none place-items-center rounded-[9px] bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-40 sm:h-10 sm:w-10"
              >
                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
              </button>
            )}
          </form>
          <p className="mt-2 text-center text-[12.5px] text-muted-foreground">
            Answers come only from your records. Not medical advice. In an emergency, call 112.
          </p>
        </div>
      </div>
    </div>
  );
}

function Welcome({ reportCount, suggestions, onAsk, scoped }: { reportCount: number; suggestions: string[]; onAsk: (q: string) => void; scoped: boolean }) {
  if (!reportCount)
    return (
      <div className="pt-2 sm:pt-4">
        <h2 className="text-lg font-medium">Ask about your records</h2>
        <p className="mt-2 max-w-[60ch] text-[15px] text-muted-foreground">
          You haven&apos;t uploaded a report yet. Upload one, and you can ask about its results here.
        </p>
        <Button asChild className="mt-5 gap-2">
          <Link href="/reports/upload">
            <Upload className="h-4 w-4" aria-hidden />
            Upload a report
          </Link>
        </Button>
      </div>
    );
  return (
    <div className="pt-2 sm:pt-4">
      <h2 className="text-lg font-medium">{scoped ? "Ask about this report" : "Ask about your records"}</h2>
      <p className="mt-2 max-w-[60ch] text-[15px] text-muted-foreground">
        Answers use your {plural(reportCount, "report")} and any values you&apos;ve entered, and give each value with its
        date. Type a question, or tap the microphone to speak in English, Hindi or eight other Indian languages.
      </p>
      {suggestions.length > 0 && (
        <div className="mt-5 flex flex-col items-start gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onAsk(s)}
              className="rounded-lg border border-line-strong bg-card px-3.5 py-2.5 text-left text-sm hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ScopePicker({ reports, scope, onChange }: { reports: AskReport[]; scope: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = reports.find((r) => r.id === scope);
  const words = query.trim().toLowerCase();
  const shown = words
    ? reports.filter((r) => `${r.title} ${r.facility} ${formatDate(r.date)}`.toLowerCase().includes(words))
    : reports;

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };
  const row =
    "flex w-full flex-col items-start rounded-lg px-3 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:bg-accent";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery("");
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-11 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-line-strong bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:max-w-[420px] sm:flex-none"
        >
          <span className="truncate">
            {current ? `${current.title}, ${formatDate(current.date)}` : `All your records, ${plural(reports.length, "report")}`}
          </span>
          <span className="flex-none text-muted-foreground">Change</span>
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>What to ask about</DialogTitle>
          <DialogDescription>
            Answers always draw on all your records. Choose a report to ask about it as &ldquo;this report&rdquo;.
          </DialogDescription>
        </DialogHeader>
        {reports.length > 8 && (
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a report" aria-label="Find a report" />
        )}
        <ul className="-mx-2 max-h-[50vh] overflow-y-auto">
          {!words && (
            <li>
              <button type="button" className={row} aria-current={!scope} onClick={() => pick("")}>
                <span className="text-sm font-medium">All your records</span>
                <span className="text-[13px] text-muted-foreground">{plural(reports.length, "report")}</span>
              </button>
            </li>
          )}
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" className={row} aria-current={r.id === scope} onClick={() => pick(r.id)}>
                <span className="text-sm font-medium">{r.title}</span>
                <span className="text-[13px] text-muted-foreground">
                  {formatDate(r.date)}
                  {r.facility ? `, ${r.facility}` : ""}
                </span>
              </button>
            </li>
          ))}
          {words && !shown.length && <li className="px-3 py-2.5 text-sm text-muted-foreground">No report matches.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function ClearConversation({ onClear }: { onClear: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="flex-none gap-2 px-3 sm:h-9" aria-label="Clear conversation">
          <Trash2 className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Clear</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear this conversation?</DialogTitle>
          <DialogDescription>
            Your questions and the answers are removed from this browser. Your reports and records aren&apos;t changed.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button type="button" onClick={onClear}>
              Clear conversation
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VoiceBar({ voice, onClose }: { voice: ReturnType<typeof useVoice>; onClose: () => void }) {
  const { settings, setSettings, state, recording, error } = voice;
  const select =
    "h-9 rounded-md border border-line-strong bg-card px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const status =
    state === "listening"
      ? recording
        ? "Recording. Tap the microphone when you're done."
        : "Listening"
      : state === "transcribing"
        ? "Writing down your question"
        : state === "speaking"
          ? "Reading the answer aloud"
          : error;

  return (
    <div className="mb-2 rounded-[10px] border bg-card px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Speak in</span>
          <select
            className={select}
            value={settings.language}
            onChange={(e) => {
              // A question already being heard was in the old language.
              if (state === "listening") voice.cancel();
              setSettings({ language: e.target.value });
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Voice</span>
          <select className={select} value={settings.speaker} onChange={(e) => setSettings({ speaker: e.target.value })}>
            {VOICES.map((v) => (
              <option key={v.code} value={v.code}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-9 items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[hsl(var(--primary))]"
            checked={settings.readAloud}
            onChange={(e) => {
              if (!e.target.checked) voice.stopSpeaking();
              setSettings({ readAloud: e.target.checked });
            }}
          />
          Read answers aloud
        </label>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice options"
          className="ml-auto grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div className={cn("flex items-center justify-between gap-3", status && "mt-2 border-t pt-2")} aria-live="polite">
        <p className={cn(state === "idle" && error ? "text-foreground" : "text-muted-foreground")}>{status}</p>
        {state === "speaking" && (
          <Button type="button" size="sm" variant="outline" onClick={voice.stopSpeaking}>
            Stop reading
          </Button>
        )}
      </div>
    </div>
  );
}
