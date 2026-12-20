"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Copy, ImagePlus, Megaphone, Monitor, Pause, Play, Plus, Send, Smartphone, Trash2, X } from "lucide-react";
import { uploadProductImages } from "@/lib/cloudinary/upload";
import {
  deletePromotion,
  fetchAudienceCount,
  fetchPromotions,
  publishPost,
  savePromotion,
  sendNextPromotionBatch,
  sendTestPromotion,
} from "@/lib/promotions/client";
import { renderPromotionEmail } from "@/lib/promotions/email-template";
import {
  BODY_MAX,
  HEADLINE_MAX,
  SUBJECT_MAX,
  type Promotion,
  type PromotionChannel,
  type PromotionInput,
  type PromotionStatus,
} from "@/lib/promotions/types";

/** Form state. Dates use the browser's datetime-local format and are converted on save. */
interface Draft {
  id: string | null;
  channel: PromotionChannel;
  name: string;
  subject: string;
  preheader: string;
  headline: string;
  body: string;
  heroImageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerStart: string;
  bannerEnd: string;
}

const EMPTY_DRAFT: Draft = {
  id: null,
  channel: "email",
  name: "",
  subject: "",
  preheader: "",
  headline: "",
  body: "",
  heroImageUrl: "",
  ctaLabel: "",
  ctaUrl: "",
  bannerEnabled: false,
  bannerText: "",
  bannerStart: "",
  bannerEnd: "",
};

const STATUS_LABEL: Record<PromotionStatus, string> = { draft: "Draft", sending: "Sending", sent: "Sent", published: "Published" };
const STATUS_CLASS: Record<PromotionStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  sending: "bg-blue-100 text-blue-800",
  sent: "bg-emerald-100 text-emerald-800",
  published: "bg-emerald-100 text-emerald-800",
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromPromotion(p: Promotion): Draft {
  return {
    id: p.id,
    channel: p.channel,
    name: p.name,
    subject: p.subject,
    preheader: p.preheader,
    headline: p.headline,
    body: p.body,
    heroImageUrl: p.heroImageUrl,
    ctaLabel: p.ctaLabel,
    ctaUrl: p.ctaUrl,
    bannerEnabled: p.banner.enabled,
    bannerText: p.banner.text,
    bannerStart: toLocalInput(p.banner.startsAt),
    bannerEnd: toLocalInput(p.banner.endsAt),
  };
}

function toInput(d: Draft): PromotionInput {
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  return {
    name: d.name,
    channel: d.channel,
    subject: d.subject,
    preheader: d.preheader,
    headline: d.headline,
    body: d.body,
    heroImageUrl: d.heroImageUrl,
    ctaLabel: d.ctaLabel,
    ctaUrl: d.ctaUrl,
    banner: { enabled: d.bannerEnabled, text: d.bannerText, startsAt: iso(d.bannerStart), endsAt: iso(d.bannerEnd) },
  };
}

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#DED9D0] bg-white px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none disabled:bg-[#F7F5F2] disabled:text-ink-muted";

/** Copyable link to a promotion's own page. Pasting it on social media shows the promotion's preview. */
function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard is blocked; the link is still shown below.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-xl border border-[#E6E1D8] bg-[#F7F5F2] px-3 py-2 text-xs text-ink">{path}</code>
      <button type="button" onClick={copy} className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A]">
        {copied ? "Copied" : "Copy link"}
      </button>
      <a href={path} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
        Open
      </a>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E6E1D8] bg-white p-5">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, count, max, children }: { label: string; count?: number; max?: number; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {label}
        {max !== undefined && <span className="font-normal normal-case tracking-normal">{(count ?? 0)}/{max}</span>}
      </span>
      {children}
    </label>
  );
}

