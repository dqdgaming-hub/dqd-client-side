import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Play, RotateCcw, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { iconFor } from "../components/icons";
import { GAMES } from "./games";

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

function GameStage({ game, onExit }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [score, setScore] = useState(0);
  const [extra, setExtra] = useState("");
  const [over, setOver] = useState(null);
  const [round, setRound] = useState(0);
  const [hi, setHi] = useState(best.get(game.key));

  const start = useCallback(() => { setOver(null); setScore(0); setExtra(""); setRound((r) => r + 1); }, []);

  useEffect(() => {
    const cv = canvas.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = wrap.current.getBoundingClientRect();
    cv.width = rect.width * dpr;
    cv.height = rect.height * dpr;
    const g = cv.getContext("2d");
    let ended = false;
    const inst = game.make(g, {
      W: cv.width, H: cv.height, dpr,
      score: (s, x) => { setScore(s); if (x) setExtra(x); },
      over: (s) => {
        if (ended) return;
        ended = true;
        const b = best.get(game.key);
        if (s > b) { best.set(game.key, s); setHi(s); }
        setTimeout(() => setOver({ score: s, record: s > b }), 650);
      },
    });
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
    const key = (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d"].includes(e.key)) { e.preventDefault(); inst.input({ type: "key", key: e.key }); }
      if (e.key === "Escape") onExit();
    };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); window.removeEventListener("keydown", key); };
  }, [game, round, onExit]);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row between wrap">
        <button className="btn sm" onClick={onExit}><ArrowLeft size={15} /> All games</button>
        <div className="row" style={{ gap: 8 }}>
          <span className="pill ice" style={{ fontSize: 14 }}>Score <b className="mono">{score}</b></span>
          {extra && <span className="pill">{extra}</span>}
          <span className="pill lime"><Trophy size={13} /> <b className="mono">{hi}</b></span>
        </div>
      </div>
      <div ref={wrap} style={{ position: "relative", height: "min(70vh, 620px)", borderRadius: 28, overflow: "hidden", border: "1px solid var(--line-strong)", boxShadow: "var(--shadow)", touchAction: "none" }}>
        <canvas key={round} ref={canvas} style={{ width: "100%", height: "100%", display: "block", cursor: "pointer" }} aria-label={`${game.name} game`} />
        <AnimatePresence>
          {over && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgb(var(--scrim) / .6)", backdropFilter: "blur(6px)" }}>
              <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", bounce: 0.4 }} className="card" style={{ padding: 28, textAlign: "center", minWidth: 260 }}>
                <div className="eyebrow">{over.record ? "New high score!" : "Game over"}</div>
                <div className="gradient-text" style={{ fontFamily: "var(--display)", fontSize: 64, fontWeight: 800 }}>{over.score}</div>
                <p className="muted" style={{ marginBottom: 16 }}>Best: {hi}</p>
                <div className="row" style={{ justifyContent: "center" }}>
                  <button className="btn primary" onClick={start} autoFocus><RotateCcw size={16} /> Play again</button>
                  <button className="btn" onClick={onExit}>Menu</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="hint" style={{ textAlign: "center" }}>{game.how}</p>
    </div>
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
              {g.fresh && <span className="pill lime arcade-new">NEW</span>}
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
