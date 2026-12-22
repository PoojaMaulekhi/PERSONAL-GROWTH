"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Columns3,
  ExternalLink,
  FileJson,
  Languages,
  Layers,
  Link2,
  ListTodo,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  UserPlus,
  Video,
  Volume2,
  VolumeX,
  Webhook,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TaskFlowDemoPlayerProps {
  workspaceName: string;
  workspaceSlug: string;
  isAdmin: boolean;
  stats: {
    projects: number;
    tasks: number;
    members: number;
    webhooks: number;
  };
}

interface Chapter {
  id: string;
  title: string;
  badge: string;
  durationSec: number;
  icon: React.ComponentType<{ className?: string }>;
  href: (slug: string) => string;
  hrefLabel: string;
  captionHinglish: string;
  captionEnglish: string;
  highlights: string[];
}

const CHAPTERS: Chapter[] = [
  {
    id: "workspace",
    title: "Workspace & RBAC Setup",
    badge: "01 · Multi-Tenant",
    durationSec: 8,
    icon: Layers,
    href: (slug) => `/${slug}`,
    hrefLabel: "Open Dashboard",
    captionHinglish:
      "Har team ka apna isolated Workspace hota hai (jaise demo-it). OWNER, ADMIN aur MEMBER roles se control set hota hai ki kaun projects aur settings manage kar sakta hai.",
    captionEnglish:
      "Every team gets its own isolated workspace. Role-based access (OWNER, ADMIN, MEMBER) strictly guards mutations on the server via Zod and RBAC checks.",
    highlights: ["Workspace Switcher", "OWNER / ADMIN / MEMBER", "Auth.js v5 Protected"],
  },
  {
    id: "boards",
    title: "Projects & 3 Live Views",
    badge: "02 · Kanban / List / Calendar",
    durationSec: 8,
    icon: Columns3,
    href: (slug) => `/${slug}/tasks`,
    hrefLabel: "Open All Tasks",
    captionHinglish:
      "Ek hi Project ke tasks ko teen views mein dekho: Kanban Board (B) drag-and-drop ke saath, Grouped List View (L) bulk actions ke saath, aur Calendar View (C) due dates ke liye.",
    captionEnglish:
      "Switch seamlessly between Kanban Board (B) with optimistic drag-and-drop, List View (L) with multi-select bulk actions, and Calendar View (C) for due dates.",
    highlights: ["Shortcuts: B / L / C / N", "Optimistic Drag & Drop", "Bulk Action Bar"],
  },
  {
    id: "task-details",
    title: "Task Details, Subtasks & Blockers",
    badge: "03 · Collaboration",
    durationSec: 8,
    icon: CheckCircle2,
    href: (slug) => `/${slug}/tasks`,
    hrefLabel: "Explore Tasks",
    captionHinglish:
      "Task open karo to Markdown templates, subtasks checklist, story points (0–13), due dates, attachments, comments aur 'Blocked by' dependencies ek hi sheet mein milte hain.",
    captionEnglish:
      "Open any task deep-link (?task=) for Markdown templates, subtask checklists, story point estimates, external links, comments, and circular-safe blocker dependencies.",
    highlights: ["Markdown Templates", "Subtask Progress Bar", "Live Blocked Badges"],
  },
  {
    id: "invites-sprints",
    title: "Team Invites & Sprints",
    badge: "04 · Workflow",
    durationSec: 8,
    icon: UserPlus,
    href: (slug) => `/${slug}/settings`,
    hrefLabel: "Open Settings",
    captionHinglish:
      "Settings se 7-day valid Invite Link (/invite/token) generate karke teammates add karo. Projects mein PLANNED → ACTIVE → COMPLETED Sprints chalao aur tasks rollover karo.",
    captionEnglish:
      "Generate 7-day token invite links (/invite/token) that verify exact email match on accept. Run Sprints (Planned → Active → Completed) with automatic rollover.",
    highlights: ["7-Day Token Invites", "Email Match Check", "Sprint Rollover"],
  },
  {
    id: "webhooks",
    title: "Outgoing Webhooks & Signatures",
    badge: "05 · Integrations",
    durationSec: 8,
    icon: Webhook,
    href: (slug) => `/${slug}/admin/operations`,
    hrefLabel: "Open Operations",
    captionHinglish:
      "Jab task create ya move ho, TaskFlow signed POST notification bhejta hai (X-TaskFlow-Signature: sha256=...) Slack, Discord, Zapier ya webhook.site par testing ke liye.",
    captionEnglish:
      "Trigger HMAC-SHA256 signed POST webhooks (X-TaskFlow-Signature) on task, comment, and sprint events to Slack, Discord, Zapier, or webhook.site for live testing.",
    highlights: ["HMAC-SHA256 Signed", "Send Ping Test", "webhook.site Ready"],
  },
  {
    id: "admin-analytics",
    title: "Analytics, Exports & Admin Portal",
    badge: "06 · Control Center",
    durationSec: 8,
    icon: ShieldCheck,
    href: (slug) => `/${slug}/admin`,
    hrefLabel: "Open Admin Portal",
    captionHinglish:
      "Dashboard par live KPIs aur charts dekho, CSV/JSON export download karo, aur Admin Portal mein All-Pages Directory, Audit Log aur Source Code Explorer access karo.",
    captionEnglish:
      "Track completion, velocity, and overdue KPIs on the Dashboard, export CSV/JSON backups, and manage everything from the RBAC-protected Admin Portal.",
    highlights: ["Live KPIs & Charts", "CSV & JSON Exports", "Audit Log & Code Explorer"],
  },
];

