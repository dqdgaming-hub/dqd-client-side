/**
 * Sports mini games with drawn characters.
 *  SIX MACHINE   — time your shot as the ball arrives: perfect = SIX, good = FOUR, late/early edges… 3 wickets.
 *  PENALTY KING  — tap where to shoot; the keeper reads you better as your streak grows. 3 misses and you're out.
 * api.demo = true runs a self-playing attract mode (used for the live covers on the arcade menu).
 */
import { drawBall, drawBatsman, drawBowler, drawCrowd, drawKeeper } from "./art";
import { clamp, lerp, makeCallout, makeParticles, rnd } from "./kit";

/* ───────────────────────── SIX MACHINE ───────────────────────── */
export function sixMachine(g, api) {
  const { W, H, dpr, demo } = api;
  const y0 = H * 0.2, yHit = H * 0.8, wTop = W * 0.1, wBot = Math.min(W * 0.46, 420 * dpr);
  const scaleAt = (y) => lerp(0.32, 1, clamp((y - y0) / (yHit - y0), 0, 1.3));
  const halfW = (y) => lerp(wTop, wBot, clamp((y - y0) / (yHit - y0), 0, 1.2)) / 2;
  const bat = { x: W / 2 + 26 * dpr * 1.2, y: H * 0.9, s: Math.min(H * 0.16, 110 * dpr) };
  const parts = makeParticles();
  const call = makeCallout();
  let runs = 0, wickets = 0, balls = 0, t = 0, swing = 0, swinging = false, gap = 1.2, dead = false;
  let ball = null; // { p, dur, line, bounce, state: "bowl"|"hit"|"done", ... }
  let bowlerT = 0;

  const newBall = () => {
    const over = Math.floor(balls / 6);
    const dur = clamp(1.05 - over * 0.06, 0.55, 1.05) * rnd(0.92, 1.12);
    const kind = Math.random();
    ball = { p: 0, dur, line: rnd(-0.55, 0.55), bounce: kind < 0.15 ? 0.92 : kind > 0.85 ? 0.45 : rnd(0.6, 0.8), state: "bowl", hitT: 0, judged: false };
    bowlerT = 0;
  };
  const posOf = (b) => {
    const y = lerp(y0, yHit, b.p);
    const sc = scaleAt(y);
    const x = W / 2 + b.line * halfW(y) * 0.7;
    const h = b.p < b.bounce ? (1 - b.p / b.bounce) * 60 * dpr * sc + 8 * dpr : Math.sin(((b.p - b.bounce) / (1.25 - b.bounce)) * Math.PI) * 42 * dpr * sc;
    return { x, y, h, r: 6.5 * dpr * sc };
  };
  const score = () => api.score(runs, `${wickets}/3 wkts · ${Math.floor(balls / 6)}.${balls % 6} ov`);
  const outcome = (e) => {
    const a = Math.abs(e);
    if (a < 0.045) return 6;
    if (a < 0.085) return 4;
    if (a < 0.13) return 2;
    if (a < 0.18) return 1;
    return 0;
  };
  const shoot = () => {
    if (dead || swinging) return;
    swinging = true; swing = 0;
    if (!ball || ball.state !== "bowl" || ball.p < 0.72) return; // swing at nothing
    const e = (ball.p - 1) * ball.dur;
    const r = outcome(e);
    if (!r) return;
    const { x, y } = posOf(ball);
    ball.state = "hit"; ball.judged = true;
    ball.hx = x; ball.hy = y; ball.hitT = 0; ball.runs = r;
    ball.vx = (e < 0 ? -1 : 1) * rnd(0.2, 1) * (r >= 4 ? 1.4 : 0.8) * 300 * dpr;
    ball.vy = -(r === 6 ? 900 : r === 4 ? 640 : 360) * dpr;
    runs += r; balls++;
    parts.burst(x, y, "#fff3b0", r >= 4 ? 24 : 10, 4);
    if (r === 6) { call.show("SIX!", "#ffd60a"); parts.confetti(W / 2, H * 0.15, W * 0.8, 50); }
    else if (r === 4) call.show("FOUR!", "#7cf5c8");
    else call.show(r === 1 ? "1 run" : "2 runs", "#ffffff");
    score();
  };
  newBall();
  score();
  return {
    input(e) { if (e.type === "tap" || (e.type === "key" && (e.key === " " || e.key === "ArrowUp"))) shoot(); },
    step(dt) {
      t += dt;
      parts.step(dt); call.step(dt);
      if (swinging) { swing += dt / 0.28; if (swing >= 1) { swinging = false; swing = 0; } }
      if (!ball) { gap -= dt; if (gap <= 0) newBall(); return; }
      bowlerT += dt;
      if (ball.state === "bowl") {
        if (bowlerT < 0.7) return; // run-up
        ball.p += dt / ball.dur;
        if (demo && !swinging && ball.p > 1 - 0.03 / ball.dur + rnd(-0.02, 0.02)) shoot();
        if (ball.p >= 1.32 && !ball.judged) {
          ball.judged = true; balls++;
          const onStumps = Math.abs(ball.line) < 0.22 && ball.bounce < 0.9;
          if (onStumps && !demo) {
            wickets++; call.show("BOWLED!", "#ff4d4d");
            parts.burst(W / 2, yHit + 8 * dpr, "#d9b46a", 26, 5);
            if (wickets >= 3) { dead = true; api.over(runs); }
          } else call.show("dot ball", "rgba(255,255,255,.75)");
          score();
          ball.state = "done";
        }
      } else if (ball.state === "hit") {
        ball.hitT += dt;
        ball.hx += ball.vx * dt; ball.hy += ball.vy * dt;
        ball.vy += (ball.runs === 6 ? 380 : 900) * dpr * dt;
        if (ball.hitT > 1.4) ball.state = "done";
      }
      if (ball.state === "done") { ball = null; gap = 0.9; }
    },
    draw() {
      // sky, floodlights, crowd stand
      const sky = g.createLinearGradient(0, 0, 0, H * 0.2); sky.addColorStop(0, "#0b1a2e"); sky.addColorStop(1, "#1e3a5f");
      g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.2);
      for (const lx of [W * 0.12, W * 0.88]) { const lg = g.createRadialGradient(lx, H * 0.03, 0, lx, H * 0.03, H * 0.25); lg.addColorStop(0, "rgba(255,250,220,.55)"); lg.addColorStop(1, "transparent"); g.fillStyle = lg; g.fillRect(0, 0, W, H * 0.3); }
      g.fillStyle = "#26364d"; g.fillRect(0, H * 0.06, W, H * 0.11);
      drawCrowd(g, 0, H * 0.07, W, H * 0.09, t, 7);
      // outfield with mowing stripes + boundary rope
      g.fillStyle = "#2f8f3a"; g.fillRect(0, H * 0.17, W, H);
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.05)"; g.fillRect(0, H * 0.17 + i * (H / 12), W, H / 12); }
      g.strokeStyle = "#f4f4f4"; g.lineWidth = 3 * dpr; g.beginPath(); g.ellipse(W / 2, H * 0.95, W * 0.62, H * 0.76, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      // pitch
      g.fillStyle = "#cdb27a";
      g.beginPath(); g.moveTo(W / 2 - wTop / 2, y0 - 12 * dpr); g.lineTo(W / 2 + wTop / 2, y0 - 12 * dpr); g.lineTo(W / 2 + wBot / 2, H * 0.97); g.lineTo(W / 2 - wBot / 2, H * 0.97); g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2 * dpr;
      const crease = (yy) => { g.beginPath(); g.moveTo(W / 2 - halfW(yy) * 1.15, yy); g.lineTo(W / 2 + halfW(yy) * 1.15, yy); g.stroke(); };
      crease(y0 + 6 * dpr); crease(yHit - 4 * dpr);
      // far stumps
      g.fillStyle = "#f2e2b8"; for (const k of [-1, 0, 1]) g.fillRect(W / 2 + k * 3 * dpr - 1 * dpr, y0 - 2 * dpr, 2 * dpr, 12 * dpr);
      // bowler running in
      if (ball && ball.state === "bowl") {
        const run = clamp(bowlerT / 0.7, 0, 1);
        drawBowler(g, W / 2 - 10 * dpr, lerp(y0 - 50 * dpr, y0 + 2 * dpr, run), 22 * dpr, t, run < 1 ? -1.6 + run * 4 : 2.4);
      }
      // ball (shadow on the pitch, then the ball above it)
      if (ball && ball.state === "bowl" && bowlerT >= 0.7 && ball.p <= 1.32) {
        const b = posOf(ball);
        g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(b.x, b.y, b.r * 1.1, b.r * 0.45, 0, 0, 7); g.fill();
        g.fillStyle = "#b5121b"; g.beginPath(); g.arc(b.x, b.y - b.h, b.r, 0, 7); g.fill();
        g.strokeStyle = "#f3e7d3"; g.lineWidth = Math.max(1, b.r * 0.22); g.beginPath(); g.arc(b.x, b.y - b.h, b.r * 0.7, -0.6, 0.6); g.stroke();
      }
      // near stumps + batsman
      g.fillStyle = "#e9d7a8"; for (const k of [-1, 0, 1]) { g.fillRect(W / 2 + k * 9 * dpr - 2.5 * dpr, yHit - 4 * dpr, 5 * dpr, 46 * dpr); }
      g.fillStyle = "#c9a35a"; g.fillRect(W / 2 - 13 * dpr, yHit - 6 * dpr, 26 * dpr, 4 * dpr);
      drawBatsman(g, bat.x, bat.y, bat.s, swinging ? swing : 0);
      // ball after the hit
      if (ball && ball.state === "hit") {
        const sc = clamp(1 - ball.hitT * 0.45, 0.3, 1);
        g.fillStyle = "#b5121b"; g.beginPath(); g.arc(ball.hx, ball.hy, 6.5 * dpr * sc, 0, 7); g.fill();
      }
      parts.draw(g, dpr);
      call.draw(g, W, H, dpr);
      if (balls === 0 && !ball?.judged && !demo) {
        g.fillStyle = "rgba(255,255,255,.85)"; g.font = `600 ${14 * dpr}px 'Inter', sans-serif`; g.textAlign = "center";
        g.fillText("Tap / Space as the ball reaches the bat", W / 2, H * 0.6); g.textAlign = "left";
      }
    },
  };
}

