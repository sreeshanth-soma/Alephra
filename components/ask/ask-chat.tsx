"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, ChevronDown, Mic, Square, Trash2, Upload, X } from "lucide-react";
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
  const [picking, setPicking] = useState(false);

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

  // Follow the answer as it arrives, unless the user scrolled up to read. With no conversation, stay at the title.
  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current && turns.length) el.scrollTop = el.scrollHeight;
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
  const empty = loaded && turns.length === 0;
  // Phones show a big microphone in the welcome, so the box doesn't repeat it there, unless the voice settings
  // above the box have pushed the big one out of view.
  const bigMic = empty && reports.length > 0;
  const language = LANGUAGES.find((l) => l.code === voice.settings.language)?.label ?? "English";

  return (
    <div className="h-[calc(100dvh-152px)] lg:grid lg:h-[calc(100dvh-var(--bar))] lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12 lg:px-10">
      {/* From lg, what to ask about and the voice settings sit beside the conversation. */}
      <aside aria-label="Ask settings" className="hidden min-h-0 flex-col gap-4 overflow-y-auto pb-6 pt-6 lg:flex">
        {reports.length > 0 && <ScopeCard reports={reports} report={report} onAll={() => chooseScope("")} onPick={() => setPicking(true)} />}
        <section aria-labelledby="voice-title" className="tile px-[22px] pb-4 pt-5">
          <h2 id="voice-title" className="text-base font-medium tracking-[-0.012em]">
            Voice
          </h2>
          <VoiceSettings voice={voice} />
          <p className="mt-1.5 text-[12.5px] text-faint">10 languages. Ask in one and the answer comes back in it.</p>
        </section>
        <p className="px-1 text-[13px] text-faint">
          This conversation is kept in this browser only.
          {turns.length > 0 && (
            <>
              {" "}
              <ClearConversation
                onClear={clear}
                trigger={
                  <button type="button" className="rounded underline decoration-line-strong underline-offset-[3px] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Clear it
                  </button>
                }
              />
            </>
          )}
        </p>
      </aside>

      <div className="flex h-full min-h-0 flex-col">
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-3 sm:px-8 sm:pb-5 lg:px-0 lg:pt-6"
        >
          <div className="mx-auto flex min-h-full max-w-[760px] flex-col lg:mx-0">
            <h1 className="text-[38px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px] lg:text-[54px] lg:leading-[1.02]">
              Ask
              <span className="block text-dim">
                <span className="lg:hidden">{report ? "about this report" : "about your records"}</span>
                <span className="max-lg:hidden">Answers come only from your records.</span>
              </span>
            </h1>
            <p className="mt-3 text-base text-muted-foreground max-lg:hidden">When your records don&apos;t cover a question, Alephra says so.</p>
            {(reports.length > 0 || turns.length > 0) && (
              <div className="mt-3 flex items-center gap-1.5 lg:hidden">
                {reports.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="relative inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-[13.5px] after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="truncate">{report ? `${report.title}, ${formatDate(report.date)}` : `All your records, ${plural(reports.length, "report")}`}</span>
                    <span className="flex-none text-faint">Change</span>
                  </button>
                )}
                {turns.length > 0 && (
                  <ClearConversation
                    onClear={clear}
                    trigger={
                      <button
                        type="button"
                        className="relative inline-flex h-9 flex-none items-center gap-1.5 rounded-full px-3 text-[13.5px] text-faint after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        Clear
                      </button>
                    }
                  />
                )}
              </div>
            )}

            {empty && (
              <Welcome
                reportCount={reports.length}
                suggestions={report ? ["What does this report show?", "Is anything in this report outside the range?"] : suggestions}
                onAsk={(q) => ask(q)}
                mic={
                  <div className="mt-auto grid place-items-center gap-1 pt-4 lg:hidden">
                    <button
                      type="button"
                      onClick={micPressed}
                      disabled={busy || voice.state === "transcribing"}
                      aria-pressed={voice.state === "listening"}
                      aria-label={voice.state === "listening" ? "Finish speaking" : "Ask by voice"}
                      className="grid h-[76px] w-[76px] place-items-center rounded-full bg-pill text-pill-on shadow-[0_0_0_10px_color-mix(in_srgb,hsl(var(--foreground))_6%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[12px] disabled:opacity-50 aria-pressed:shadow-[0_0_0_10px_color-mix(in_srgb,hsl(var(--foreground))_16%,transparent)]"
                    >
                      {voice.state === "listening" ? <Square className="h-6 w-6 fill-current" aria-hidden /> : <Mic className="h-7 w-7" strokeWidth={1.8} aria-hidden />}
                    </button>
                    <p className="mt-2 font-medium" aria-hidden>
                      Ask by voice
                    </p>
                    <p className="text-[13.5px] text-faint">
                      Speak in {language}.{" "}
                      <button
                        type="button"
                        onClick={() => setVoiceOpen(true)}
                        className="relative rounded underline decoration-line-strong underline-offset-[3px] after:absolute after:-inset-3 after:content-[''] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Change
                      </button>
                    </p>
                  </div>
                }
              />
            )}
            {turns.length > 0 && (
              <div className="mt-6 lg:mt-9">
                {turns.map((t) =>
                  t.role === "user" ? (
                    <div key={t.id} className="mb-3.5 mt-10 flex justify-end first:mt-0">
                      <p className="tile w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-[22px_22px_6px_22px] px-4 py-[11px] text-[15.5px] sm:max-w-[78%] sm:rounded-[22px_22px_6px_22px]">
                        <span className="sr-only">You asked: </span>
                        {t.text}
                      </p>
                    </div>
                  ) : (
                    <div key={t.id}>
                      <p className="sr-only">Alephra answered:</p>
                      {t.error ? <p className="text-[15.5px] text-muted-foreground">{t.text}</p> : <AnswerText text={t.text} />}
                    </div>
                  ),
                )}
              </div>
            )}
            <p role="status" className={cn("mt-5 text-sm text-faint", !answering && "sr-only")}>
              {answering ? "Reading your records" : ""}
            </p>
          </div>
        </div>

        <div className="px-3 pb-3 pt-2 sm:px-8 sm:pb-4 lg:px-0">
          <div className="mx-auto max-w-[760px] lg:mx-0">
            {voiceOpen && (
              <VoiceBar
                voice={voice}
                onClose={() => {
                  voice.cancel();
                  voice.stopSpeaking();
                  voice.setError("");
                  setVoiceOpen(false);
                }}
              />
            )}
            <VoiceStatus voice={voice} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="glass flex min-h-[58px] items-end gap-1 rounded-[29px] py-[7px] pl-[22px] pr-[7px] focus-within:ring-2 focus-within:ring-ring"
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
                placeholder={turns.length ? "Ask a follow-up" : report ? "Ask about this report" : "Ask about your records"}
                className="max-h-40 min-h-11 flex-1 resize-none self-center bg-transparent py-[10px] text-[15px] leading-6 outline-none placeholder:text-faint"
              />
              <button
                type="button"
                onClick={micPressed}
                disabled={busy || voice.state === "transcribing"}
                aria-pressed={voice.state === "listening"}
                aria-label={voice.state === "listening" ? "Finish speaking" : "Ask by voice"}
                className={cn(
                  "grid h-11 w-11 flex-none place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  voice.state === "listening" && "bg-pill text-pill-on hover:text-pill-on",
                  bigMic && !voiceOpen && "max-lg:hidden",
                )}
              >
                <Mic className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
              </button>
              {busy ? (
                <button
                  type="button"
                  onClick={() => abort.current?.abort()}
                  aria-label="Stop answering"
                  className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pill text-pill-on focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send"
                  className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pill text-pill-on focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-40"
                >
                  <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
                </button>
              )}
            </form>
            <p className="mt-2 text-center text-[12.5px] text-faint">Not medical advice. In an emergency, call 112.</p>
          </div>
        </div>
      </div>

      <ScopeDialog open={picking} onOpenChange={setPicking} reports={reports} scope={scope} onPick={chooseScope} />
    </div>
  );
}

