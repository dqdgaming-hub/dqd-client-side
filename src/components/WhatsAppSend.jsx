import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { useToast } from "../lib/context";
import { Button, Field } from "./ui";

/**
 * "Send on WhatsApp" for a booking (admin only).
 * Opens a chat with the customer, pre-filled with the booking details and the e-ticket link.
 * If the customer has no number on file, asks for their WhatsApp number first (saved to their account).
 */
export default function WhatsAppSend({ code, phone, url: readyUrl, className = "whatsapp", onPhoneSaved }) {
  const toast = useToast();
  const [num, setNum] = useState("");
  const [busy, setBusy] = useState(false);
  const missing = !phone;

  async function send() {
    if (readyUrl && !missing) { window.open(readyUrl, "_blank", "noopener"); return; }
    if (missing && num.replace(/\D/g, "").length < 10) { toast.error("Enter the customer's WhatsApp number."); return; }
    // Open the tab now (inside the click) so popup blockers allow it, then point it at WhatsApp.
    const w = window.open("", "_blank");
    setBusy(true);
    try {
      const r = await api.post(`/admin/bookings/${code}/whatsapp`, missing ? { whatsapp_phone: num } : {});
      if (w) { w.opener = null; w.location.href = r.data.whatsapp_url; } else window.location.href = r.data.whatsapp_url;
      if (missing) onPhoneSaved?.(r.data.whatsapp_phone);
    } catch (e) {
      w?.close();
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      {missing && (
        <Field label="Customer's WhatsApp number" info="No mobile number on this account yet — it will be saved to their profile.">
          <input className="input" inputMode="tel" placeholder="98765 43210" value={num} onChange={(e) => setNum(e.target.value)} />
        </Field>
      )}
      <Button className={className} loading={busy} onClick={send}><MessageCircle size={16} /> Send on WhatsApp</Button>
    </div>
  );
}
