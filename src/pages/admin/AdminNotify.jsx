import { motion } from "framer-motion";
import { BellRing, CheckCircle2, Filter, Mail, Megaphone, Paperclip, Search, Send, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Button, Empty, Field, Segmented, Skeleton } from "../../components/ui";
import { api, download } from "../../lib/api";
import { useToast } from "../../lib/context";
import { bytes, fmtDateTime } from "../../lib/format";
import { useSeo } from "../../lib/seo";
import { Panel } from "./AdminCore";
import { EmailUsageCard, useEmailUsage } from "../../components/EmailQuota";

const FILTERS = [
  { key: "booked_within_days", label: "Booked in the last", unit: "days", placeholder: "30" },
  { key: "completed_within_days", label: "Played (completed) in the last", unit: "days", placeholder: "60" },
  { key: "inactive_days", label: "No booking for", unit: "days", placeholder: "45", hint: "Win them back" },
  { key: "joined_within_days", label: "Joined in the last", unit: "days", placeholder: "14" },
  { key: "min_points", label: "Loyalty points at least", unit: "pts", placeholder: "100" },
];
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip";

function PlayerPicker({ selected, onChange }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  useEffect(() => {
    const t = setTimeout(() => api.get("/admin/customers", { params: { q: q || undefined, limit: 12 } }).then((r) => setRows(r.data.results || r.data || [])).catch(() => setRows([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  const has = (id) => selected.some((x) => x.id === id);
  const toggle = (u) => onChange(has(u.id) ? selected.filter((x) => x.id !== u.id) : [...selected, { id: u.id, full_name: u.full_name, email: u.email, avatar_url: u.avatar_url, avatar_preset: u.avatar_preset }]);
  return (
    <div className="stack" style={{ gap: 10 }}>
      {selected.length > 0 && (
        <div className="row wrap" style={{ gap: 6 }}>
          {selected.map((u) => <button type="button" key={u.id} className="pill ice" onClick={() => toggle(u)} title="Remove">{u.full_name || u.email} <X size={12} /></button>)}
        </div>
      )}
      <div className="input-wrap"><Search size={17} /><input className="input" placeholder="Search players by name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="pick-list">
        {rows.map((u) => (
          <button type="button" key={u.id} className={`pick-row ${has(u.id) ? "on" : ""}`} onClick={() => toggle(u)}>
            <Avatar user={u} size={30} />
            <span><b>{u.full_name || "—"}</b><small>{u.email || u.phone || "No email"}</small></span>
            {has(u.id) && <CheckCircle2 size={16} />}
          </button>
        ))}
        {!rows.length && <p className="hint" style={{ padding: 10 }}>No players found.</p>}
      </div>
    </div>
  );
}

/** Send a notification and/or email to players — everyone, a filtered group, or hand-picked people. */
export function AdminNotify() {
  useSeo({ title: "Notifications", noindex: true });
  const toast = useToast();
  const [form, setForm] = useState({ subject: "", message: "", link: "" });
  const [channels, setChannels] = useState(["in_app", "email"]);
  const [scope, setScope] = useState("all");
  const [filters, setFilters] = useState({});
  const [picked, setPicked] = useState([]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [history, setHistory] = useState(null);
  const fileRef = useRef(null);
  const { data: usage, reload: reloadUsage } = useEmailUsage();

  const audience = useMemo(() => ({ scope, ...(scope === "filtered" ? { filters } : {}), ...(scope === "selected" ? { users: picked.map((u) => u.id) } : {}) }), [scope, filters, picked]);
  const loadHistory = useCallback(() => api.get("/admin/broadcasts").then((r) => setHistory(r.data.results)).catch(() => setHistory([])), []);
  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => {
    if (scope === "selected" && !picked.length) { setPreview({ count: 0, with_email: 0, sample: [] }); return undefined; }
    const t = setTimeout(() => api.post("/admin/broadcasts/preview", { audience }).then((r) => setPreview(r.data)).catch(() => setPreview(null)), 300);
    return () => clearTimeout(t);
  }, [audience, scope, picked.length]);

  const toggleChannel = (c) => setChannels((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]));
  const setFilter = (k, v) => setFilters((f) => { const n = { ...f }; if (v === "" || v === false) delete n[k]; else n[k] = v; return n; });
  const send = async () => {
    setErrors({});
    if (!channels.length) { toast.error("Pick in-app, email or both."); return; }
    if (!confirm(`Send “${form.subject || "(no subject)"}” to ${preview?.count ?? "?"} player(s)?`)) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("subject", form.subject);
      fd.append("message", form.message);
      if (form.link) fd.append("link", form.link);
      channels.forEach((c) => fd.append("channels", c));
      fd.append("audience", JSON.stringify(audience));
      if (file) fd.append("attachment", file);
      const r = await api.post("/admin/broadcasts", fd);
      toast.ok(`Sent to ${r.data.recipients} player${r.data.recipients === 1 ? "" : "s"}${channels.includes("email") ? " — emails are going out now" : ""}`);
      setForm({ subject: "", message: "", link: "" }); setFile(null); setPicked([]);
      loadHistory();
      reloadUsage();
    } catch (ex) {
      setErrors(Object.fromEntries(Object.entries(ex.fields || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
      toast.error(ex.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid notify-grid">
        <Panel title={<><Megaphone size={16} style={{ marginRight: 6 }} /> New message</>} info="Players see in-app messages in the bell on their dashboard. Emails are sent one by one (nobody sees other addresses).">
          <div className="stack" style={{ gap: 14 }}>
            <Field label="Subject" required error={errors.subject}>
              <input className="input" maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Weekend tournament — register now" />
            </Field>
            <Field label="Message" required error={errors.message} hint={`${form.message.length} / 5000`}>
              <textarea className="textarea" rows={7} maxLength={5000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Write your note. Line breaks are kept." />
            </Field>
            <Field label="Button link (optional)" hint="Adds an “Open” button, e.g. a page on the website.">
              <input className="input" type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://…/events" />
            </Field>
            <Field label="Attachment (optional)" error={errors.attachment} hint="PDF, Word, Excel, PowerPoint, image, text or ZIP — up to 10 MB.">
              <div className="row wrap" style={{ gap: 8 }}>
                <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
                <button type="button" className="btn" onClick={() => fileRef.current?.click()}><Paperclip size={15} /> {file ? "Change file" : "Attach a document"}</button>
                {file && <span className="pill">{file.name} · {bytes(file.size)} <button type="button" className="pill-x" onClick={() => setFile(null)} aria-label="Remove attachment"><X size={12} /></button></span>}
              </div>
            </Field>
            <Field label="Send as">
              <div className="row wrap" style={{ gap: 8 }}>
                <button type="button" className={`chan ${channels.includes("in_app") ? "on" : ""}`} onClick={() => toggleChannel("in_app")}><BellRing size={16} /> In-app notification</button>
                <button type="button" className={`chan ${channels.includes("email") ? "on" : ""}`} onClick={() => toggleChannel("email")}><Mail size={16} /> Email</button>
              </div>
            </Field>
          </div>
        </Panel>

        <Panel title={<><Users size={16} style={{ marginRight: 6 }} /> Who gets it</>}>
          <div className="stack" style={{ gap: 14 }}>
            <Segmented value={scope} onChange={setScope} layoutId="notify-scope" options={[{ value: "all", label: "All players" }, { value: "filtered", label: <><Filter size={13} /> Filtered</> }, { value: "selected", label: "Pick players" }]} />
            {scope === "filtered" && (
              <div className="notify-filters">
                {FILTERS.map((f) => (
                  <label key={f.key} className="nf-row">
                    <span>{f.label}{f.hint && <small> · {f.hint}</small>}</span>
                    <span className="nf-in"><input className="input" type="number" min={0} placeholder={f.placeholder} value={filters[f.key] ?? ""} onChange={(e) => setFilter(f.key, e.target.value)} /><em>{f.unit}</em></span>
                  </label>
                ))}
                <label className="nf-check"><input type="checkbox" checked={!!filters.birthday_month} onChange={(e) => setFilter("birthday_month", e.target.checked)} /> Birthday this month</label>
                <label className="nf-check"><input type="checkbox" checked={!!filters.verified_only} onChange={(e) => setFilter("verified_only", e.target.checked)} /> Verified accounts only</label>
                <div className="input-wrap"><Search size={17} /><input className="input" placeholder="Name, email or phone contains…" value={filters.q || ""} onChange={(e) => setFilter("q", e.target.value)} /></div>
              </div>
            )}
            {scope === "selected" && <PlayerPicker selected={picked} onChange={setPicked} />}
            <div className="notify-count">
              {preview ? (
                <>
                  <b>{preview.count.toLocaleString("en-IN")}</b> player{preview.count === 1 ? "" : "s"}
                  {channels.includes("email") && <span className="hint"> · {preview.with_email.toLocaleString("en-IN")} with an email</span>}
                  {preview.sample?.length > 0 && <div className="hint" style={{ marginTop: 4 }}>{preview.sample.join(", ")}{preview.count > preview.sample.length ? "…" : ""}</div>}
                </>
              ) : <span className="hint">Counting…</span>}
            </div>
            {channels.includes("email") && usage && preview && (
              usage.remaining_bulk_today <= 0
                ? <div className="eq-warn full">Today's email limit is used up. In-app notifications go out now; the emails will be sent automatically after the limit resets.</div>
                : preview.with_email > usage.remaining_bulk_today
                  ? <div className="eq-warn">Only {usage.remaining_bulk_today} email{usage.remaining_bulk_today === 1 ? "" : "s"} can go out today. The other {preview.with_email - usage.remaining_bulk_today} will be sent automatically after the limit resets.</div>
                  : null
            )}
            <EmailUsageCard usage={usage} compact />
            <Button className="primary block" loading={busy} onClick={send} disabled={!form.subject.trim() || !form.message.trim() || !preview?.count}><Send size={16} /> Send now</Button>
          </div>
        </Panel>
      </div>

      <Panel title="Sent messages" info="Festival greetings sent automatically on festival days show up here too.">
        {!history ? <Skeleton h={160} /> : !history.length ? <Empty icon="Megaphone" title="Nothing sent yet">Your messages will be listed here.</Empty> : (
          <div className="table-wrap"><table className="t">
            <thead><tr><th>Sent</th><th>Subject</th><th>To</th><th>Channels</th><th>Read / emailed</th><th>By</th></tr></thead>
            <tbody>{history.map((b) => (
              <motion.tr key={b.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(b.created_at)}</td>
                <td><b>{b.subject}</b><div className="hint" style={{ maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.message}</div>
                  {b.attachment && <button className="btn sm ghost" style={{ marginTop: 4 }} onClick={() => download(`/admin/broadcasts/${b.id}/attachment`, b.attachment.name)}><Paperclip size={13} /> {b.attachment.name}</button>}</td>
                <td>{b.recipients}<div className="hint">{b.audience?.scope === "selected" ? "picked" : b.audience?.scope === "filtered" ? "filtered" : b.audience?.season ? "festival" : "all players"}</div></td>
                <td>{(b.channels || []).map((c) => <span key={c} className="pill" style={{ marginRight: 4 }}>{c === "email" ? <Mail size={11} /> : <BellRing size={11} />} {c === "email" ? "Email" : "In-app"}</span>)}</td>
                <td className="mono">{b.read ?? "—"} / {(b.channels || []).includes("email") ? (b.status === "sending" ? "sending…" : b.emailed) : "—"}</td>
                <td className="muted">{b.created_by || "—"}</td>
              </motion.tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}
