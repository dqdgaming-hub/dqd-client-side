import { GoogleLogin } from "@react-oauth/google";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarHeart, Check, Eye, EyeOff, KeyRound, Lock, Mail, Phone, ShieldCheck, Ticket, Trophy, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ThemeToggle } from "../../components/Layout";
import { Button, Field, Logo } from "../../components/ui";
import { api } from "../../lib/api";
import { LIMITS } from "../../lib/constants";
import { useAuth, useSite, useToast } from "../../lib/context";
import { useSeo } from "../../lib/seo";

export const homeFor = (u) => (u?.role === "user" ? "/dashboard" : "/admin");

/** Invisible field that only bots fill in — the server's firewall bans anyone who submits it. */
export function Honeypot({ value, onChange }) {
  return (
    <div className="hp-field" aria-hidden="true">
      <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    </div>
  );
}

/* ───────────────────────── showcase panel: slow cross-fading imagery ───────────────────────── */
const SLIDES = ["/images/hero-player.webp", "/images/cat/vr.webp", "/images/hero-arcade.webp", "/images/cat/sim.webp", "/images/about.webp"];
const POINTS = [
  { icon: Ticket, text: "Instant e-tickets with QR check-in" },
  { icon: Trophy, text: "Loyalty points on every hour you play" },
  { icon: ShieldCheck, text: "Secure sign-in for players and staff" },
];

function Showcase({ caption }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 5200); return () => clearInterval(t); }, []);
  return (
    <aside className="auth-visual" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.img key={SLIDES[i]} src={SLIDES[i]} alt="" className="auth-visual-img"
          initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 1.2 }, scale: { duration: 6.5, ease: "linear" } }} />
      </AnimatePresence>
      <div className="auth-visual-shade" />
      <div className="auth-visual-body">
        <Logo size={40} />
        <div>
          <h2 className="auth-visual-title">{caption}</h2>
          <ul className="auth-points">
            {POINTS.map(({ icon: I, text }, k) => (
              <motion.li key={text} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + k * 0.1 }}>
                <span><I size={15} /></span>{text}
              </motion.li>
            ))}
          </ul>
          <div className="auth-dots">{SLIDES.map((s, k) => <span key={s} className={k === i ? "on" : ""} />)}</div>
        </div>
      </div>
    </aside>
  );
}

