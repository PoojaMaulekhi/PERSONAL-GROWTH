"use client";

import * as React from "react";
import { PieChart, TrendingUp } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StatusDonutProps {
  todo: number;
  inProgress: number;
  done: number;
}

interface ProjectBarItem {
  id: string;
  key: string;
  name: string;
  color: string;
  todo: number;
  inProgress: number;
  done: number;
}

interface AnalyticsChartsProps {
  status: StatusDonutProps;
  projects: ProjectBarItem[];
}

export function AnalyticsCharts({ status, projects }: AnalyticsChartsProps) {
  const [hoveredSeg, setHoveredSeg] = React.useState<string | null>(null);
  const [hoveredProj, setHoveredProj] = React.useState<string | null>(null);

  const total = status.todo + status.inProgress + status.done;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { key: "Done", value: status.done, color: "#10b981" },
    { key: "In Progress", value: status.inProgress, color: "#f59e0b" },
    { key: "Todo", value: status.todo, color: "#94a3b8" },
  ];

  const completionPct = total > 0 ? Math.round((status.done / total) * 100) : 0;
  const activeSegment = segments.find((s) => s.key === hoveredSeg);

  const maxProjectTotal = Math.max(
    1,
    ...projects.map((p) => p.todo + p.inProgress + p.done)
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Animated SVG Donut Chart */}
      <Card className="animate-fade-up stagger-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieChart className="h-4 w-4 text-primary" />
            Task Status Donut
          </CardTitle>
          <CardDescription>
            Hover a segment to inspect live status share.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-center gap-8 sm:justify-start">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="16"
                className="text-muted/60"
              />
              {total > 0 &&
                segments.reduce<{
                  offset: number;
                  nodes: React.ReactNode[];
                }>(
                  (acc, seg) => {
                    const segLen = (seg.value / total) * circumference;
                    const isHovered = hoveredSeg === seg.key;
                    acc.nodes.push(
                      <circle
                        key={seg.key}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 20 : 16}
                        strokeDasharray={`${segLen} ${circumference}`}
                        strokeDashoffset={-acc.offset}
                        strokeLinecap="butt"
                        className="cursor-pointer transition-all duration-300"
                        onMouseEnter={() => setHoveredSeg(seg.key)}
                        onMouseLeave={() => setHoveredSeg(null)}
                      />
                    );
                    acc.offset += segLen;
                    return acc;
                  },
                  { offset: 0, nodes: [] }
                ).nodes}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold tracking-tight">
                {activeSegment
                  ? `${Math.round((activeSegment.value / Math.max(1, total)) * 100)}%`
                  : `${completionPct}%`}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {activeSegment ? activeSegment.key : "Completed"}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 text-sm">
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              return (
                <div
                  key={seg.key}
                  onMouseEnter={() => setHoveredSeg(seg.key)}
                  onMouseLeave={() => setHoveredSeg(null)}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-accent/60"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.key}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {seg.value} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Stacked Project Comparison Chart */}
      <Card className="animate-fade-up stagger-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            Project Task Breakdown
          </CardTitle>
          <CardDescription>
            Stacked volume comparing Todo, In Progress, and Done per project.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Create a project to visualize task breakdown.
            </p>
          ) : (
            <div className="space-y-4">
              {projects.map((p) => {
                const projTotal = p.todo + p.inProgress + p.done;
                const widthPct = (projTotal / maxProjectTotal) * 100;
                const doneShare = projTotal > 0 ? (p.done / projTotal) * 100 : 0;
                const activeShare =
                  projTotal > 0 ? (p.inProgress / projTotal) * 100 : 0;
                const todoShare = projTotal > 0 ? (p.todo / projTotal) * 100 : 0;
                const isHovered = hoveredProj === p.id;

                return (
                  <div
                    key={p.id}
                    onMouseEnter={() => setHoveredProj(p.id)}
                    onMouseLeave={() => setHoveredProj(null)}
                    className="space-y-1.5 rounded-lg p-1.5 transition-colors hover:bg-accent/40"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}{" "}
                        <span className="font-mono text-[10px] text-muted-foreground">
                          ({p.key})
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {isHovered
                          ? `Done ${p.done} · Active ${p.inProgress} · Todo ${p.todo}`
                          : `${projTotal} tasks`}
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-muted/60">
                      <div
                        className="animate-bar-grow flex h-full overflow-hidden rounded-full"
                        style={{ width: `${widthPct}%` }}
                      >
                        {doneShare > 0 && (
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${doneShare}%` }}
                          />
                        )}
                        {activeShare > 0 && (
                          <div
                            className="h-full bg-amber-500 transition-all"
                            style={{ width: `${activeShare}%` }}
                          />
                        )}
                        {todoShare > 0 && (
                          <div
                            className="h-full bg-slate-400 transition-all"
                            style={{ width: `${todoShare}%` }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