/** Admin: write, preview and send promotional emails, and manage the storefront banner. */
export function AdminPromotionsPanel() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<PromotionStatus>("draft");
  const [stats, setStats] = useState({ sent: 0, failed: 0, total: 0 });
  const [dirty, setDirty] = useState(false);
  const [audience, setAudience] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [running, setRunning] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "phone">("desktop");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pauseRef = useRef(false);

  const isPost = draft?.channel === "post_only";
  // Email promotions lock once sending starts. Posts stay editable; their live state follows publish.
  const locked = !!draft && !isPost && status !== "draft";

  useEffect(() => {
    let active = true;
    fetchPromotions()
      .then((list) => {
        if (active) setPromotions(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load promotions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function reloadList() {
    try {
      setPromotions(await fetchPromotions());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load promotions.");
    }
  }

  function openNew(channel: PromotionChannel) {
    setDraft({ ...EMPTY_DRAFT, channel });
    setStatus("draft");
    setStats({ sent: 0, failed: 0, total: 0 });
    setDirty(false);
    setError(null);
    setNotice(null);
    fetchAudienceCount().then(setAudience).catch(() => setAudience(null));
  }

  function openExisting(p: Promotion) {
    setDraft(fromPromotion(p));
    setStatus(p.status);
    setStats({ sent: p.stats.sent, failed: p.stats.failed, total: p.stats.total });
    setDirty(false);
    setError(null);
    setNotice(null);
    if (p.status === "draft") fetchAudienceCount().then(setAudience).catch(() => setAudience(null));
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    setDirty(true);
  }

  async function save(): Promise<Draft | null> {
    if (!draft) return null;
    setSaving(true);
    setError(null);
    try {
      const saved = await savePromotion(draft.id, toInput(draft));
      const next = { ...draft, id: saved.id };
      setDraft(next);
      setDirty(false);
      setNotice("Draft saved.");
      await reloadList();
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleImage(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const [image] = await uploadProductImages([file], draft?.headline || draft?.name || "Promotion", "promotion");
      if (image) update("heroImageUrl", image.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function sendTest() {
    const saved = dirty || !draft?.id ? await save() : draft;
    if (!saved?.id) return;
    setError(null);
    try {
      await sendTestPromotion(saved.id);
      setNotice("Test sent to your admin email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test failed.");
    }
  }

  /** Sends batches until the list is done, or until the admin pauses. Resumable from the last batch. */
  async function runSend(id: string) {
    setRunning(true);
    setError(null);
    pauseRef.current = false;
    try {
      let current = { ...stats };
      while (!pauseRef.current) {
        const result = await sendNextPromotionBatch(id);
        current = {
          sent: current.sent + result.sent,
          failed: current.failed + result.failed,
          total: result.total || current.total,
        };
        setStats(current);
        if (result.done) {
          setStatus("sent");
          setNotice(`Finished. ${current.sent} sent, ${current.failed} failed.`);
          break;
        }
      }
      if (pauseRef.current) setNotice("Paused. Resume to continue from where it stopped.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sending stopped. You can resume.");
    } finally {
      setRunning(false);
      await reloadList();
    }
  }

  async function startSend() {
    setConfirmOpen(false);
    const saved = dirty || !draft?.id ? await save() : draft;
    if (!saved?.id) return;
    setStatus("sending");
    await runSend(saved.id);
  }

  function resumeSend() {
    if (draft?.id) void runSend(draft.id);
  }

  function pauseSend() {
    pauseRef.current = true;
  }

  /** Publishes or unpublishes a post. Saves unsaved changes first so the storefront shows the latest version. */
  async function setPublished(published: boolean) {
    const saved = dirty || !draft?.id ? await save() : draft;
    if (!saved?.id) return;
    setError(null);
    try {
      const next = await publishPost(saved.id, published);
      setStatus(next.status);
      setNotice(
        published ? "Published. It is now on the storefront and the Offers page." : "Unpublished. It has been removed from the storefront.",
      );
      await reloadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this post.");
    }
  }

  async function remove() {
    if (!draft?.id) return;
    if (!window.confirm("Delete this draft? This cannot be undone.")) return;
    try {
      await deletePromotion(draft.id);
      setDraft(null);
      await reloadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  function duplicate() {
    if (!draft) return;
    setDraft({ ...draft, id: null, name: `${draft.name} (copy)` });
    setStatus("draft");
    setStats({ sent: 0, failed: 0, total: 0 });
    setDirty(true);
    setNotice("Copied to a new draft. Edit it and send when ready.");
    fetchAudienceCount().then(setAudience).catch(() => setAudience(null));
  }

  const preview = useMemo(() => {
    if (!draft) return "";
    return renderPromotionEmail(
      {
        subject: draft.subject,
        preheader: draft.preheader,
        headline: draft.headline,
        body: draft.body,
        heroImageUrl: draft.heroImageUrl,
        ctaLabel: draft.ctaLabel,
        ctaUrl: draft.ctaUrl,
      },
      "#",
    ).html;
  }, [draft]);

  const percent = stats.total > 0 ? Math.min(100, Math.round(((stats.sent + stats.failed) / stats.total) * 100)) : 0;

  if (!draft) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">Promotions</h2>
            <p className="mt-1 text-sm text-ink-muted">Write an email with images and a button, preview it, and send it to your customers.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openNew("post_only")} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
              <Plus className="h-4 w-4" /> New post
            </button>
            <button type="button" onClick={() => openNew("email")} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A]">
              <Plus className="h-4 w-4" /> New promotion
            </button>
          </div>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {loading ? (
          <p className="text-sm text-ink-muted">Loading promotions...</p>
        ) : promotions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DED9D0] bg-white px-6 py-16 text-center">
            <Megaphone className="mx-auto h-8 w-8 text-ink-muted" />
            <p className="mt-3 font-semibold text-ink">No promotions yet</p>
            <p className="mt-1 text-sm text-ink-muted">Create your first one to reach customers by email and on the storefront banner.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {promotions.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openExisting(p)}
                className="group overflow-hidden rounded-2xl border border-[#E6E1D8] bg-white text-left transition hover:border-ink hover:shadow-sm"
              >
                <div className="aspect-[16/9] w-full bg-[#F7F5F2]">
                  {p.heroImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.heroImageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-ink-muted">
                      <Megaphone className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold text-ink">{p.name}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[p.status]}`}>{STATUS_LABEL[p.status]}</span>
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-muted">{p.channel === "post_only" ? `Post, no email · ${p.headline}` : p.subject}</p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-muted">
                    {p.status !== "draft" && <span>{p.stats.sent} sent</span>}
                    {p.stats.failed > 0 && <span className="text-red-700">{p.stats.failed} failed</span>}
                    {p.banner.enabled && <span className="font-semibold text-emerald-700">Banner on</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setDraft(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DED9D0] bg-white hover:bg-[#F7F5F2]" aria-label="Back to promotions">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{draft.name || "New promotion"}</h2>
            <p className="text-xs text-ink-muted">{dirty && !locked ? "Unsaved changes" : locked ? "Sent. Read only." : "All changes saved"}</p>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
        </div>
        {!locked && (
          <div className="flex flex-wrap gap-2">
            {draft.id && (
              <button type="button" onClick={remove} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
            <button type="button" onClick={save} disabled={saving || !dirty} className="h-10 rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2] disabled:opacity-50">
              {saving ? "Saving..." : "Save draft"}
            </button>
          </div>
        )}
        {locked && (
          <button type="button" onClick={duplicate} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-4 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
            <Copy className="h-4 w-4" /> Duplicate
          </button>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && !error && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Section title="Details" hint="Only you see the name. Customers see the subject line.">
            <Field label="Internal name">
              <input className={inputClass} value={draft.name} disabled={locked} onChange={(e) => update("name", e.target.value)} placeholder="Eid sale 2027" />
            </Field>
            {!isPost && <Field label="Email subject" count={draft.subject.length} max={SUBJECT_MAX}>
              <input className={inputClass} value={draft.subject} disabled={locked} maxLength={SUBJECT_MAX} onChange={(e) => update("subject", e.target.value)} placeholder="Up to 30% off this weekend" />
            </Field>}
            {!isPost && <Field label="Preview text" count={draft.preheader.length} max={150}>
              <input className={inputClass} value={draft.preheader} disabled={locked} maxLength={150} onChange={(e) => update("preheader", e.target.value)} placeholder="Shown next to the subject in the inbox" />
            </Field>}
          </Section>

          <Section title="Content">
            <Field label="Headline" count={draft.headline.length} max={HEADLINE_MAX}>
              <input className={inputClass} value={draft.headline} disabled={locked} maxLength={HEADLINE_MAX} onChange={(e) => update("headline", e.target.value)} placeholder="New season, new shoes" />
            </Field>
            <Field label="Message" count={draft.body.length} max={BODY_MAX}>
              <textarea className={`${inputClass} min-h-40 resize-y`} value={draft.body} disabled={locked} maxLength={BODY_MAX} onChange={(e) => update("body", e.target.value)} placeholder={"Write a paragraph.\n\nLeave a blank line to start a new paragraph."} />
            </Field>
          </Section>

          <Section title="Image" hint="Email: about 1200 × 675 px. Shop page advert: 1200 × 400 px (3:1). Keep text away from the edges. Share previews are padded to 1200 × 630 so the whole poster shows.">
            {draft.heroImageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-[#E6E1D8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={draft.heroImageUrl} alt="" className="aspect-[16/9] w-full object-cover" />
                {!locked && (
                  <div className="absolute right-3 top-3 flex gap-2">
                    <label className="cursor-pointer rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow hover:bg-[#F7F5F2]">
                      Replace
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])} />
                    </label>
                    <button type="button" onClick={() => update("heroImageUrl", "")} className="rounded-full bg-white p-1.5 text-ink shadow hover:bg-[#F7F5F2]" aria-label="Remove image">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <label className={`flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DED9D0] bg-[#FBFAF7] text-sm text-ink-muted ${locked ? "" : "cursor-pointer hover:border-ink"}`}>
                <ImagePlus className="h-6 w-6" />
                {uploading ? "Uploading..." : "Choose an image"}
                {!locked && <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => handleImage(e.target.files?.[0])} />}
              </label>
            )}
          </Section>

          <Section title="Button" hint="Optional. Leave both blank for no button.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button text" count={draft.ctaLabel.length} max={40}>
                <input className={inputClass} value={draft.ctaLabel} disabled={locked} maxLength={40} onChange={(e) => update("ctaLabel", e.target.value)} placeholder="Shop the sale" />
              </Field>
              <Field label="Button link">
                <input className={inputClass} value={draft.ctaUrl} disabled={locked} onChange={(e) => update("ctaUrl", e.target.value)} placeholder="https://www.ogobestboutique.com.ng/shop" />
              </Field>
            </div>
          </Section>

          <Section title="Store banner" hint="Shows a strip across the top of the storefront while it is live.">
            {!isPost && <div className="flex items-center justify-between rounded-xl border border-[#E6E1D8] px-4 py-3">
              <span className="text-sm font-semibold text-ink">Show on the storefront</span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.bannerEnabled}
                disabled={locked}
                onClick={() => update("bannerEnabled", !draft.bannerEnabled)}
                className={`relative h-6 w-11 rounded-full transition disabled:opacity-50 ${draft.bannerEnabled ? "bg-ink" : "bg-[#DED9D0]"}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${draft.bannerEnabled ? "left-5" : "left-0.5"}`} />
              </button>
            </div>}
            <Field label="Banner text" count={draft.bannerText.length} max={120}>
              <input className={inputClass} value={draft.bannerText} disabled={locked} maxLength={120} onChange={(e) => update("bannerText", e.target.value)} placeholder="Free delivery in Lagos this weekend" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts (optional)">
                <input type="datetime-local" className={inputClass} value={draft.bannerStart} disabled={locked} onChange={(e) => update("bannerStart", e.target.value)} />
              </Field>
              <Field label="Ends (optional)">
                <input type="datetime-local" className={inputClass} value={draft.bannerEnd} disabled={locked} onChange={(e) => update("bannerEnd", e.target.value)} />
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <Section title="Preview" hint="This is exactly what customers receive.">
            <div className="flex justify-end gap-1">
              <button type="button" onClick={() => setViewport("desktop")} className={`rounded-full p-2 ${viewport === "desktop" ? "bg-ink text-white" : "text-ink-muted hover:bg-[#F7F5F2]"}`} aria-label="Desktop preview">
                <Monitor className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setViewport("phone")} className={`rounded-full p-2 ${viewport === "phone" ? "bg-ink text-white" : "text-ink-muted hover:bg-[#F7F5F2]"}`} aria-label="Phone preview">
                <Smartphone className="h-4 w-4" />
              </button>
            </div>
            <div className="mx-auto overflow-hidden rounded-xl border border-[#E6E1D8] bg-[#F6F4EF]" style={{ width: viewport === "phone" ? 375 : "100%" }}>
              <iframe title="Email preview" srcDoc={preview} className="h-[620px] w-full bg-[#F6F4EF]" sandbox="" />
            </div>
          </Section>

          {!isPost && <Section title="Send" hint="Sent from promotions@ogobestboutique.com.ng. Customers who unsubscribed are skipped.">
            {status === "sent" && (
              <div className="grid grid-cols-3 gap-3 text-center">
                <Stat label="Sent" value={stats.sent} />
                <Stat label="Failed" value={stats.failed} tone={stats.failed > 0 ? "bad" : undefined} />
                <Stat label="Audience" value={stats.total} />
              </div>
            )}

            {status !== "draft" && status === "sending" && (
              <div>
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>
                    {stats.sent} sent, {stats.failed} failed of {stats.total}
                  </span>
                  <span>{percent}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EEEBE5]">
                  <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${percent}%` }} />
                </div>
              </div>
            )}

            {status === "draft" && (
              <>
                <p className="text-sm text-ink">
                  Sends to <strong>{audience === null ? "..." : audience.toLocaleString("en-NG")}</strong> customers.
                </p>
                <p className="text-xs text-ink-muted">
                  Email providers limit how many messages can go out each day. If you hit the limit, sending pauses and you can resume tomorrow.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={sendTest} disabled={!draft.subject || !draft.headline || saving} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-4 text-sm font-semibold text-ink hover:bg-[#F7F5F2] disabled:opacity-50">
                    <Send className="h-4 w-4" /> Send test to me
                  </button>
                  <button type="button" onClick={() => setConfirmOpen(true)} disabled={!draft.subject || !draft.headline || saving || running} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50">
                    <Megaphone className="h-4 w-4" /> Send to customers
                  </button>
                </div>
              </>
            )}

            {status === "sending" && (
              <div className="flex flex-wrap gap-2">
                {running ? (
                  <button type="button" onClick={pauseSend} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-4 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                ) : (
                  <button type="button" onClick={resumeSend} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A]">
                    <Play className="h-4 w-4" /> Resume sending
                  </button>
                )}
                {running && <span className="self-center text-xs text-ink-muted">Sending in batches. Keep this page open.</span>}
              </div>
            )}
          </Section>}

          {draft.id && (
            <Section title="Share link" hint="Paste this link anywhere. It previews the promotion's image and headline. It works while the promotion is live.">
              <ShareLink path={`/offers/${draft.id}`} />
            </Section>
          )}

          {isPost && (
            <Section title="Publish" hint="Posts appear on the storefront and the Offers page. They are never emailed.">
              <p className="text-sm text-ink">
                {status === "published" ? "Live on the storefront now." : "Not published yet. Customers cannot see it."}
              </p>
              <div className="flex flex-wrap gap-2">
                {status === "published" ? (
                  <button type="button" onClick={() => setPublished(false)} className="h-10 rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
                    Unpublish
                  </button>
                ) : (
                  <button type="button" onClick={() => setPublished(true)} disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50">
                    <Megaphone className="h-4 w-4" /> Publish
                  </button>
                )}
                <a href="/offers" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
                  View Offers page
                </a>
              </div>
            </Section>
          )}
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Send this promotion?</h3>
            <p className="mt-2 text-sm text-ink-muted">
              &ldquo;{draft.subject}&rdquo; goes to <strong className="text-ink">{audience === null ? "your customers" : audience.toLocaleString("en-NG")}</strong> customers. Once it starts, the content is locked.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="h-10 rounded-full border border-[#DED9D0] px-5 text-sm font-semibold text-ink hover:bg-[#F7F5F2]">
                Cancel
              </button>
              <button type="button" onClick={startSend} className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2A2A2A]">
                Send now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "bad" }) {
  return (
    <div className="rounded-xl bg-[#F7F5F2] px-3 py-3">
      <p className={`text-xl font-bold ${tone === "bad" ? "text-red-700" : "text-ink"}`}>{value.toLocaleString("en-NG")}</p>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  );
}