const TOTAL_SEC = CHAPTERS.reduce((sum, c) => sum + c.durationSec, 0);

function formatTime(sec: number) {
  const clamped = Math.max(0, Math.min(TOTAL_SEC, Math.floor(sec)));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getEmbedUrl(raw: string): { type: "iframe" | "video" | "invalid"; src: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { type: "invalid", src: "" };
  try {
    if (trimmed.startsWith("/")) {
      return { type: "video", src: trimmed };
    }
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return { type: "invalid", src: "" };
    }
    if (url.hostname.includes("youtube.com") && url.searchParams.get("v")) {
      return {
        type: "iframe",
        src: `https://www.youtube.com/embed/${url.searchParams.get("v")}`,
      };
    }
    if (url.hostname === "youtu.be" && url.pathname.length > 1) {
      return {
        type: "iframe",
        src: `https://www.youtube.com/embed${url.pathname}`,
      };
    }
    if (url.hostname.includes("loom.com") && url.pathname.includes("/share/")) {
      return {
        type: "iframe",
        src: `https://www.loom.com/embed/${url.pathname.split("/share/")[1]}`,
      };
    }
    return { type: "video", src: url.toString() };
  } catch {
    return { type: "invalid", src: "" };
  }
}

export function TaskFlowDemoPlayer({
  workspaceName,
  workspaceSlug,
  isAdmin,
  stats,
}: TaskFlowDemoPlayerProps) {
  const [elapsed, setElapsed] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [speed, setSpeed] = React.useState<number>(1);
  const [lang, setLang] = React.useState<"hinglish" | "en">("hinglish");
  const [voiceEnabled, setVoiceEnabled] = React.useState(false);
  const [loop, setLoop] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [showTranscript, setShowTranscript] = React.useState(false);
  const [customUrlInput, setCustomUrlInput] = React.useState("");
  const [mode, setMode] = React.useState<"tour" | "custom">("tour");
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const lastSpokenRef = React.useRef<string>("");

  // Determine current chapter and progress within it
  let acc = 0;
  let chapterIdx = 0;
  let chapterLocal = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    const dur = CHAPTERS[i].durationSec;
    if (elapsed < acc + dur || i === CHAPTERS.length - 1) {
      chapterIdx = i;
      chapterLocal = Math.min(dur, Math.max(0, elapsed - acc));
      break;
    }
    acc += dur;
  }
  const activeChapter = CHAPTERS[chapterIdx];
  const chapterProgress = activeChapter.durationSec
    ? chapterLocal / activeChapter.durationSec
    : 0;

  React.useEffect(() => {
    if (!playing || mode !== "tour") return;
    const interval = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= TOTAL_SEC) {
          if (loop) return 0;
          setPlaying(false);
          return TOTAL_SEC;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [playing, speed, mode, loop]);

  // Read ?chapter= deep-link on mount
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ch = params.get("chapter");
    if (!ch) return;
    const idx = CHAPTERS.findIndex((c) => c.id === ch);
    if (idx >= 0) {
      let target = 0;
      for (let i = 0; i < idx; i++) target += CHAPTERS[i].durationSec;
      setElapsed(target);
    }
  }, []);

  // Optional Browser Voiceover Narration (Web Speech API)
  React.useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (!voiceEnabled || !playing || mode !== "tour") {
      synth.cancel();
      lastSpokenRef.current = "";
      return;
    }
    const key = `${activeChapter.id}-${lang}`;
    if (lastSpokenRef.current === key) return;
    lastSpokenRef.current = key;
    synth.cancel();
    const text =
      lang === "hinglish"
        ? activeChapter.captionHinglish
        : activeChapter.captionEnglish;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "hinglish" ? "en-IN" : "en-US";
    utter.rate = Math.min(1.5, Math.max(0.8, speed));
    synth.speak(utter);
  }, [voiceEnabled, playing, mode, activeChapter.id, activeChapter.captionHinglish, activeChapter.captionEnglish, lang, speed]);

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Keyboard shortcuts: Space, ArrowLeft, ArrowRight, M, F, R
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (elapsed >= TOTAL_SEC) {
          setElapsed(0);
          setPlaying(true);
        } else {
          setPlaying((p) => !p);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        jumpToChapter(Math.min(CHAPTERS.length - 1, chapterIdx + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        jumpToChapter(Math.max(0, chapterIdx - 1));
      } else if (e.key.toLowerCase() === "m") {
        setVoiceEnabled((v) => !v);
      } else if (e.key.toLowerCase() === "r") {
        setElapsed(0);
        setPlaying(true);
      } else if (e.key.toLowerCase() === "f") {
        handleFullscreen();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function handleCopyChapterLink() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/${workspaceSlug}/guide?chapter=${activeChapter.id}`;
    navigator.clipboard
      ?.writeText(url)
      .then(() => toast.success("Chapter link copied!"))
      .catch(() => toast.error("Could not copy link."));
  }

  function jumpToChapter(index: number) {
    let target = 0;
    for (let i = 0; i < index; i++) {
      target += CHAPTERS[i].durationSec;
    }
    setElapsed(target);
    setMode("tour");
    setPlaying(true);
  }

  function handleRestart() {
    setElapsed(0);
    setPlaying(true);
  }

  function handleTogglePlay() {
    if (elapsed >= TOTAL_SEC) {
      setElapsed(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  }

  function handleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }

  React.useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const parsedCustom = getEmbedUrl(customUrlInput);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive Product Walkthrough</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How TaskFlow Works — {workspaceName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Watch the full end-to-end working of TaskFlow with chapters, live UI animations, and captions in Hinglish or English.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("tour")}
              className={cn(
                "rounded-md px-2.5 py-1.5 font-medium transition",
                mode === "tour"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Interactive Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("custom");
                setPlaying(false);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition",
                mode === "custom"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Video className="h-3.5 w-3.5" />
              Embed Video URL
            </button>
          </div>
        </div>
      </div>

      {/* Main Player Container */}
      <div
        ref={stageRef}
        className="overflow-hidden rounded-2xl border bg-slate-950 text-white shadow-2xl shadow-primary/10"
      >
        {mode === "custom" ? (
          <div className="space-y-4 p-6">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="Paste YouTube, Loom, or direct .mp4 URL (e.g. https://youtu.be/... or /demo.mp4)"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-primary focus:outline-none"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCustomUrlInput("")}
              >
                Clear
              </Button>
            </div>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              {parsedCustom.type === "iframe" ? (
                <iframe
                  src={parsedCustom.src}
                  title="TaskFlow Demo Video"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : parsedCustom.type === "video" ? (
                <video
                  src={parsedCustom.src}
                  controls
                  className="h-full w-full bg-black"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-400">
                  <Video className="h-10 w-10 text-slate-500" />
                  <p className="text-sm font-medium text-slate-200">
                    Add your own recorded screen-demo anytime
                  </p>
                  <p className="max-w-md text-xs">
                    Supports YouTube, Loom share links, direct <code>.mp4</code> URLs, or a local file placed at <code>public/demo.mp4</code>.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Animated 16:9 Stage */}
            <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950">
              {/* Decorative subtle grid */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(129, 140, 248, 0.35) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />

              {/* Top player overlay */}
              <div className="relative z-10 flex items-center justify-between px-5 pt-4 sm:px-8 sm:pt-6">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-bold">
                    TF
                  </span>
                  <span className="text-xs font-semibold tracking-wide text-slate-200">
                    TaskFlow Demo · /{workspaceSlug}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                    {activeChapter.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLang((l) => (l === "hinglish" ? "en" : "hinglish"))}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
                  >
                    <Languages className="h-3 w-3" />
                    {lang === "hinglish" ? "Hinglish" : "English"}
                  </button>
                </div>
              </div>

              {/* Center Scene */}
              <div
                key={activeChapter.id}
                className="relative z-10 grid h-[calc(100%-118px)] grid-cols-1 items-center gap-6 px-5 py-4 sm:px-8 lg:grid-cols-12"
              >
                <div className="space-y-3 lg:col-span-5">
                  <h2 className="text-xl font-bold leading-tight text-white sm:text-3xl">
                    {activeChapter.title}
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {activeChapter.highlights.map((item) => (
                      <span
                        key={item}
                        className="rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] font-medium text-slate-200"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1">
                    <Link
                      href={activeChapter.href(workspaceSlug)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 transition hover:text-indigo-200"
                    >
                      <span>{activeChapter.hrefLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Live Animated Mock Visual per Chapter */}
                <div className="hidden lg:col-span-7 lg:block">
                  <ChapterScene
                    chapterId={activeChapter.id}
                    workspaceSlug={workspaceSlug}
                    stats={stats}
                    progress={chapterProgress}
                  />
                </div>
              </div>

              {/* Subtitles / Captions Bar */}
              <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-5 pb-3 pt-6 sm:px-8">
                <p className="mx-auto max-w-4xl text-center text-xs leading-relaxed text-slate-100 sm:text-sm">
                  {lang === "hinglish"
                    ? activeChapter.captionHinglish
                    : activeChapter.captionEnglish}
                </p>
              </div>
            </div>

            {/* Scrubber + Controls */}
            <div className="space-y-2 border-t border-slate-800 bg-slate-950 px-4 py-3 sm:px-6">
              {/* Clickable Progress Bar */}
              <div
                role="slider"
                tabIndex={0}
                aria-label="Demo timeline"
                aria-valuemin={0}
                aria-valuemax={TOTAL_SEC}
                aria-valuenow={Math.round(elapsed)}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  setElapsed(ratio * TOTAL_SEC);
                }}
                className="group relative h-2 w-full cursor-pointer overflow-hidden rounded-full bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-[width] duration-100"
                  style={{ width: `${(elapsed / TOTAL_SEC) * 100}%` }}
                />
                {/* Chapter markers */}
                <div className="pointer-events-none absolute inset-0 flex">
                  {CHAPTERS.map((c) => (
                    <div
                      key={c.id}
                      style={{ width: `${(c.durationSec / TOTAL_SEC) * 100}%` }}
                      className="border-r border-slate-950/70 last:border-r-0"
                    />
                  ))}
                </div>
              </div>

              {/* Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-slate-200 hover:bg-slate-800 hover:text-white"
                    onClick={() => jumpToChapter(Math.max(0, chapterIdx - 1))}
                    aria-label="Previous chapter"
                  >
                    <SkipBack className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    className="h-8 w-8 rounded-full bg-indigo-500 text-white hover:bg-indigo-400"
                    onClick={handleTogglePlay}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-0.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-slate-200 hover:bg-slate-800 hover:text-white"
                    onClick={() =>
                      jumpToChapter(Math.min(CHAPTERS.length - 1, chapterIdx + 1))
                    }
                    aria-label="Next chapter"
                  >
                    <SkipForward className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={handleRestart}
                    aria-label="Restart"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                  <span className="ml-2 font-mono text-xs text-slate-400">
                    {formatTime(elapsed)} / {formatTime(TOTAL_SEC)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className={cn(
                      "h-8 w-8 hover:bg-slate-800 hover:text-white",
                      voiceEnabled ? "text-indigo-400" : "text-slate-300"
                    )}
                    onClick={() => setVoiceEnabled((v) => !v)}
                    aria-label={voiceEnabled ? "Mute voiceover" : "Enable voiceover"}
                    title="Voiceover narration (M)"
                  >
                    {voiceEnabled ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <VolumeX className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className={cn(
                      "h-8 w-8 hover:bg-slate-800 hover:text-white",
                      loop ? "text-indigo-400" : "text-slate-300"
                    )}
                    onClick={() => setLoop((l) => !l)}
                    aria-label="Toggle loop"
                    title="Loop walkthrough"
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={handleCopyChapterLink}
                    aria-label="Copy chapter link"
                    title="Copy shareable chapter link"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </Button>
                  <div className="inline-flex rounded-md border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
                    {[0.75, 1, 1.5, 2].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono transition",
                          speed === s
                            ? "bg-slate-700 text-white"
                            : "text-slate-400 hover:text-white"
                        )}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={handleFullscreen}
                    aria-label="Toggle fullscreen"
                    title="Fullscreen (F)"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Clickable Chapter Cards */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Shortcuts: <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">Space</kbd> Play/Pause ·{" "}
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">←</kbd>{" "}
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">→</kbd> Chapters ·{" "}
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">M</kbd> Voiceover ·{" "}
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">F</kbd> Fullscreen ·{" "}
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">R</kbd> Restart
        </span>
        <button
          type="button"
          onClick={() => setShowTranscript((v) => !v)}
          className="font-medium text-primary hover:underline"
        >
          {showTranscript ? "Hide Transcript" : "Show Full Transcript"}
        </button>
      </div>

      {showTranscript && (
        <div className="space-y-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Interactive Transcript ({lang === "hinglish" ? "Hinglish" : "English"})</h3>
            <span className="text-[11px] text-muted-foreground">Click any line to jump</span>
          </div>
          <div className="divide-y">
            {CHAPTERS.map((chapter, idx) => (
              <button
                key={chapter.id}
                type="button"
                onClick={() => jumpToChapter(idx)}
                className={cn(
                  "flex w-full items-start gap-3 py-2.5 text-left text-xs transition hover:bg-accent/40",
                  idx === chapterIdx && "text-primary font-medium"
                )}
              >
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {formatTime(idx * 8)}
                </span>
                <span>
                  <strong>{chapter.title}:</strong>{" "}
                  {lang === "hinglish"
                    ? chapter.captionHinglish
                    : chapter.captionEnglish}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CHAPTERS.map((chapter, idx) => {
          const Icon = chapter.icon;
          const isActive = idx === chapterIdx && mode === "tour";
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => jumpToChapter(idx)}
              className={cn(
                "group flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all",
                isActive
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "bg-card hover:border-primary/40 hover:bg-accent/40"
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {formatTime(idx * 8)}
                </span>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {chapter.badge}
                </p>
                <p className="text-sm font-semibold">{chapter.title}</p>
              </div>
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {lang === "hinglish"
                  ? chapter.captionHinglish
                  : chapter.captionEnglish}
              </p>
            </button>
          );
        })}
      </div>

      {/* Live Quick Links */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
        <div className="text-xs text-muted-foreground">
          Live stats in <strong className="text-foreground">/{workspaceSlug}</strong>:{" "}
          <span className="font-medium text-foreground">{stats.projects}</span> projects ·{" "}
          <span className="font-medium text-foreground">{stats.tasks}</span> tasks ·{" "}
          <span className="font-medium text-foreground">{stats.members}</span> members ·{" "}
          <span className="font-medium text-foreground">{stats.webhooks}</span> webhooks
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={`/${workspaceSlug}/tasks`}>
              <ListTodo className="mr-1.5 h-3.5 w-3.5" />
              All Tasks
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/${workspaceSlug}/settings`}>
              Settings & Invites
            </Link>
          </Button>
          {isAdmin && (
            <Button asChild size="sm">
              <Link href={`/${workspaceSlug}/admin`}>
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                Admin Portal
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ChapterScene({
  chapterId,
  workspaceSlug,
  stats,
  progress,
}: {
  chapterId: string;
  workspaceSlug: string;
  stats: TaskFlowDemoPlayerProps["stats"];
  progress: number;
}) {
  const step = progress > 0.65 ? 2 : progress > 0.3 ? 1 : 0;

  if (chapterId === "workspace") {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="text-xs font-semibold text-slate-200">Workspace Switcher</span>
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            Active: /{workspaceSlug}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { role: "OWNER", desc: "Full access + delete", tone: "border-indigo-500/50 bg-indigo-500/10" },
            { role: "ADMIN", desc: "Manage projects & team", tone: "border-cyan-500/50 bg-cyan-500/10" },
            { role: "MEMBER", desc: "Create & move tasks", tone: "border-slate-700 bg-slate-800/70" },
          ].map((r, i) => (
            <div
              key={r.role}
              className={cn(
                "rounded-lg border p-3 transition-all duration-500",
                r.tone,
                step >= i ? "translate-y-0 opacity-100" : "translate-y-2 opacity-40"
              )}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Lock className="h-3 w-3" />
                {r.role}
              </div>
              <p className="mt-1 text-[10px] text-slate-300">{r.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chapterId === "boards") {
    const moved = step >= 1;
    const done = step >= 2;
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-2 py-0.5 text-indigo-200">
            <Columns3 className="h-3 w-3" /> Board (B)
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5">
            <ListTodo className="h-3 w-3" /> List (L)
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5">
            <Calendar className="h-3 w-3" /> Calendar (C)
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {["To Do", "In Progress", "Done"].map((col, idx) => (
            <div key={col} className="rounded-lg bg-slate-950/80 p-2.5">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {col}
              </div>
              <div className="space-y-1.5">
                {idx === 0 && !moved && (
                  <div className="rounded-md border border-indigo-500/60 bg-indigo-500/20 p-2 text-[10px] font-medium text-white shadow">
                    IT-1 · Setup Webhook
                  </div>
                )}
                {idx === 1 && moved && !done && (
                  <div className="rounded-md border border-amber-500/60 bg-amber-500/20 p-2 text-[10px] font-medium text-white shadow">
                    IT-1 · Setup Webhook
                  </div>
                )}
                {idx === 2 && done && (
                  <div className="rounded-md border border-emerald-500/60 bg-emerald-500/20 p-2 text-[10px] font-medium text-white shadow">
                    IT-1 · Setup Webhook ✓
                  </div>
                )}
                <div className="h-7 rounded-md bg-slate-800/60" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chapterId === "task-details") {
    const pct = step === 0 ? 33 : step === 1 ? 66 : 100;
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-indigo-300">IT-12 · Production Release</span>
          <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
            Blocked by IT-9
          </span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>Subtasks progress</span>
            <span className="font-mono">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-300">
          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1">
            <Link2 className="h-3 w-3 text-cyan-300" /> Figma Spec
          </span>
          <span className="rounded bg-slate-800 px-2 py-1">Story Points: 5</span>
          <span className="rounded bg-slate-800 px-2 py-1">Markdown + Comments</span>
        </div>
      </div>
    );
  }

  if (chapterId === "invites-sprints") {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl">
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              7-Day Token Invite Link
            </p>
            <p className="mt-1 truncate font-mono text-xs text-cyan-300">
              /invite/7f9c2a...e84b10
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              Matches exact invited email on acceptance
            </p>
          </div>
          <div className="flex items-center gap-2">
            {["PLANNED", "ACTIVE", "COMPLETED"].map((st, i) => (
              <div
                key={st}
                className={cn(
                  "flex-1 rounded-md border py-2 text-center text-[10px] font-bold transition-all duration-500",
                  step === i
                    ? "border-indigo-400 bg-indigo-500/25 text-white scale-105"
                    : "border-slate-800 bg-slate-950/60 text-slate-400"
                )}
              >
                {st}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (chapterId === "webhooks") {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <Send className="h-3.5 w-3.5 text-indigo-400" />
            POST → webhook.site
          </span>
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            200 OK
          </span>
        </div>
        <pre className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[10px] leading-relaxed text-slate-200">
{`{
  "event": "${step === 0 ? "webhook.ping" : step === 1 ? "task.created" : "task.moved"}",
  "workspaceSlug": "${workspaceSlug}",
  "signature": "sha256=e6e8...db2a"
}`}
        </pre>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-xl">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <BarChart3 className="h-4 w-4 text-indigo-400" />
          <p className="mt-2 text-lg font-bold text-white">{stats.tasks}</p>
          <p className="text-[10px] text-slate-400">Tasks Tracked</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <FileJson className="h-4 w-4 text-emerald-400" />
          <p className="mt-2 text-lg font-bold text-white">CSV / JSON</p>
          <p className="text-[10px] text-slate-400">Live Exports</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <Activity className="h-4 w-4 text-cyan-400" />
          <p className="mt-2 text-lg font-bold text-white">Audit Log</p>
          <p className="text-[10px] text-slate-400">Admin Console</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-indigo-300">
        <span>All-Pages Directory & Code Explorer included</span>
        <ExternalLink className="h-3 w-3" />
      </div>
    </div>
  );
}