/* ───────────────────────── PENALTY KING ───────────────────────── */
export function penaltyKing(g, api) {
  const { W, H, dpr, demo } = api;
  const gw = Math.min(W * 0.78, 620 * dpr), gh = gw * 0.36;
  const gx = (W - gw) / 2, gy = H * 0.2;
  const spot = { x: W / 2, y: H * 0.84 };
  const ks = gh * 0.62;
  const parts = makeParticles();
  const call = makeCallout();
  let goals = 0, misses = 0, streak = 0, t = 0, dead = false;
  let shot = null; // { tx, ty, p, dive }
  let aim = { x: W / 2, y: gy + gh * 0.5 };
  let dive = 0, diveTarget = 0, netShake = 0, cool = 0;
  let bonus = null;
  const newBonus = () => { const side = Math.random() < 0.5 ? -1 : 1; bonus = { x: W / 2 + side * gw * 0.38, y: gy + gh * 0.24, r: gh * 0.16 }; };
  newBonus();
  const score = () => api.score(goals, `streak ${streak} · ${3 - misses} ♥`);
  const kick = (x, y) => {
    if (dead || shot || cool > 0) return;
    const tx = clamp(x, gx - gw * 0.15, gx + gw * 1.15), ty = clamp(y, gy - gh * 0.4, gy + gh * 1.05);
    // the keeper guesses — reads you better as your streak grows
    const read = clamp(0.32 + streak * 0.05, 0.32, 0.72);
    const side = (tx - W / 2) / (gw / 2);
    diveTarget = Math.random() < read ? clamp(side * 1.15, -1, 1) : [-1, 0, 1][(Math.random() * 3) | 0] * rnd(0.6, 1);
    shot = { sx: spot.x, sy: spot.y, tx, ty, p: 0, curve: rnd(-30, 30) * dpr };
  };
  score();
  return {
    input(e) {
      if (e.type === "move") aim = { x: e.x, y: e.y };
      if (e.type === "tap") kick(e.x, e.y);
      if (e.type === "key") {
        const k = { ArrowLeft: [-0.38, 0.35], ArrowRight: [0.38, 0.35], ArrowUp: [0, 0.2], " ": [rnd(-0.4, 0.4), rnd(0.2, 0.8)] }[e.key];
        if (k) kick(W / 2 + k[0] * gw, gy + gh * k[1]);
      }
    },
    step(dt) {
      t += dt; cool = Math.max(0, cool - dt);
      parts.step(dt); call.step(dt);
      netShake = Math.max(0, netShake - dt * 2);
      if (demo && !shot && cool <= 0) kick(W / 2 + rnd(-0.45, 0.45) * gw, gy + gh * rnd(0.15, 0.85));
      if (!shot) { dive += (0 - dive) * Math.min(1, dt * 6); return; }
      shot.p += dt / 0.55;
      if (shot.p > 0.18) dive += (diveTarget - dive) * Math.min(1, dt * 7);
      if (shot.p >= 1) {
        const { tx, ty } = shot;
        const inGoal = tx > gx + 6 * dpr && tx < gx + gw - 6 * dpr && ty > gy + 6 * dpr && ty < gy + gh;
        const kx = W / 2 + dive * ks * 1.2, ky = gy + gh - ks * 0.9 - Math.abs(dive) * ks * 0.3;
        const saved = inGoal && Math.hypot((tx - kx) / (ks * 0.95), (ty - ky) / (ks * 0.85)) < 1;
        if (!inGoal) { misses++; streak = 0; call.show(ty < gy ? "OVER!" : "WIDE!", "#ffb4a2"); }
        else if (saved) { misses++; streak = 0; call.show("SAVED!", "#ffd60a"); parts.burst(tx, ty, "#ffffff", 20, 4); }
        else {
          const top = bonus && Math.hypot(tx - bonus.x, ty - bonus.y) < bonus.r;
          goals += top ? 3 : 1; streak++; netShake = 1;
          call.show(top ? "TOP BINS! +3" : "GOAL!", top ? "#7cf5c8" : "#ffffff");
          parts.confetti(W / 2, gy, gw, top ? 70 : 40);
          newBonus();
        }
        if (demo) misses = 0;
        score();
        shot = null; cool = 0.9;
        if (misses >= 3) { dead = true; api.over(goals); }
      }
    },
    draw() {
      // night stadium + crowd
      const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, "#08121f"); sky.addColorStop(1, "#18304d");
      g.fillStyle = sky; g.fillRect(0, 0, W, gy);
      g.fillStyle = "#223249"; g.fillRect(0, gy * 0.25, W, gy * 0.75);
      drawCrowd(g, 0, gy * 0.3, W, gy * 0.62, t, 3);
      for (const lx of [W * 0.08, W * 0.92]) { const lg = g.createRadialGradient(lx, 0, 0, lx, 0, H * 0.35); lg.addColorStop(0, "rgba(255,250,220,.5)"); lg.addColorStop(1, "transparent"); g.fillStyle = lg; g.fillRect(0, 0, W, H * 0.4); }
      // pitch with stripes and box lines
      g.fillStyle = "#2e8b3d"; g.fillRect(0, gy, W, H - gy);
      for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.05)"; g.fillRect(0, gy + i * ((H - gy) / 10), W, (H - gy) / 10); }
      g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2.5 * dpr;
      g.beginPath(); g.moveTo(0, gy + gh); g.lineTo(W, gy + gh); g.stroke();
      g.beginPath(); g.moveTo(gx - gw * 0.12, gy + gh); g.lineTo(gx - gw * 0.3, gy + gh * 1.75); g.lineTo(gx + gw * 1.3, gy + gh * 1.75); g.lineTo(gx + gw * 1.12, gy + gh); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(spot.x, spot.y + 10 * dpr, 6 * dpr, 3 * dpr, 0, 0, 7); g.fill();
      // net (shakes after a goal) + posts
      g.save(); g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
      g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(gx, gy, gw, gh);
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1 * dpr;
      const sh = Math.sin(t * 40) * netShake * 4 * dpr;
      for (let x = gx; x <= gx + gw; x += 14 * dpr) { g.beginPath(); g.moveTo(x + sh, gy); g.lineTo(x - sh, gy + gh); g.stroke(); }
      for (let y = gy; y <= gy + gh; y += 14 * dpr) { g.beginPath(); g.moveTo(gx, y + sh * 0.5); g.lineTo(gx + gw, y - sh * 0.5); g.stroke(); }
      g.restore();
      g.strokeStyle = "#ffffff"; g.lineWidth = 7 * dpr; g.lineJoin = "round";
      g.beginPath(); g.moveTo(gx, gy + gh); g.lineTo(gx, gy); g.lineTo(gx + gw, gy); g.lineTo(gx + gw, gy + gh); g.stroke();
      // bonus target
      if (bonus) {
        const pulse = 1 + Math.sin(t * 5) * 0.06;
        g.strokeStyle = "#7cf5c8"; g.lineWidth = 3 * dpr; g.setLineDash([6 * dpr, 5 * dpr]);
        g.beginPath(); g.arc(bonus.x, bonus.y, bonus.r * pulse, 0, 7); g.stroke(); g.setLineDash([]);
        g.fillStyle = "rgba(124,245,200,.9)"; g.font = `800 ${12 * dpr}px 'Barlow Condensed', sans-serif`; g.textAlign = "center"; g.fillText("+3", bonus.x, bonus.y + 4 * dpr); g.textAlign = "left";
      }
      // keeper
      drawKeeper(g, W / 2, gy + gh - 2 * dpr, ks, dive, t);
      // aim line
      if (!shot && !dead && !demo) {
        g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2 * dpr; g.setLineDash([4 * dpr, 6 * dpr]);
        g.beginPath(); g.moveTo(spot.x, spot.y); g.lineTo(aim.x, aim.y); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#ffd60a"; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(aim.x, aim.y, 12 * dpr, 0, 7); g.stroke();
      }
      // ball
      if (shot) {
        const p = clamp(shot.p, 0, 1);
        const x = lerp(shot.sx, shot.tx, p) + Math.sin(p * Math.PI) * shot.curve;
        const y = lerp(shot.sy, shot.ty, p) - Math.sin(p * Math.PI) * 30 * dpr;
        drawBall(g, x, y, lerp(15, 7, p) * dpr, p * 12);
      } else drawBall(g, spot.x, spot.y, 15 * dpr, 0);
      parts.draw(g, dpr);
      call.draw(g, W, H, dpr);
      if (goals === 0 && misses === 0 && !shot && !demo) {
        g.fillStyle = "rgba(255,255,255,.85)"; g.font = `600 ${14 * dpr}px 'Inter', sans-serif`; g.textAlign = "center";
        g.fillText("Tap where you want to shoot", W / 2, H * 0.66); g.textAlign = "left";
      }
    },
  };
}
