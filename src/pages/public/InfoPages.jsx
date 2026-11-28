import { motion } from "framer-motion";
import { ChevronDown, Clock, Gamepad2, Heart, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Arcade from "../../arcade/Arcade";
import { Reveal, SectionHead } from "../../components/ui";
import { BRAND, CONTACT, FAQ, HOURS } from "../../lib/constants";
import { useSite } from "../../lib/context";
import { openHours } from "../../lib/format";
import { businessLd, useSeo } from "../../lib/seo";

const UPDATED = "22 November 2026";

function Doc({ title, intro, sections, seo }) {
  useSeo(seo);
  return (
    <section className="container" style={{ paddingTop: 30, maxWidth: 880 }}>
      <Reveal>
        <div className="eyebrow">Legal & policies</div>
        <h1 style={{ fontSize: "var(--fs-h1)", marginTop: 12 }}>{title}</h1>
        <p className="muted" style={{ marginTop: 8 }}>Last updated {UPDATED}</p>
        {intro && <p className="text-2" style={{ marginTop: 18, fontSize: 16.5 }}>{intro}</p>}
      </Reveal>
      <div className="stack" style={{ gap: 14, marginTop: 28 }}>
        {sections.map(([h, body], i) => (
          <Reveal key={h} i={i % 4} className="card" style={{ padding: 22 }}>
            <h2 style={{ fontSize: 20, marginBottom: 10 }}>{i + 1}. {h}</h2>
            {(Array.isArray(body) ? body : [body]).map((p, j) => (
              Array.isArray(p) ? (
                <ul key={j} style={{ margin: "6px 0 0", paddingLeft: 20, color: "var(--text-2)", display: "grid", gap: 6 }}>{p.map((li) => <li key={li}>{li}</li>)}</ul>
              ) : <p key={j} className="text-2" style={{ marginTop: j ? 10 : 0 }}>{p}</p>
            ))}
          </Reveal>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 26 }}>Questions? <Link to="/contact" style={{ color: "var(--ice)" }}>Contact us</Link> — we're happy to help.</p>
    </section>
  );
}

export function RulesPage() {
  return (
    <Doc title="House rules" seo={{ title: "House Rules", description: "DQD Gaming Hub house rules — fair play, safety, zero tolerance for illegal activity." }}
      intro="DQD is a friendly space for everyone. These rules keep it safe, legal and fun. By entering or booking, you agree to follow them; staff may refuse service or ask anyone breaking them to leave without refund."
      sections={[
        ["Zero tolerance for illegal activity", [
          "The following are strictly prohibited on the premises and will be reported to the police where required:",
          ["Possession, sale or use of drugs, narcotics or any controlled substance", "Alcohol, smoking and vaping anywhere inside the venue", "Gambling, betting or wagering of money on any game or tournament", "Weapons, sharp objects, fireworks or anything dangerous", "Piracy — copying, downloading or sharing pirated games, films or software", "Hacking, cheating tools, account theft or tampering with our systems", "Harassment, threats, hate speech, or violence of any kind", "Recording or photographing other guests without their consent"],
        ]],
        ["Respect people", ["Be kind to other players and our staff. Trash talk stays friendly and in-game. Any discrimination based on gender, religion, caste, race, orientation or disability is not tolerated."]],
        ["Respect the equipment", ["Controllers, headsets, wheels and screens are shared — handle them gently. Damage caused by misuse or negligence will be charged at repair or replacement cost.", "Don't unplug, open or move equipment. Ask staff for help with any setup."]],
        ["Age & content ratings", ["Children under 13 must be accompanied by an adult. Games and films are offered according to their PEGI/ESRB/CBFC ratings — staff may decline age-inappropriate titles.", "VR and motion simulators are not recommended for children under 12, pregnant guests, or people with heart conditions, epilepsy or motion sickness."]],
        ["Private mini theatre", ["The streaming space is for private, personal viewing only. Public performance, ticketed screenings, recording or rebroadcasting content is prohibited.", "Use your own legitimate streaming subscriptions. Log out of your accounts when you leave — we are not responsible for saved sessions.", "Keep the door policy: only your booked group, up to the stated seat count."]],
        ["Food, cleanliness & safety", ["Outside food and drinks aren't allowed. Keep drinks away from consoles and keyboards. Follow staff instructions during any emergency and keep exits clear."]],
        ["Time slots", ["Sessions start and end at the booked time. Late arrival does not extend the slot when the next group is waiting. Extensions depend on availability."]],
        ["CCTV", ["Public areas (not restrooms or the inside of the private theatre during sessions) are monitored by CCTV for safety. Footage is kept for a limited period and shared only with authorities when legally required."]],
      ]} />
  );
}

export function TermsPage() {
  return (
    <Doc title="Terms & conditions" seo={{ title: "Terms & Conditions", description: "Terms and conditions for booking and using DQD Gaming Hub services." }}
      intro={`These terms apply to everyone who visits ${BRAND.name}, uses this website, or books a session, event, combo pack or the private theatre.`}
      sections={[
        ["Bookings", ["Online bookings are requests until approved by our team. You'll receive a confirmation email with a PDF e-ticket once approved. Please call us after booking to confirm your slot.", "WhatsApp (“book without sign in”) requests are confirmed only after our team replies."]],
        ["Payment", ["Payment is collected at the venue in Indian Rupees. Prices shown include applicable discounts such as happy hours. We may update prices at any time; the price shown when you booked is honoured."]],
        ["Accounts", ["You are responsible for keeping your password safe and for activity on your account. Provide accurate details. We may suspend accounts that break these terms or the house rules."]],
        ["Loyalty points", ["Points are earned when a session is checked in or completed, have no cash value, are non-transferable and may be adjusted for misuse or reversed bookings. The programme may change with notice."]],
        ["Events & tournaments", ["Event formats, schedules and prizes may change due to unforeseen circumstances. Organiser decisions on match results are final. No entry fee is a wager; prizes are rewards for skill-based competition."]],
        ["Conduct & liability", ["You must follow the house rules. Use VR and simulators at your own risk after reading safety guidance. To the extent permitted by law, our liability is limited to the amount paid for the affected booking. We're not responsible for personal belongings left unattended."]],
        ["Intellectual property", ["The DQD name, logo and website content belong to DQD Gaming Hub. Game titles and trademarks belong to their respective owners."]],
        ["Governing law", ["These terms are governed by the laws of India. Courts in Ernakulam, Kerala have jurisdiction."]],
      ]} />
  );
}

export function PrivacyPage() {
  return (
    <Doc title="Privacy policy" seo={{ title: "Privacy Policy", description: "How DQD Gaming Hub collects, uses and protects your personal data." }}
      intro="We collect only what we need to run bookings and keep the venue safe, and we never sell your data."
      sections={[
        ["What we collect", [["Account details: name, email, mobile, gender, date of birth, password (stored hashed)", "Booking details: games, times, player names and optional numbers", "Guest enquiries: mobile, optional email, chosen slot", "Technical data: IP address, device type, browser and OS, screen size, pages visited — used for security, fraud prevention and improving the site", "If you choose “Use my Google email”, we receive only the email Google shares with your consent"]]],
        ["How we use it", ["To confirm and manage bookings, send tickets and service emails, award loyalty points, prevent abuse, and understand how the site is used. Marketing messages are sent only if you opt in."]],
        ["Sharing", ["We share data only with service providers that help us operate (email delivery, hosting) under confidentiality, or when required by law."]],
        ["Security", ["Passwords are hashed, uploaded images are encrypted in our database, and backups are encrypted. Access is limited to authorised staff with role-based permissions and every action is logged."]],
        ["Retention", ["Booking and account records are kept while your account is active and as required for accounting. Technical logs are kept for a limited period."]],
        ["Your rights", ["You can view and update your profile anytime, and request a copy or deletion of your data by contacting us. Some records may be kept where the law requires."]],
        ["Children", ["Accounts are for users aged 13+. Younger players can be added as player names by a parent or guardian."]],
      ]} />
  );
}

export function CancellationPage() {
  return (
    <Doc title="Cancellation & refunds" seo={{ title: "Cancellation & Refund Policy", description: "Cancellation, rescheduling and refund policy for DQD Gaming Hub bookings." }}
      sections={[
        ["Cancelling a booking", ["Cancel from your dashboard any time before the session starts, or call us. Because payment is taken at the venue, there's nothing to refund for unpaid bookings."]],
        ["Rescheduling", ["Call or WhatsApp us at least 2 hours before your slot and we'll move it to any available time at no charge."]],
        ["Prepaid events & combos", ["If you paid in advance for an event or combo: cancellations 24+ hours before start get a full refund or credit; within 24 hours, a 50% credit; no-shows are not refunded."]],
        ["If we cancel", ["If we must cancel because of a technical fault or event change, you get a full refund or a free rebooking — your choice."]],
        ["Late arrival", ["Sessions end at the booked time. If you're late, the remaining time is still yours; unused time isn't refunded."]],
      ]} />
  );
}

export function AboutPage() {
  const { site } = useSite() || {};
  useSeo({ title: "About Us", keywords: ["about DQD Gaming Hub", "gaming lounge Kadavanthra"], description: `${BRAND.name} is a friendly gaming lounge in ${BRAND.city} — PS5, VR, sims, board games and a private theatre.`, jsonLd: businessLd(site) });
  const values = [
    [Heart, "Friendly first", "No gatekeeping. First-timers and pros get the same warm welcome."],
    [ShieldCheck, "Safe & clean", "Sanitised gear after every session, CCTV, clear house rules."],
    [Sparkles, "Always fresh", "New titles, weekly events and seasonal surprises."],
    [Users, "Built for groups", "Birthdays, dates, office teams, college squads — we've got the setup."],
  ];
  return (
    <section className="container" style={{ paddingTop: 30 }}>
      <div className="about-grid">
        <Reveal>
          <div className="eyebrow">About us</div>
          <h1 style={{ fontSize: "var(--fs-h1)", marginTop: 12 }}>A living room for<br /><span className="gradient-text">every kind of player.</span></h1>
          <p className="text-2" style={{ marginTop: 18, fontSize: 17 }}>{BRAND.name} started with a simple idea: gaming is better together. We built a calm, comfortable lounge in {BRAND.city} where friends, families and teams can play the latest titles on great screens without owning a single console.</p>
          <p className="text-2" style={{ marginTop: 12, fontSize: 17 }}>Today you can race on direct-drive sims, step into VR, battle on PS5, settle scores over board games, or book our private mini theatre for a movie night that feels like your own cinema.</p>
          <div className="row wrap" style={{ gap: 10, marginTop: 22 }}><Link to="/games" className="btn primary">Explore games</Link><Link to="/contact" className="btn">Visit us</Link></div>
        </Reveal>
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {values.map(([I, h, t], i) => (
            <Reveal key={h} i={i} className="card" style={{ padding: 20 }}>
              <span className="avatar" style={{ borderRadius: 14 }}><I size={18} /></span>
              <h3 style={{ fontSize: 17, marginTop: 12 }}>{h}</h3>
              <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>{t}</p>
            </Reveal>
          ))}
        </div>
      </div>
      <style>{`.about-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:40px;align-items:center}@media(max-width:860px){.about-grid{grid-template-columns:1fr}}`}</style>
    </section>
  );
}

export function ContactPage() {
  const { site } = useSite() || {};
  useSeo({ title: "Contact Us", keywords: ["DQD Gaming Hub contact", "gaming cafe Kochi phone", "DQD Gaming location"], description: `Call, WhatsApp or visit ${BRAND.name} at ${CONTACT.address}.`, jsonLd: businessLd(site) });
  const phone = site?.phone || CONTACT.phone;
  const wa = site?.whatsapp || CONTACT.whatsapp;
  const cards = [
    [Phone, "Call us", phone, `tel:${phone}`],
    [MessageCircle, "WhatsApp", "Chat with the front desk", `https://wa.me/${wa}`],
    [Mail, "Email", CONTACT.email, `mailto:${CONTACT.email}`],
    [MapPin, "Visit", site?.address || CONTACT.address, CONTACT.mapsUrl],
  ];
  return (
    <section className="container" style={{ paddingTop: 30 }}>
      <SectionHead page eyebrow="Contact" title="Come say hi" sub={`Open every day, ${openHours(site, HOURS)}. Walk-ins welcome when screens are free.`} />
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))" }}>
        {cards.map(([I, h, t, href], i) => (
          <Reveal key={h} i={i}>
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="card" style={{ padding: 20, display: "block", height: "100%" }}>
              <span className="avatar" style={{ borderRadius: 14 }}><I size={18} /></span>
              <h3 style={{ fontSize: 17, marginTop: 12 }}>{h}</h3>
              <p className="muted" style={{ fontSize: 14, marginTop: 4, wordBreak: "break-word" }}>{t}</p>
            </a>
          </Reveal>
        ))}
      </div>
      <Reveal className="card" style={{ marginTop: 18, overflow: "hidden", padding: 0 }}>
        <iframe title="Map to DQD Gaming Hub" src={CONTACT.mapsEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" style={{ width: "100%", height: 360, border: 0, display: "block", filter: "saturate(.9)" }} />
      </Reveal>
      <p className="hint row" style={{ marginTop: 12 }}><Clock size={13} /> Best time to call: 11 AM – 9 PM</p>
    </section>
  );
}

export function FaqPage() {
  const [open, setOpen] = useState(0);
  useSeo({
    title: "FAQ", description: "Answers to common questions about booking, payment, age limits and the private theatre at DQD Gaming Hub.",
    jsonLd: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  });
  return (
    <section className="container" style={{ paddingTop: 30, maxWidth: 820 }}>
      <SectionHead page eyebrow="Help" title="Frequently asked questions" />
      <div className="stack" style={{ gap: 10 }}>
        {FAQ.map(([q, a], i) => (
          <div key={q} className="card" style={{ padding: 0, overflow: "hidden" }}>
            <button onClick={() => setOpen(open === i ? -1 : i)} className="row between" style={{ width: "100%", padding: "18px 20px", background: "none", border: 0, cursor: "pointer", textAlign: "left", fontWeight: 700, fontSize: 16 }} aria-expanded={open === i}>
              {q}
              <motion.span animate={{ rotate: open === i ? 180 : 0 }}><ChevronDown size={18} /></motion.span>
            </button>
            <motion.div initial={false} animate={{ height: open === i ? "auto" : 0, opacity: open === i ? 1 : 0 }} style={{ overflow: "hidden" }}>
              <p className="text-2" style={{ padding: "0 20px 18px" }}>{a}</p>
            </motion.div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ArcadePage() {
  useSeo({ title: "Free Arcade", description: "Play free browser games from DQD Gaming Hub — Six Machine cricket, Penalty King, Kochi Night Drift, Pulse Breaker, Orbit Hop and Sky Stack.", keywords: ["free online games", "browser arcade", "cricket game online", "penalty shootout game"] });
  return (
    <section className="container" style={{ paddingTop: 30 }}>
      <SectionHead page eyebrow={<><Gamepad2 size={13} style={{ verticalAlign: -2 }} /> DQD Arcade</>} title="Warm up your thumbs" sub="Free, instant, no sign-in. High scores are saved on this device." />
      <Arcade />
    </section>
  );
}
