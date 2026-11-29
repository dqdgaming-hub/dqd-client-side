/** Icons referenced by name (from the API or config). Importing them explicitly keeps the bundle small. */
import {
  Archive, Baby, BadgePercent, Blocks, CalendarPlus, CalendarSearch, CalendarX, Car, CircleDot, Clapperboard, Clock, Coffee, Coins, Dice5,
  Gamepad, Gamepad2, Ghost, Glasses, History, Inbox, Joystick, Layers, Mail, MailOpen, MicVocal, Monitor, Orbit, Package, PackagePlus, Plane,
  Receipt, ScanLine, ShieldX, Smartphone, Spade, Table, Ticket, Trophy, UserPlus, Users, UtensilsCrossed,
} from "lucide-react";

export const ICONS = {
  Archive, Baby, BadgePercent, Blocks, CalendarPlus, CalendarSearch, CalendarX, Car, CircleDot, Clapperboard, Clock, Coffee, Coins, Dice5,
  Gamepad, Gamepad2, Ghost, Glasses, History, Inbox, Joystick, Layers, Mail, MailOpen, MicVocal, Monitor, Orbit, Package, PackagePlus, Plane,
  Receipt, ScanLine, ShieldX, Smartphone, Spade, Table, Ticket, Trophy, UserPlus, Users, UtensilsCrossed,
};

/** "dice-5" → "Dice5", "gamepad-2" → "Gamepad2" */
export const iconFor = (name, fallback = Gamepad2) => {
  const key = String(name || "").split("-").map((p) => (p ? p[0].toUpperCase() + p.slice(1) : "")).join("");
  return ICONS[key] || ICONS[name] || fallback;
};
