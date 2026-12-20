"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn, downloadTextFile } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PagePreviewButton } from "@/components/admin/page-preview-dialog";
import { renderHighlightedLine } from "@/components/admin/code-highlighter";

interface SourceFileEntry {
  path: string;
  folder: string;
  size: number;
}

interface LoadedSourceFile {
  path: string;
  language: string;
  size: number;
  lines: number;
  content: string;
}

interface CodeExplorerProps {
  workspaceSlug: string;
}

function resolvePreviewPath(
  filePath: string,
  workspaceSlug: string
): string | null {
  switch (filePath) {
    case "app/(dashboard)/[slug]/page.tsx":
      return `/${workspaceSlug}`;
    case "app/(dashboard)/[slug]/tasks/page.tsx":
      return `/${workspaceSlug}/tasks`;
    case "app/(dashboard)/[slug]/settings/page.tsx":
      return `/${workspaceSlug}/settings`;
    case "app/(dashboard)/[slug]/admin/page.tsx":
      return `/${workspaceSlug}/admin`;
    case "app/(dashboard)/[slug]/admin/operations/page.tsx":
      return `/${workspaceSlug}/admin/operations`;
    case "app/(dashboard)/[slug]/admin/users/page.tsx":
      return `/${workspaceSlug}/admin/users`;
    case "app/(dashboard)/[slug]/admin/audit/page.tsx":
      return `/${workspaceSlug}/admin/audit`;
    case "app/(dashboard)/[slug]/admin/code/page.tsx":
      return `/${workspaceSlug}/admin/code`;
    case "app/(auth)/login/page.tsx":
      return "/login";
    case "app/(auth)/register/page.tsx":
      return "/register";
    default:
      return null;
  }
}

