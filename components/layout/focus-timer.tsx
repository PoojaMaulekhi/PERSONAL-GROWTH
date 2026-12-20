"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type TimerMode = "focus" | "short" | "long";

const MODES: Record<TimerMode, { label: string; seconds: number; color: string }> = {
  focus: { label: "Focus", seconds: 25 * 60, color: "#6366f1" },
  short: { label: "Short Break", seconds: 5 * 60, color: "#10b981" },
  long: { label: "Long Break", seconds: 15 * 60, color: "#0ea5e9" },
};

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("taskflow-focus-updated", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("taskflow-focus-updated", cb);
  };
}

function readCompletedSnapshot(): number {
  try {
    return Number(window.localStorage.getItem("taskflow-focus-sessions")) || 0;
  } catch {
    return 0;
  }
}

export function FocusTimer() {
  const [mode, setMode] = React.useState<TimerMode>("focus");
  const [remaining, setRemaining] = React.useState(MODES.focus.seconds);
  const [running, setRunning] = React.useState(false);
  const completed = React.useSyncExternalStore(
    subscribeStorage,
    readCompletedSnapshot,
    () => 0
  );

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === "focus") {
            try {
              const next = readCompletedSnapshot() + 1;
              window.localStorage.setItem(
                "taskflow-focus-sessions",
                String(next)
              );
              window.dispatchEvent(new Event("taskflow-focus-updated"));
            } catch {
              // ignore
            }
            toast.success("Focus session complete! Time for a quick break.");
          } else {
            toast.info("Break finished — ready to focus again!");
          }
          return MODES[mode].seconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  function switchMode(next: TimerMode) {
    setRunning(false);
    setMode(next);
    setRemaining(MODES[next].seconds);
  }

  function reset() {
    setRunning(false);
    setRemaining(MODES[mode].seconds);
  }

  const total = MODES[mode].seconds;
  const progress = 1 - remaining / total;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Focus timer"
          title="Focus timer (Pomodoro)"
        >
          <Timer className={cn("h-4 w-4", running && "text-primary")} />
          {running && (
            <span className="animate-pulse-ring absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Focus Timer</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {completed} completed
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/40 p-0.5 text-[11px]">
            {(Object.keys(MODES) as TimerMode[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => switchMode(k)}
                className={cn(
                  "rounded-md py-1 font-medium transition-colors cursor-pointer",
                  mode === k
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {k === "focus" ? "Focus" : k === "short" ? "Short" : "Long"}
              </button>
            ))}
          </div>

          <div className="flex justify-center">
            <div className="relative h-28 w-28">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-muted/60"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={MODES[mode].color}
                  strokeWidth="7"
                  strokeDasharray={`${circumference * progress} ${circumference}`}
                  strokeLinecap="round"
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-xl font-bold">
                  {formatClock(remaining)}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {MODES[mode].label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              onClick={() => setRunning((r) => !r)}
            >
              {running ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Start
                </>
              )}
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={reset}
              aria-label="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
