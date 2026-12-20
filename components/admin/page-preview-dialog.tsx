"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { renderHighlightedLine } from "@/components/admin/code-highlighter";

type ViewportMode = "desktop" | "tablet" | "mobile";
type PreviewTab = "live" | "code";

const VIEWPORT_WIDTHS: Record<ViewportMode, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "390px",
};

function isSafeRelativePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//");
}

export interface PreviewTarget {
  title: string;
  path: string;
  isJson?: boolean;
  downloadable?: boolean;
  sourceFile?: string;
  workspaceSlug?: string;
}

interface PagePreviewDialogProps {
  target: PreviewTarget | null;
  onClose: () => void;
}

export function PagePreviewDialog({ target, onClose }: PagePreviewDialogProps) {
  const [tab, setTab] = React.useState<PreviewTab>("live");
  const [viewport, setViewport] = React.useState<ViewportMode>("desktop");
  const [iframeKey, setIframeKey] = React.useState(0);
  const [iframeLoading, setIframeLoading] = React.useState(true);
  const [jsonText, setJsonText] = React.useState<string | null>(null);
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [jsonLoading, setJsonLoading] = React.useState(false);

  const [codeText, setCodeText] = React.useState<string | null>(null);
  const [codeLines, setCodeLines] = React.useState(0);
  const [codeError, setCodeError] = React.useState<string | null>(null);
  const [codeLoading, setCodeLoading] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);

  const safePath = target && isSafeRelativePath(target.path) ? target.path : null;
  const hasCode = Boolean(target?.sourceFile && target?.workspaceSlug);

  const [prevTarget, setPrevTarget] = React.useState<PreviewTarget | null>(target);
  if (prevTarget !== target) {
    setPrevTarget(target);
    setTab("live");
    setCodeText(null);
    setCodeError(null);
  }

  React.useEffect(() => {
    if (!target || !safePath || !target.isJson) return;
    let cancelled = false;

    async function loadJson() {
      setJsonLoading(true);
      setJsonError(null);
      setJsonText(null);
      try {
        const res = await fetch(safePath!, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (!cancelled) {
          setJsonText(JSON.stringify(data, null, 2));
        }
      } catch (err) {
        if (!cancelled) {
          setJsonError(
            err instanceof Error ? err.message : "Failed to load JSON preview"
          );
        }
      } finally {
        if (!cancelled) {
          setJsonLoading(false);
        }
      }
    }

    void loadJson();
    return () => {
      cancelled = true;
    };
  }, [target, safePath, iframeKey]);

  React.useEffect(() => {
    if (tab !== "code" || !target?.sourceFile || !target?.workspaceSlug) return;
    let cancelled = false;

    async function loadCode() {
      setCodeLoading(true);
      setCodeError(null);
      try {
        const res = await fetch(
          `/api/admin/source?slug=${encodeURIComponent(
            target!.workspaceSlug!
          )}&file=${encodeURIComponent(target!.sourceFile!)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        if (!cancelled) {
          setCodeText(data.content);
          setCodeLines(data.lines ?? 0);
        }
      } catch (err) {
        if (!cancelled) {
          setCodeError(
            err instanceof Error ? err.message : "Failed to load source code"
          );
        }
      } finally {
        if (!cancelled) {
          setCodeLoading(false);
        }
      }
    }

    void loadCode();
    return () => {
      cancelled = true;
    };
  }, [tab, target]);

  function handleReload() {
    if (tab === "live" && !target?.isJson) {
      setIframeLoading(true);
    }
    setIframeKey((k) => k + 1);
  }

  async function handleCopyCode() {
    if (!codeText) return;
    await navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    toast.success(`Copied ${target?.sourceFile}`);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  const lines = React.useMemo(
    () => (codeText ? codeText.split(/\r?\n/) : []),
    [codeText]
  );

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[88vh] w-[96vw] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5 pr-12">
          <div className="flex min-w-0 items-center gap-2.5">
            {tab === "code" ? (
              <Code2 className="h-4 w-4 shrink-0 text-primary" />
            ) : (
              <Eye className="h-4 w-4 shrink-0 text-primary" />
            )}
            <DialogTitle className="truncate text-sm font-semibold">
              {target?.title ?? "Page Preview"}
            </DialogTitle>
            {tab === "code" && target?.sourceFile ? (
              <code className="hidden truncate rounded border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground md:inline">
                {target.sourceFile}
              </code>
            ) : safePath ? (
              <code className="hidden truncate rounded border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground md:inline">
                {safePath}
              </code>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasCode && (
              <div className="inline-flex rounded-md border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setTab("live")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                    tab === "live"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Eye className="h-3 w-3" />
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setTab("code")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                    tab === "code"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Code2 className="h-3 w-3" />
                  Code
                </button>
              </div>
            )}

            {tab === "live" && !target?.isJson && (
              <div className="inline-flex rounded-md border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  className={cn(
                    "rounded px-2 py-1 text-xs transition-colors cursor-pointer",
                    viewport === "desktop"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title="Desktop viewport (100%)"
                  aria-label="Desktop viewport"
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("tablet")}
                  className={cn(
                    "rounded px-2 py-1 text-xs transition-colors cursor-pointer",
                    viewport === "tablet"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title="Tablet viewport (768px)"
                  aria-label="Tablet viewport"
                >
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  className={cn(
                    "rounded px-2 py-1 text-xs transition-colors cursor-pointer",
                    viewport === "mobile"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title="Mobile viewport (390px)"
                  aria-label="Mobile viewport"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {tab === "code" ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs"
                  disabled={!codeText}
                  onClick={handleCopyCode}
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedCode ? "Copied" : "Copy"}
                </Button>
                {target?.workspaceSlug && target?.sourceFile && (
                  <Button
                    asChild
                    size="sm"
                    variant="default"
                    className="h-7 px-2.5 text-xs"
                  >
                    <Link
                      href={`/${target.workspaceSlug}/admin/code?file=${encodeURIComponent(
                        target.sourceFile
                      )}`}
                      onClick={onClose}
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Open Explorer
                    </Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={handleReload}
                  aria-label="Reload preview"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </Button>

                {safePath && target?.downloadable && (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                  >
                    <a href={safePath} download>
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  </Button>
                )}

                {safePath && (
                  <Button
                    asChild
                    size="sm"
                    variant="default"
                    className="h-7 px-2.5 text-xs"
                  >
                    <a href={safePath} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open page
                    </a>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {tab === "code" ? (
          <div key="tab-code" className="animate-code-reveal flex flex-1 flex-col overflow-hidden bg-zinc-950 text-zinc-100">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-1.5 text-[11px] text-zinc-400">
              <span className="font-mono">{target?.sourceFile}</span>
              <span>{codeLines > 0 ? `${codeLines} lines` : ""}</span>
            </div>
            <div className="flex-1 overflow-auto">
              {codeLoading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  Loading source code...
                </div>
              ) : codeError ? (
                <p className="p-6 text-sm text-red-400">{codeError}</p>
              ) : (
                <pre className="py-3 font-mono text-xs leading-5">
                  <code>
                    {lines.map((line, idx) => (
                      <div
                        key={idx}
                        className="flex min-w-max px-3 hover:bg-white/5"
                      >
                        <span className="mr-4 w-10 shrink-0 select-none text-right text-zinc-500">
                          {idx + 1}
                        </span>
                        <span className="whitespace-pre">
                          {renderHighlightedLine(line, target?.sourceFile?.endsWith(".css") ? "css" : "tsx")}
                        </span>
                      </div>
                    ))}
                  </code>
                </pre>
              )}
            </div>
          </div>
        ) : (
          <div key="tab-live" className="animate-fade-in relative flex flex-1 items-stretch justify-center overflow-auto bg-muted/30 p-3">
            {!safePath ? (
              <div className="flex items-center justify-center text-sm text-muted-foreground">
                Preview is only available for internal application routes.
              </div>
            ) : target?.isJson ? (
              <div className="w-full overflow-auto rounded-lg border bg-card p-4">
                {jsonLoading ? (
                  <div className="flex h-full min-h-[200px] items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Loading JSON preview...
                  </div>
                ) : jsonError ? (
                  <p className="text-sm text-destructive">
                    Failed to load preview: {jsonError}
                  </p>
                ) : (
                  <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-foreground">
                    {jsonText}
                  </pre>
                )}
              </div>
            ) : (
              <div
                className="relative h-full overflow-hidden rounded-lg border bg-background shadow-lg transition-[width] duration-300 ease-out"
                style={{ width: VIEWPORT_WIDTHS[viewport], maxWidth: "100%" }}
              >
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-background/80 text-sm text-muted-foreground backdrop-blur-[2px]">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Loading {target?.title}...
                  </div>
                )}
                <iframe
                  key={`${safePath}-${iframeKey}`}
                  src={safePath}
                  title={`Preview of ${target?.title}`}
                  className="h-full w-full border-0 bg-background"
                  onLoad={() => setIframeLoading(false)}
                />
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface PagePreviewButtonProps {
  title: string;
  path: string;
  label?: string;
  size?: "sm" | "icon";
  variant?: "outline" | "ghost" | "secondary";
  isJson?: boolean;
  downloadable?: boolean;
  sourceFile?: string;
  workspaceSlug?: string;
  className?: string;
}

export function PagePreviewButton({
  title,
  path,
  label = "Preview",
  size = "sm",
  variant = "outline",
  isJson = false,
  downloadable = false,
  sourceFile,
  workspaceSlug,
  className,
}: PagePreviewButtonProps) {
  const [openTarget, setOpenTarget] = React.useState<PreviewTarget | null>(null);

  return (
    <>
      <Button
        type="button"
        size={size}
        variant={variant}
        className={className}
        onClick={() =>
          setOpenTarget({
            title,
            path,
            isJson,
            downloadable,
            sourceFile,
            workspaceSlug,
          })
        }
        aria-label={`Preview ${title}`}
        title={`Preview ${title}`}
      >
        <Eye className="h-3.5 w-3.5" />
        {size !== "icon" && <span>{label}</span>}
      </Button>

      <PagePreviewDialog
        target={openTarget}
        onClose={() => setOpenTarget(null)}
      />
    </>
  );
}