function Shell({ children, title, sub, caption, footer, wide }) {
  return (
    <div className="auth-page topo topo-band">
      <div className="login-scene" aria-hidden="true"><img src="/images/login.webp" alt="" /></div>
      <div className="auth-top row between">
        <Link to="/" className="btn sm ghost"><ArrowLeft size={15} /> Back to website</Link>
        <ThemeToggle />
      </div>
      <motion.div className={`auth-shell glass-panel ${wide ? "wide" : ""}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <Showcase caption={caption} />
        <main className="auth-form">
          <div className="auth-form-inner">
            <h1 className="auth-h1">{title}</h1>
            {sub && <p className="muted auth-p">{sub}</p>}
            <div style={{ marginTop: 22 }}>{children}</div>
            {footer && <div className="auth-foot">{footer}</div>}
          </div>
        </main>
      </motion.div>
    </div>
  );
}

function IconInput({ icon: I, trail, ...props }) {
  return (
    <div className="input-wrap auth-input">
      <I size={17} />
      <input className="input" {...props} />
      {trail && <span className="trail">{trail}</span>}
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder = "Password", autoComplete = "current-password" }) {
  const [show, setShow] = useState(false);
  return (
    <IconInput icon={Lock} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete}
      trail={<button type="button" className="btn icon sm ghost" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
  );
}

function ErrorBar({ text }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="auth-error" role="alert">{text}</motion.div>
      )}
    </AnimatePresence>
  );
}

function Divider() {
  return <div className="row" style={{ margin: "20px 0", gap: 12 }}><div className="divider" style={{ flex: 1, margin: 0 }} /><span className="hint">or</span><div className="divider" style={{ flex: 1, margin: 0 }} /></div>;
}

/* ───────────────────────── sign in ───────────────────────── */
export function LoginPage() {
  const [form, setForm] = useState({ identifier: "", password: "", website: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState(null); // staff 2-step: { otp_id, sent_to, dev_code }
  const [cool, setCool] = useState(0);
  const { signIn, user } = useAuth();
  useEffect(() => { if (!cool) return; const t = setTimeout(() => setCool((c) => c - 1), 1000); return () => clearTimeout(t); }, [cool]);
  const { googleId } = useSite() || {};
  const nav = useNavigate();
  const loc = useLocation();
  useSeo({ title: "Sign in", description: "Sign in to DQD Gaming Hub with your email or mobile number to book gaming slots, see e-tickets and loyalty points.", keywords: ["DQD Gaming login", "gaming slot booking account"] });
  useEffect(() => { if (user) nav(homeFor(user), { replace: true }); }, [user]); // eslint-disable-line

  // The account decides where to go: players → dashboard, staff → admin console.
  const go = (u) => {
    const from = loc.state?.from;
    const allowed = from && (u.role === "user" ? from.startsWith("/dashboard") : from.startsWith("/admin"));
    nav(allowed ? from : homeFor(u), { replace: true });
  };
  async function submit(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = (await api.post("/auth/login", form)).data;
      if (r.otp_required) { setOtp(r); setCool(30); } else go(signIn(r));
    }
    catch (ex) { setErr(ex.message); }
    finally { setBusy(false); }
  }
  async function verify(code) {
    setErr(""); setBusy(true);
    try { go(signIn((await api.post("/auth/login/verify", { otp_id: otp.otp_id, code })).data)); }
    catch (ex) { setErr(ex.message); }
    finally { setBusy(false); }
  }
  async function resend() {
    setErr("");
    try { const r = (await api.post("/auth/otp/resend", { otp_id: otp.otp_id })).data; setOtp({ ...otp, ...r }); setCool(30); }
    catch (ex) { setErr(ex.message); }
  }
  async function google(cred) {
    setErr("");
    try {
      const r = (await api.post("/auth/google", { credential: cred.credential })).data;
      if (r.otp_required) { setOtp(r); setCool(30); } else go(signIn(r));
    }
    catch (ex) { setErr(ex.message); }
  }
  if (otp) {
    return (
      <Shell title="Confirm it's you" sub={`We emailed a 6-digit code to ${otp.sent_to}. Staff accounts confirm every sign-in.`} caption="One more step for staff.">
        <div className="stack" style={{ gap: 16 }}>
          <div className="auth-badge"><KeyRound size={26} /></div>
          <OtpInput onComplete={verify} disabled={busy} />
          {otp.dev_code && <p className="hint" style={{ textAlign: "center" }}>Development mode — your code is <b className="mono">{otp.dev_code}</b></p>}
          <ErrorBar text={err} />
          <p className="hint" style={{ textAlign: "center" }}>3 wrong codes pause sign-in for 15 minutes. The code expires in a few minutes.</p>
          <div className="row" style={{ justifyContent: "center", gap: 8 }}>
            <button className="btn sm ghost" onClick={() => { setOtp(null); setErr(""); }}><ArrowLeft size={14} /> Back</button>
            <button className="btn sm" disabled={cool > 0} onClick={resend}>{cool > 0 ? `Resend in ${cool}s` : "Resend code"}</button>
          </div>
        </div>
      </Shell>
    );
  }
  return (
    <Shell title="Welcome back" sub="Sign in to your DQD account to book and manage your sessions." caption="Good to see you again."
      footer={<p className="muted">Don't have an account? <Link to="/signup" className="auth-link">Create one</Link></p>}>
      <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <Field label="Email or mobile number">
          <IconInput icon={Mail} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="you@email.com or 98765 43210" autoComplete="username" autoFocus />
        </Field>
        <Field label={<span className="row between" style={{ width: "100%" }}>Password <Link to="/forgot-password" className="auth-link" style={{ fontSize: 13 }}>Forgot password?</Link></span>}>
          <PasswordInput value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
        </Field>
        <Honeypot value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
        <ErrorBar text={err} />
        <Button className="primary lg block" loading={busy} type="submit">Sign in <ArrowRight size={17} /></Button>
      </form>
      {googleId && (
        <>
          <Divider />
          <div style={{ display: "flex", justifyContent: "center" }}><GoogleLogin onSuccess={google} onError={() => setErr("Google sign-in was cancelled.")} shape="pill" size="large" text="continue_with" width="320" /></div>
        </>
      )}
      <p className="hint auth-note"><ShieldCheck size={13} /> Players, staff and admins use the same sign-in.</p>
    </Shell>
  );
}

/* ───────────────────────── create account (3 short steps) ───────────────────────── */
const STEPS = [
  { name: "About you", fields: ["first_name", "last_name", "gender", "dob"] },
  { name: "Contact", fields: ["phone", "email"] },
  { name: "Password", fields: ["password"] },
];

function Stepper({ step, done }) {
  return (
    <ol className="stepper" aria-label="Sign-up progress">
      {STEPS.map((s, i) => {
        const state = done || i < step ? "done" : i === step ? "on" : "";
        return (
          <li key={s.name} className={state}>
            <span className="stepper-dot">{state === "done" ? <Check size={13} /> : i + 1}</span>
            <span className="stepper-label">{s.name}</span>
          </li>
        );
      })}
    </ol>
  );
}

function OtpInput({ onComplete, disabled }) {
  const [vals, setVals] = useState(Array(6).fill(""));
  const refs = useRef([]);
  const set = (i, v) => {
    const digits = v.replace(/\D/g, "");
    const next = [...vals];
    if (digits.length > 1) digits.slice(0, 6 - i).split("").forEach((d, k) => { next[i + k] = d; });
    else next[i] = digits;
    setVals(next);
    if (digits) refs.current[Math.min(5, i + digits.length)]?.focus();
    if (next.every(Boolean)) onComplete(next.join(""));
  };
  return (
    <div className="row otp-row">
      {vals.map((v, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} className={`input otp-cell ${v ? "on" : ""}`} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={6} value={v} disabled={disabled} autoFocus={i === 0} aria-label={`Digit ${i + 1}`}
          onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => { if (e.key === "Backspace" && !v && i) refs.current[i - 1]?.focus(); }} />
      ))}
    </div>
  );
}

export function SignupPage() {
  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "", email: "", password: "", gender: "", dob: "", website: "" });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [otp, setOtp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cool, setCool] = useState(0);
  const { signIn } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  useSeo({ title: "Create account", description: "Create a free DQD Gaming Hub account — earn loyalty points, get instant e-tickets and a birthday treat.", keywords: ["DQD Gaming sign up", "gaming loyalty points Kochi"] });
  useEffect(() => { if (cool <= 0) return; const t = setTimeout(() => setCool((c) => c - 1), 1000); return () => clearTimeout(t); }, [cool]);
  const f = (k) => ({ value: form[k], onChange: (e) => { setForm({ ...form, [k]: e.target.value }); setErrors((x) => ({ ...x, [k]: undefined })); } });

  const check = (s) => {
    const e = {};
    if (s === 0) {
      if (!form.first_name.trim()) e.first_name = "Please enter your first name.";
      if (!form.gender) e.gender = "Please choose an option.";
      if (!form.dob) e.dob = "Please enter your date of birth.";
    }
    if (s === 1) {
      if (form.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a valid mobile number.";
      if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address.";
    }
    if (s === 2 && form.password.length < LIMITS.minPasswordLength) e.password = `Use at least ${LIMITS.minPasswordLength} characters.`;
    setErrors(e);
    return !Object.keys(e).length;
  };

  async function submit() {
    if (!check(2)) return;
    setBusy(true);
    try {
      const r = await api.post("/auth/signup", form);
      setOtp(r.data); setCool(30);
      if (r.data.dev_code) toast.ok(`Dev mode: your code is ${r.data.dev_code}`);
    } catch (ex) {
      const fe = Object.fromEntries(Object.entries(ex.fields || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
      setErrors(fe);
      const back = STEPS.findIndex((s) => s.fields.some((k) => fe[k]));
      if (back >= 0) setStep(back);
      if (!Object.keys(fe).length) toast.error(ex.message);
    } finally { setBusy(false); }
  }
  async function verify(code) {
    setBusy(true);
    try {
      const u = signIn((await api.post("/auth/signup/verify", { otp_id: otp.otp_id, code })).data);
      toast.ok(`Welcome to DQD, ${u.first_name}!`);
      nav("/dashboard", { replace: true });
    } catch (ex) { toast.error(ex.message); }
    finally { setBusy(false); }
  }
  async function resend() {
    try { const r = await api.post("/auth/otp/resend", { otp_id: otp.otp_id }); setOtp(r.data); setCool(30); toast.ok("A new code is on its way"); if (r.data.dev_code) toast.ok(`Dev code: ${r.data.dev_code}`); }
    catch (ex) { toast.error(ex.message); }
  }

  return (
    <Shell wide title={otp ? "Verify your email" : "Create your account"} caption="Your next game night starts here."
      sub={otp ? <>Enter the 6-digit code we sent to <b>{otp.sent_to}</b>.</> : "It only takes a minute — and every hour you play earns points."}
      footer={<p className="muted">Already have an account? <Link to="/login" className="auth-link">Sign in</Link></p>}>
      <Stepper step={step} done={!!otp} />
      <Honeypot value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
      <AnimatePresence mode="wait">
        {otp ? (
          <motion.div key="otp" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stack" style={{ gap: 18, alignItems: "center", marginTop: 10 }}>
            <span className="auth-badge"><KeyRound size={24} /></span>
            <OtpInput onComplete={verify} disabled={busy} />
            <div className="row" style={{ gap: 10 }}>
              <button className="btn sm" onClick={resend} disabled={cool > 0}>{cool > 0 ? `Resend in ${cool}s` : "Resend code"}</button>
              <button className="btn sm ghost" onClick={() => { setOtp(null); setStep(0); }}>Change details</button>
            </div>
            <p className="hint">For your security, 3 incorrect codes pause verification for 5 minutes.</p>
          </motion.div>
        ) : (
          <motion.form key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.22 }}
            onSubmit={(e) => { e.preventDefault(); if (step < 2) { if (check(step)) setStep(step + 1); } else submit(); }} className="form-grid" style={{ marginTop: 6 }}>
            {step === 0 && (
              <>
                <Field label="First name" required error={errors.first_name}><IconInput icon={User} autoComplete="given-name" autoFocus {...f("first_name")} /></Field>
                <Field label="Last name" error={errors.last_name}><IconInput icon={User} autoComplete="family-name" {...f("last_name")} /></Field>
                <Field label="Gender" required error={errors.gender} className="full">
                  <div className="seg-pick">
                    {[["male", "Male"], ["female", "Female"], ["other", "Other"], ["prefer_not", "Prefer not to say"]].map(([v, l]) => (
                      <button key={v} type="button" className={form.gender === v ? "on" : ""} onClick={() => { setForm({ ...form, gender: v }); setErrors((x) => ({ ...x, gender: undefined })); }}>{l}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Date of birth" required error={errors.dob} className="full"><IconInput icon={CalendarHeart} type="date" max={new Date().toISOString().slice(0, 10)} {...f("dob")} /></Field>
              </>
            )}
            {step === 1 && (
              <>
                <Field label="Mobile number" required error={errors.phone} info="You can also sign in with this number." className="full"><IconInput icon={Phone} inputMode="tel" autoComplete="tel" placeholder="98765 43210" autoFocus {...f("phone")} /></Field>
                <Field label="Email address" required error={errors.email} info="We'll send your verification code and e-tickets here." className="full"><IconInput icon={Mail} type="email" autoComplete="email" placeholder="you@email.com" {...f("email")} /></Field>
              </>
            )}
            {step === 2 && (
              <>
                <Field label="Password" className="full" required error={errors.password} hint={`At least ${LIMITS.minPasswordLength} characters. Avoid common passwords.`}>
                  <PasswordInput value={form.password} onChange={(v) => { setForm({ ...form, password: v }); setErrors((x) => ({ ...x, password: undefined })); }} autoComplete="new-password" placeholder="Create a password" />
                </Field>
                <div className="full strength" aria-hidden="true">{[8, 10, 12].map((n, i) => <span key={n} className={form.password.length >= n ? `s${i}` : ""} />)}</div>
                <p className="hint full">By creating an account you agree to our <Link to="/terms" className="auth-link">Terms</Link>, <Link to="/rules" className="auth-link">House rules</Link> and <Link to="/privacy" className="auth-link">Privacy policy</Link>.</p>
              </>
            )}
            <div className="full row" style={{ gap: 10, marginTop: 6 }}>
              {step > 0 && <button type="button" className="btn lg" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</button>}
              <Button className="primary lg" style={{ flex: 1 }} loading={busy} type="submit">
                {step < 2 ? <>Continue <ArrowRight size={17} /></> : "Create account"}
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Shell>
  );
}

/* ───────────────────────── forgot password ───────────────────────── */
export function ForgotPage() {
  const [step, setStep] = useState(0);
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  useSeo({ title: "Reset password", noindex: true });
  async function send(e) {
    e.preventDefault(); setBusy(true);
    try { const r = await api.post("/auth/forgot", { identifier }); setOtp(r.data); setStep(1); if (r.data.dev_code) toast.ok(`Dev code: ${r.data.dev_code}`); }
    catch (ex) { toast.error(ex.message); } finally { setBusy(false); }
  }
  async function reset(e) {
    e.preventDefault(); setBusy(true);
    try { await api.post("/auth/reset", { otp_id: otp.otp_id, code, password: pw }); toast.ok("Password updated. Please sign in."); nav("/login"); }
    catch (ex) { toast.error(ex.message); } finally { setBusy(false); }
  }
  return (
    <Shell title="Reset your password" caption="Back in the game in a minute."
      sub={step ? <>If an account exists, we've sent a code to <b>{otp?.sent_to}</b>.</> : "Enter the email or mobile number linked to your account."}
      footer={<p className="muted"><Link to="/login" className="auth-link">Back to sign in</Link></p>}>
      {!step ? (
        <form onSubmit={send} className="stack">
          <IconInput icon={Mail} value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or mobile number" autoFocus />
          <Button className="primary lg block" loading={busy} type="submit">Send reset code</Button>
        </form>
      ) : (
        <form onSubmit={reset} className="stack">
          <Field label="Verification code"><IconInput icon={KeyRound} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ letterSpacing: 8, fontWeight: 700, fontSize: 18 }} /></Field>
          <Field label="New password" hint={`At least ${LIMITS.minPasswordLength} characters.`}><PasswordInput value={pw} onChange={setPw} autoComplete="new-password" placeholder="New password" /></Field>
          <Button className="primary lg block" loading={busy} type="submit" disabled={!otp?.otp_id}>Update password</Button>
        </form>
      )}
    </Shell>
  );
}