export function CodeExplorer({ workspaceSlug }: CodeExplorerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedParam =
    searchParams.get("file") ?? "app/(dashboard)/[slug]/page.tsx";

  const [files, setFiles] = React.useState<SourceFileEntry[]>([]);
  const [loadingList, setLoadingList] = React.useState(true);
  const [listError, setListError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [folderFilter, setFolderFilter] = React.useState("ALL");
  const [codeFind, setCodeFind] = React.useState("");

  const [loaded, setLoaded] = React.useState<LoadedSourceFile | null>(null);
  const [loadingFile, setLoadingFile] = React.useState(false);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function fetchList() {
      setLoadingList(true);
      setListError(null);
      try {
        const res = await fetch(
          `/api/admin/source?slug=${encodeURIComponent(workspaceSlug)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        if (!cancelled) {
          setFiles(data.files ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setListError(
            err instanceof Error ? err.message : "Failed to load file tree"
          );
        }
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    }
    void fetchList();
    return () => {
      cancelled = true;
    };
  }, [workspaceSlug]);

  React.useEffect(() => {
    if (!selectedParam) return;
    let cancelled = false;
    async function fetchFile() {
      setLoadingFile(true);
      setFileError(null);
      try {
        const res = await fetch(
          `/api/admin/source?slug=${encodeURIComponent(
            workspaceSlug
          )}&file=${encodeURIComponent(selectedParam)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        if (!cancelled) {
          setLoaded(data);
        }
      } catch (err) {
        if (!cancelled) {
          setLoaded(null);
          setFileError(
            err instanceof Error ? err.message : "Failed to load source file"
          );
        }
      } finally {
        if (!cancelled) setLoadingFile(false);
      }
    }
    void fetchFile();
    return () => {
      cancelled = true;
    };
  }, [workspaceSlug, selectedParam]);

  function selectFile(filePath: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("file", filePath);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  async function handleCopy() {
    if (!loaded) return;
    await navigator.clipboard.writeText(loaded.content);
    setCopied(true);
    toast.success(`Copied ${loaded.path}`);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    if (!loaded) return;
    const filename = loaded.path.split("/").pop() ?? "source.txt";
    downloadTextFile(filename, loaded.content, "text/plain;charset=utf-8;");
    toast.success(`Downloaded ${filename}`);
  }

  const folders = React.useMemo(
    () => Array.from(new Set(files.map((f) => f.folder))).sort(),
    [files]
  );

  const filteredFiles = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (folderFilter !== "ALL" && f.folder !== folderFilter) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, folderFilter, search]);

  const previewPath = loaded
    ? resolvePreviewPath(loaded.path, workspaceSlug)
    : null;
  const codeLines = React.useMemo(
    () => (loaded ? loaded.content.split(/\r?\n/) : []),
    [loaded]
  );

  const findLower = codeFind.trim().toLowerCase();
  const matchCount = React.useMemo(() => {
    if (!findLower) return 0;
    return codeLines.filter((line) => line.toLowerCase().includes(findLower))
      .length;
  }, [codeLines, findLower]);

  return (
    <div className="animate-fade-up relative grid gap-4 lg:grid-cols-[300px_1fr]">
      {/* Subtle ambient glow behind the IDE explorer */}
      <div className="animate-aurora pointer-events-none absolute -left-8 top-6 -z-10 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
      <div className="animate-aurora-slow pointer-events-none absolute -right-8 bottom-6 -z-10 h-56 w-56 rounded-full bg-violet-500/15 blur-3xl" />

      {/* File Tree Sidebar */}
      <Card className="glass-surface flex h-[74vh] flex-col overflow-hidden p-3 shadow-sm transition-shadow duration-300 hover:shadow-md">
        <div className="space-y-2.5 border-b pb-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Code2 className="h-4 w-4 text-primary" />
              Project Files
            </span>
            <Badge variant="secondary" className="text-[10px]">
              {filteredFiles.length}
            </Badge>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file path..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setFolderFilter("ALL")}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all duration-150 active:scale-95 cursor-pointer",
                folderFilter === "ALL"
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground"
              )}
            >
              All
            </button>
            {folders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setFolderFilter(folder)}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all duration-150 active:scale-95 cursor-pointer",
                  folderFilter === folder
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground"
                )}
              >
                {folder}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex-1 overflow-y-auto pr-1">
          {loadingList ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Loading files...
            </div>
          ) : listError ? (
            <p className="p-3 text-xs text-destructive">{listError}</p>
          ) : filteredFiles.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No matching source files.
            </p>
          ) : (
            <div className="space-y-0.5">
              {filteredFiles.map((f) => {
                const active = f.path === selectedParam;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => selectFile(f.path)}
                    title={f.path}
                    className={cn(
                      "relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[11px] transition-all duration-150 cursor-pointer",
                      active
                        ? "translate-x-0.5 bg-primary/15 font-medium text-primary shadow-xs before:absolute before:left-0 before:top-1 before:bottom-1 before:w-0.5 before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:translate-x-1 hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <FileCode2
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
                        active && "scale-110"
                      )}
                    />
                    <span className="truncate">{f.path}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Source Code Preview Pane */}
      <Card className="animate-glow-breathe flex h-[74vh] flex-col overflow-hidden border-primary/20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2">
            {/* macOS-style animated window dots */}
            <div className="mr-1 hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80 transition-transform hover:scale-125" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80 transition-transform hover:scale-125" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 transition-transform hover:scale-125" />
            </div>
            <FileCode2 className="h-4 w-4 shrink-0 text-primary" />
            <code className="truncate font-mono text-xs font-semibold">
              {loaded?.path ?? selectedParam}
            </code>
            {loaded && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Badge variant="outline" className="font-mono text-[10px] uppercase">
                  {loaded.language}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  {loaded.lines} lines · {(loaded.size / 1024).toFixed(1)} KB
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2 h-3 w-3 text-muted-foreground" />
              <Input
                value={codeFind}
                onChange={(e) => setCodeFind(e.target.value)}
                placeholder="Find in file..."
                className="h-7 w-36 pl-6 pr-6 text-xs"
                aria-label="Find in file"
              />
              {codeFind && (
                <button
                  type="button"
                  onClick={() => setCodeFind("")}
                  className="absolute right-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            {findLower && (
              <Badge
                variant={matchCount > 0 ? "default" : "secondary"}
                className="text-[10px]"
              >
                {matchCount} lines
              </Badge>
            )}
            {previewPath && (
              <PagePreviewButton
                title={loaded?.path ?? "Page Preview"}
                path={previewPath}
                label="Live Preview"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
              />
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={!loaded}
              onClick={handleDownload}
              title="Download file"
              aria-label="Download file"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 text-xs"
              disabled={!loaded}
              onClick={handleCopy}
            >
              {copied ? (
                <Check className="animate-scale-in h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy code"}
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-zinc-950 text-zinc-100">
          {loadingFile ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
              <span>Loading source code...</span>
            </div>
          ) : fileError ? (
            <div className="animate-fade-up p-6 text-sm text-red-400">{fileError}</div>
          ) : loaded ? (
            <pre
              key={loaded.path}
              className="animate-code-reveal py-3 font-mono text-xs leading-5"
            >
              <code>
                {codeLines.map((line, idx) => {
                  const isMatch =
                    Boolean(findLower) &&
                    line.toLowerCase().includes(findLower);
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "flex min-w-max px-3 transition-colors duration-100 hover:bg-white/[0.06]",
                        isMatch &&
                          "animate-match-pulse ring-1 ring-inset ring-amber-400/35"
                      )}
                    >
                      <span
                        className={cn(
                          "mr-4 w-10 shrink-0 select-none text-right",
                          isMatch ? "font-semibold text-amber-300" : "text-zinc-500"
                        )}
                      >
                        {idx + 1}
                      </span>
                      <span className="whitespace-pre">
                        {renderHighlightedLine(line, loaded.language)}
                      </span>
                    </div>
                  );
                })}
              </code>
            </pre>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-zinc-400">
              Select a file on the left to inspect its source code.
            </div>
          )}
        </div>

        {/* Animated IDE Status Bar */}
        <div className="flex items-center justify-between border-t border-white/10 bg-zinc-900 px-4 py-1 font-mono text-[10px] text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="animate-pulse-ring h-1.5 w-1.5 rounded-full bg-emerald-400" />
              READ-ONLY
            </span>
            <span>·</span>
            <span>UTF-8</span>
            {loaded && (
              <>
                <span>·</span>
                <span className="uppercase">{loaded.language}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span>{loaded ? `Ln 1–${loaded.lines}` : "Idle"}</span>
            <span className="animate-blink inline-block h-2.5 w-1 bg-indigo-400" />
          </div>
        </div>
      </Card>
    </div>
  );
}
