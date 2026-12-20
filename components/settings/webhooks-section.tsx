"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Check,
  Copy,
  Loader2,
  Plus,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { toast } from "sonner";
import {
  createWebhookAction,
  deleteWebhookAction,
  testWebhookAction,
  toggleWebhookAction,
} from "@/actions/webhook";
import { WEBHOOK_EVENTS } from "@/lib/validators";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface WebhookRow {
  id: string;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  lastTriggeredAt: string | null;
  lastStatus: number | null;
}

interface WebhooksSectionProps {
  workspaceId: string;
  webhooks: WebhookRow[];
}

export function WebhooksSection({
  workspaceId,
  webhooks,
}: WebhooksSectionProps) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [events, setEvents] = React.useState<string[]>([
    "task.created",
    "task.moved",
  ]);
  const [creating, setCreating] = React.useState(false);
  const [newSecret, setNewSecret] = React.useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  function toggleEvent(ev: string) {
    setEvents((prev) =>
      prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (events.length === 0) {
      toast.error("Select at least one webhook event");
      return;
    }
    setCreating(true);
    try {
      const res = await createWebhookAction({
        workspaceId,
        name,
        url,
        events,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setNewSecret(res.data.secret);
      setName("");
      setUrl("");
      toast.success("Webhook created — copy the signing secret below!");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(hook: WebhookRow) {
    setBusyId(hook.id);
    try {
      const res = await toggleWebhookAction({
        webhookId: hook.id,
        active: !hook.active,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(hook.active ? "Webhook paused" : "Webhook enabled");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleTest(webhookId: string) {
    setBusyId(webhookId);
    try {
      const res = await testWebhookAction(webhookId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.data.status >= 200 && res.data.status < 300) {
        toast.success(`Test delivered (HTTP ${res.data.status})`);
      } else if (res.data.status === 0) {
        toast.error("Webhook unreachable (network error or timeout)");
      } else {
        toast.warning(`Endpoint responded with HTTP ${res.data.status}`);
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(webhookId: string) {
    if (!confirm("Delete this webhook endpoint permanently?")) return;
    setBusyId(webhookId);
    try {
      const res = await deleteWebhookAction(webhookId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Webhook deleted");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopySecret() {
    if (!newSecret) return;
    await navigator.clipboard.writeText(newSecret);
    setCopiedSecret(true);
    toast.success("Signing secret copied");
    setTimeout(() => setCopiedSecret(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-primary" />
          Outgoing Webhooks ({webhooks.length})
        </CardTitle>
        <CardDescription>
          Send HMAC-SHA256 signed POST notifications (`X-TaskFlow-Signature`) to Slack relays, Discord, Zapier, or custom endpoints.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleCreate} className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="wh-name">Name</Label>
              <Input
                id="wh-name"
                placeholder="Engineering Alerts"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wh-url">Endpoint URL</Label>
              <Input
                id="wh-url"
                type="url"
                placeholder="https://example.com/webhooks/taskflow"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Events</Label>
            <div className="flex flex-wrap gap-1.5">
              {WEBHOOK_EVENTS.map((ev) => {
                const active = events.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() => toggleEvent(ev)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary/10 font-medium text-foreground"
                        : "text-muted-foreground hover:bg-accent"
                    )}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={creating}>
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add webhook
            </Button>
          </div>
        </form>

        {newSecret && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
            <div className="min-w-0">
              <p className="font-medium text-emerald-700 dark:text-emerald-300">
                Signing secret (shown once — save it securely)
              </p>
              <p className="truncate font-mono">{newSecret}</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopySecret}
            >
              {copiedSecret ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy secret
            </Button>
          </div>
        )}

        {webhooks.length > 0 && (
          <div className="divide-y rounded-md border">
            {webhooks.map((hook) => {
              const isBusy = busyId === hook.id;
              const statusOk =
                hook.lastStatus !== null &&
                hook.lastStatus >= 200 &&
                hook.lastStatus < 300;
              return (
                <div
                  key={hook.id}
                  className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{hook.name}</span>
                      <Badge
                        variant={hook.active ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {hook.active ? "Active" : "Paused"}
                      </Badge>
                      {hook.lastStatus !== null && (
                        <Badge
                          variant={statusOk ? "secondary" : "destructive"}
                          className="font-mono text-[10px]"
                        >
                          {hook.lastStatus === 0
                            ? "ERR"
                            : `HTTP ${hook.lastStatus}`}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {hook.url}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hook.events.map((ev) => (
                        <span
                          key={ev}
                          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          {ev}
                        </span>
                      ))}
                      {hook.lastTriggeredAt && (
                        <span className="text-[10px] text-muted-foreground">
                          · Last sent{" "}
                          {formatDistanceToNow(new Date(hook.lastTriggeredAt), {
                            addSuffix: true,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => handleTest(hook.id)}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Ping
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => handleToggle(hook)}
                    >
                      {hook.active ? "Pause" : "Enable"}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      disabled={isBusy}
                      onClick={() => handleDelete(hook.id)}
                      aria-label={`Delete webhook ${hook.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
