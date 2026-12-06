import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { iconFor } from "../components/icons";
import { GAMES } from "./games";
import * as sound from "./sound";

const best = {
  get: (k) => { try { return Number(localStorage.getItem(`dqd-best-${k}`)) || 0; } catch { return 0; } },
  set: (k, v) => { try { localStorage.setItem(`dqd-best-${k}`, String(v)); } catch { /* ignore */ } },
};

/** Card cover: a real frame of the game itself (self-playing attract mode, ~2 s in) — no stock images. */
function LiveCover({ game, height }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = cv.getBoundingClientRect();
      cv.width = Math.max(1, r.width * dpr);
      cv.height = Math.max(1, r.height * dpr);
      const g = cv.getContext("2d");
      const inst = game.make(g, { W: cv.width, H: cv.height, dpr: dpr * 0.8, demo: true, score: () => {}, over: () => {} });
      let frames = 0;
      let raf;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      // fast-forward into the action, then keep it gently alive while the card is on screen
      for (let i = 0; i < 130; i++) inst.step(1 / 60);
      inst.draw();
      if (reduce) return undefined;
      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(cv);
      const loop = () => {
        frames++;
        if (visible && !document.hidden && frames % 2 === 0) { inst.step(1 / 30); inst.draw(); }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(raf); io.disconnect(); };
    } catch {
      setFailed(true);
      return undefined;
    }
  }, [game]);
  if (failed) return <img src={`/images/arcade/${game.key}.webp`} alt="" loading="lazy" />;
  return <canvas ref={ref} style={{ width: "100%", height, display: "block" }} aria-hidden="true" />;
}