function Welcome({ reportCount, suggestions, onAsk, mic }: { reportCount: number; suggestions: string[]; onAsk: (q: string) => void; mic: React.ReactNode }) {
  if (!reportCount)
    return (
      <div className="mt-6">
        <p className="max-w-[60ch] text-[15px] text-muted-foreground">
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
    <div className="flex flex-1 flex-col">
      {suggestions.length > 0 && (
        <div className="mt-4 lg:mt-9">
          <h2 className="mb-2 text-[13px] text-faint">From your records</h2>
          <ul className="flex flex-col gap-2 lg:max-w-[620px]">
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => onAsk(s)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[18px] bg-surface-2 py-2.5 pl-[18px] pr-3.5 text-left text-[15px] hover:bg-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {s}
                  <ArrowUp className="h-4 w-4 flex-none text-faint" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {mic}
    </div>
  );
}

const radio =
  "mt-0.5 h-[18px] w-[18px] flex-none cursor-pointer appearance-none rounded-full border-[1.5px] border-line-strong checked:border-[5px] checked:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

/** All your records, or one report found in a list. */
function ScopeCard({ reports, report, onAll, onPick }: { reports: AskReport[]; report?: AskReport; onAll: () => void; onPick: () => void }) {
  return (
    <fieldset className="tile px-[22px] pb-2 pt-5">
      <legend className="float-left mb-1 w-full text-base font-medium tracking-[-0.012em]">What to ask about</legend>
      <label className="clear-both flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
        <input type="radio" name="ask-scope" checked={!report} onChange={onAll} className={radio} />
        <span className="min-w-0">
          <span className="block text-[15px] font-medium">All your records</span>
          <span className="block text-[13px] text-faint">{plural(reports.length, "report")}</span>
        </span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 border-t border-border py-2.5">
        {/* Clicking it again, once a report is chosen, opens the list to choose another. */}
        <input type="radio" name="ask-scope" checked={!!report} onChange={onPick} onClick={onPick} className={radio} />
        <span className="min-w-0">
          <span className="block text-[15px] font-medium">{report ? report.title : "One report"}</span>
          <span className="block text-[13px] text-faint">{report ? `${formatDate(report.date)}. Change` : "Find a report"}</span>
        </span>
      </label>
    </fieldset>
  );
}

function ScopeDialog({
  open,
  onOpenChange,
  reports,
  scope,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reports: AskReport[];
  scope: string;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase();
  const shown = words
    ? reports.filter((r) => `${r.title} ${r.facility} ${formatDate(r.date)}`.toLowerCase().includes(words))
    : reports;

  const pick = (id: string) => {
    onPick(id);
    onOpenChange(false);
    setQuery("");
  };
  const row =
    "flex w-full flex-col items-start rounded-lg px-3 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:bg-accent";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setQuery("");
      }}
    >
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

function ClearConversation({ onClear, trigger }: { onClear: () => void; trigger: React.ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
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

type Voice = ReturnType<typeof useVoice>;

/** A setting's name on the left and its value on the right, as a select with a chevron. */
function VoiceSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { code: string; label: string }[] }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
      <span className="text-faint">{label}</span>
      <span className="relative min-w-0">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 max-w-full cursor-pointer appearance-none truncate rounded bg-transparent pr-5 text-right font-medium [text-align-last:right] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" aria-hidden />
      </span>
    </label>
  );
}

/** Language, voice and reading aloud. On desktop in the card beside the conversation; on phones above the box. */
function VoiceSettings({ voice }: { voice: Voice }) {
  const { settings, setSettings, state } = voice;
  return (
    <div className="mt-1 divide-y divide-border">
      <VoiceSelect
        label="Speak in"
        value={settings.language}
        options={LANGUAGES}
        onChange={(language) => {
          // A question already being heard was in the old language.
          if (state === "listening") voice.cancel();
          setSettings({ language });
        }}
      />
      <VoiceSelect label="Voice" value={settings.speaker} options={VOICES} onChange={(speaker) => setSettings({ speaker })} />
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
        <span className="text-faint">Read answers aloud</span>
        <span className="relative inline-flex h-[22px] w-9 flex-none">
          <input
            type="checkbox"
            role="switch"
            checked={settings.readAloud}
            onChange={(e) => {
              if (!e.target.checked) voice.stopSpeaking();
              setSettings({ readAloud: e.target.checked });
            }}
            className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full bg-line-strong checked:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
          <span className="pointer-events-none absolute left-[3px] top-[3px] h-4 w-4 rounded-full bg-background transition-transform peer-checked:translate-x-[14px] motion-reduce:transition-none" aria-hidden />
        </span>
      </label>
    </div>
  );
}

/** On phones, the voice settings above the box once the microphone has been used or Change was tapped. */
function VoiceBar({ voice, onClose }: { voice: Voice; onClose: () => void }) {
  return (
    <section aria-labelledby="voice-bar-title" className="tile mb-2 px-5 pb-2 pt-3.5 lg:hidden">
      <div className="flex items-center justify-between">
        <h2 id="voice-bar-title" className="text-[15px] font-medium">
          Voice
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice options"
          className="-mr-2.5 grid h-11 w-11 place-items-center rounded-full text-faint hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <VoiceSettings voice={voice} />
    </section>
  );
}

/** What the microphone or the reader is doing, just above the box. */
function VoiceStatus({ voice }: { voice: Voice }) {
  const { state, recording, error } = voice;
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
    <div className={cn("flex items-center justify-between gap-3 px-2 text-sm", status && "mb-2 min-h-9")} aria-live="polite">
      <p className={cn(state === "idle" && error ? "text-foreground" : "text-muted-foreground")}>{status}</p>
      {state === "speaking" && (
        <Button type="button" size="sm" variant="outline" onClick={voice.stopSpeaking}>
          Stop reading
        </Button>
      )}
    </div>
  );
}