/** Opened game: fills the whole screen (real fullscreen where the browser allows it), with a Back button on the side. */
function GameStage({ game, onExit }) {
  const shell = useRef(null);
  const wrap = useRef(null);
  const canvas = useRef(null);
  const instRef = useRef(null);
  const [score, setScore] = useState(0);
  const [extra, setExtra] = useState("");
  const [over, setOver] = useState(null);
  const [round, setRound] = useState(0);
  const [hi, setHi] = useState(best.get(game.key));
  const [size, setSize] = useState("");
  const [howOpen, setHowOpen] = useState(true);
  const [audio, setAudio] = useState(sound.soundOn);
  const toggleAudio = () => { const v = !audio; setAudio(v); sound.setSoundOn(v); };

  // Sound: opening the game was a tap, so audio may start now; any later tap or key wakes it if the browser held it back.
  // It pauses while the tab is hidden and stops when the game closes.
  useEffect(() => {
    sound.unlock();
    const wake = () => sound.unlock();
    const vis = () => (document.hidden ? sound.pause() : sound.unlock());
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", vis);
      sound.stopMusic();
      sound.pause();
    };
  }, []);

  const start = useCallback(() => { setOver(null); setScore(0); setExtra(""); setRound((r) => r + 1); }, []);

  // Browser fullscreen (not on iPhone Safari, where the fixed full-viewport layer does the job), page scroll locked.
  useEffect(() => {
    const el = shell.current;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let entered = false;
    const onChange = () => {
      if (document.fullscreenElement === el) entered = true;
      else if (entered) onExit(); // left fullscreen with Esc or the system back gesture
    };
    document.addEventListener("fullscreenchange", onChange);
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    const t = setTimeout(() => setHowOpen(false), 5000);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement === el) document.exitFullscreen().catch(() => {});
    };
  }, [onExit]);

  // Restart the canvas at the new size when the screen size changes (entering fullscreen, rotating a phone).
  useEffect(() => {
    let timer, applied = null;
    const ro = new ResizeObserver(([e]) => {
      clearTimeout(timer);
      const { width: w, height: h } = e.contentRect;
      // small changes (a phone's address bar sliding) just stretch the canvas instead of restarting the game
      if (applied && Math.abs(w - applied.w) / applied.w < 0.12 && Math.abs(h - applied.h) / applied.h < 0.12) return;
      timer = setTimeout(() => { applied = { w, h }; setSize(`${Math.round(w)}x${Math.round(h)}`); }, 150);
    });
    ro.observe(wrap.current);
    return () => { clearTimeout(timer); ro.disconnect(); };
  }, []);

  useEffect(() => {
    if (!size) return undefined;
    const cv = canvas.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = wrap.current.getBoundingClientRect();
    cv.width = rect.width * dpr;
    cv.height = rect.height * dpr;
    const g = cv.getContext("2d");
    let ended = false;
    setScore(0); setExtra("");
    sound.startMusic(game.key);
    const inst = game.make(g, {
      W: cv.width, H: cv.height, dpr,
      score: (s, x) => { setScore(s); if (x) setExtra(x); },
      sfx: sound.sfx,
      over: (s) => {
        if (ended) return;
        ended = true;
        const b = best.get(game.key);
        sound.stopMusic();
        setTimeout(() => sound.sfx(s > b ? "record" : "over"), 450);
        if (s > b) { best.set(game.key, s); setHi(s); }
        setTimeout(() => setOver({ score: s, record: s > b }), 650);
      },
    });
    instRef.current = inst;
    let raf, last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      inst.step(dt);
      inst.draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const toLocal = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
    const down = (e) => { e.preventDefault(); inst.input({ type: "tap", ...toLocal(e) }); };
    const move = (e) => inst.input({ type: "move", ...toLocal(e) });
    const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d"];
    const key = (e) => {
      if (GAME_KEYS.includes(e.key)) { e.preventDefault(); inst.input({ type: "key", key: e.key, repeat: e.repeat }); }
      if (e.key === "Escape") onExit();
    };
    // "release" (finger/mouse lifted or key let go) is for hold-to-act games; the others ignore it
    const up = (e) => inst.input({ type: "release", ...toLocal(e) });
    const keyUp = (e) => { if (GAME_KEYS.includes(e.key)) inst.input({ type: "release", key: e.key }); };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", keyUp);
    return () => {
      instRef.current = null; cancelAnimationFrame(raf); sound.stopMusic();
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", key); window.removeEventListener("keyup", keyUp);
    };
  }, [game, round, size, onExit]);

  return createPortal(
    <div ref={shell} className={`arcade-full${game.action ? " has-action" : ""}`} role="dialog" aria-modal="true" aria-label={game.name}>
      <div ref={wrap} className="arcade-full-stage">
        <canvas key={`${round}-${size}`} ref={canvas} aria-label={`${game.name} game`} />
      </div>
      <button type="button" className="arcade-back" onClick={onExit} aria-label="Back to all games"><ArrowLeft size={20} /><span>Back</span></button>
      <button type="button" className="arcade-sound" onClick={toggleAudio} aria-pressed={audio} aria-label={audio ? "Turn sound off" : "Turn sound on"} title={audio ? "Sound on" : "Sound off"}>
        {audio ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
      {game.action && !over && (
        // fires on press (not release) so timing games feel instant; Enter works too, Space is handled by the window listener
        <button type="button" className="arcade-action" aria-label={game.action.label}
          onPointerDown={(e) => { e.preventDefault(); instRef.current?.input({ type: "key", key: game.action.key }); }}
          onClick={(e) => { if (e.detail === 0) instRef.current?.input({ type: "key", key: game.action.key }); }}>
          <Zap size={26} /><span>{game.action.label}</span>
        </button>
      )}
      <div className="arcade-stats">
        <span className="pill">Score <b className="mono">{score}</b></span>
        {extra && <span className="pill arcade-extra">{extra}</span>}
        <span className="pill"><Trophy size={13} /> <b className="mono">{hi}</b></span>
      </div>
      <AnimatePresence>
        {howOpen && !over && (
          <motion.button type="button" className="arcade-how" onClick={() => setHowOpen(false)} initial={{ opacity: 0, y: 10, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, y: 10, x: "-50%" }}>
            {game.how}
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {over && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="arcade-over">
            <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", bounce: 0.4 }} className="card" style={{ padding: 28, textAlign: "center", minWidth: 260 }}>
              <div className="eyebrow">{over.record ? "New high score!" : "Game over"}</div>
              <div className="gradient-text" style={{ fontFamily: "var(--display)", fontSize: 64, fontWeight: 800 }}>{over.score}</div>
              <p className="muted" style={{ marginBottom: 16 }}>Best: {hi}</p>
              <div className="row" style={{ justifyContent: "center" }}>
                <button className="btn primary" onClick={start} autoFocus><RotateCcw size={16} /> Play again</button>
                <button className="btn" onClick={onExit}>All games</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export default function Arcade({ compact }) {
  const [active, setActive] = useState(null);
  const exit = useCallback(() => setActive(null), []);
  if (active) return <GameStage game={active} onExit={exit} />;
  return (
    <div className="arcade-grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${compact ? 210 : 260}px), 1fr))` }}>
      {GAMES.map((g, i) => {
        const I = iconFor(g.icon);
        return (
          <motion.button key={g.key} type="button" onClick={() => setActive(g)} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            whileHover={{ y: -6 }} whileTap={{ scale: 0.97 }} className="card" style={{ padding: 0, overflow: "hidden", textAlign: "left", cursor: "pointer" }}>
            <div className="arcade-cover" style={{ height: compact ? 130 : 180 }}>
              <LiveCover game={g} height={compact ? 130 : 180} />
              <span className="arcade-badge" style={{ background: g.color, color: "#0b1e28" }}><I size={18} /></span>
              <span className="pill arcade-best"><Trophy size={11} /> Best {best.get(g.key)}</span>
            </div>
            <div style={{ padding: 16 }}>
              <div className="row between">
                <div style={{ minWidth: 0 }}><h3 style={{ fontSize: 19 }}>{g.name}</h3><div className="hint">{g.tag}</div></div>
                <span className="btn icon primary sm"><Play size={15} /></span>
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
