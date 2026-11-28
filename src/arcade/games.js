/**
 * Original mini games drawn on <canvas>. Each factory gets (ctx, api) and returns { step(dt), draw(), input(evt) }.
 * api: { W, H, dpr, over(score), score(n), colors() }
 */

import { drawAuto, drawBus, drawCar, drawPalm } from "./art";
import { penaltyKing, sixMachine } from "./games2";

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function cssColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (k) => s.getPropertyValue(k).trim();
  return { bg: v("--bg"), surface: v("--surface"), text: v("--text"), muted: v("--muted"), ice: v("--ice"), mint: v("--mint"), lime: v("--lime"), danger: v("--danger") };
}

function glow(g, color, blur) { g.shadowColor = color; g.shadowBlur = blur; }

function makeParticles() {
  const ps = [];
  return {
    burst(x, y, color, n = 18, sp = 4) {
      for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(1, sp); ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color, r: rnd(1.5, 3.5) }); }
    },
    step(dt) {
      for (let i = ps.length - 1; i >= 0; i--) { const p = ps[i]; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += 0.06; p.life -= dt * 1.6; if (p.life <= 0) ps.splice(i, 1); }
    },
    draw(g, dpr) {
      for (const p of ps) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r * dpr, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    },
  };
}

/* ───────────────────────── 1. NEON DRIFT — dodge traffic on a glowing highway ───────────────────────── */
export function neonDrift(g, api) {
  const { W, H, dpr } = api;
  const C = cssColors();
  const lanes = 4;
  const roadW = Math.min(W * 0.92, 520 * dpr);
  const roadX = (W - roadW) / 2;
  const laneW = roadW / lanes;
  const car = { lane: 1.5, x: 1, w: laneW * 0.46, h: laneW * 0.8 };
  let target = 1;
  let speed = 380 * dpr, dist = 0, score = 0, spawnT = 0, dead = false;
  const obs = [], orbs = [];
  const parts = makeParticles();
  const stars = Array.from({ length: 60 }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(0.5, 2) }));
  const palms = Array.from({ length: 10 }, (_, i) => ({ side: i % 2, y: (i / 10) * H * 1.2, r: rnd(22, 34) * dpr }));
  let t = 0;
  const laneX = (l) => roadX + laneW * (l + 0.5);
  car.x = laneX(target);

  return {
    input(e) {
      if (dead) return;
      if (e.type === "key") { if (e.key === "ArrowLeft" || e.key === "a") target = clamp(target - 1, 0, lanes - 1); if (e.key === "ArrowRight" || e.key === "d") target = clamp(target + 1, 0, lanes - 1); }
      if (e.type === "tap") target = clamp(target + (e.x < W / 2 ? -1 : 1), 0, lanes - 1);
    },
    step(dt) {
      if (dead) { parts.step(dt); return; }
      speed += dt * 9 * dpr;
      dist += speed * dt;
      car.x += (laneX(target) - car.x) * Math.min(1, dt * 14);
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = clamp(1.1 - speed / (2600 * dpr), 0.38, 1.1);
        const l = (Math.random() * lanes) | 0;
        const r = Math.random();
        const kind = r < 0.22 ? "auto" : r < 0.34 ? "bus" : "car";
        obs.push({ lane: l, y: -160 * dpr, kind, hue: ["#d62828", "#f77f00", "#e9ecef", "#3a86ff", "#2b2d42", "#8338ec"][(Math.random() * 6) | 0],
          h: kind === "bus" ? car.h * 2.1 : kind === "auto" ? car.h * 0.82 : car.h, w: kind === "auto" ? car.w * 0.86 : kind === "bus" ? car.w * 1.12 : car.w });
        if (Math.random() < 0.45) orbs.push({ lane: (l + 1 + ((Math.random() * (lanes - 1)) | 0)) % lanes, y: -140 * dpr });
      }
      for (const o of obs) o.y += speed * dt;
      for (const o of orbs) o.y += speed * dt;
      const cy = H - car.h * 1.4;
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (Math.abs(laneX(o.lane) - car.x) < laneW * 0.4 && Math.abs(o.y - cy) < car.h * 0.6) { score += 25; parts.burst(laneX(o.lane), o.y, C.lime, 16); orbs.splice(i, 1); }
        else if (o.y > H + 50) orbs.splice(i, 1);
      }
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i];
        if (Math.abs(laneX(o.lane) - car.x) < (car.w + o.w) * 0.46 && Math.abs(o.y - cy) < (car.h + o.h) * 0.43) {
          dead = true; parts.burst(car.x, cy, C.danger, 50, 7); parts.burst(car.x, cy, C.ice, 30, 5); api.over(score); return;
        }
        if (o.y > H + o.h) { obs.splice(i, 1); score += o.kind === "bus" ? 10 : 5; }
      }
      score += dt * 2;
      t += dt;
      for (const p of palms) { p.y += speed * dt; if (p.y > H + 60 * dpr) { p.y = -60 * dpr; p.r = rnd(22, 34) * dpr; } }
      if (api.demo) { // attract mode: steer away from the nearest car ahead
        const ahead = obs.filter((o) => o.y < H - car.h * 1.4 && o.y > H * 0.25 && o.lane === target);
        if (ahead.length) target = clamp(target + (target < lanes - 1 ? 1 : -1), 0, lanes - 1);
      }
      api.score(Math.floor(score));
      for (const s of stars) { s.y += s.s * speed * dt * 0.05; if (s.y > H) { s.y = 0; s.x = rnd(0, W); } }
      parts.step(dt);
    },
    draw() {
      // verges (grass) with palms, asphalt road, kerbs, lane dashes, street-light pools
      g.fillStyle = "#16301c"; g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(255,255,255,.04)"; for (const s of stars) g.fillRect(s.x, s.y, s.s * dpr * 2, s.s * dpr * 2);
      for (const p of palms) drawPalm(g, p.side ? roadX + roadW + (W - roadX - roadW) * 0.5 : roadX * 0.5, p.y, Math.min(p.r, (roadX || 40 * dpr) * 0.9), t);
      const asphalt = g.createLinearGradient(roadX, 0, roadX + roadW, 0);
      asphalt.addColorStop(0, "#26292d"); asphalt.addColorStop(0.5, "#33373c"); asphalt.addColorStop(1, "#26292d");
      g.fillStyle = asphalt; g.fillRect(roadX, 0, roadW, H);
      for (let y = (dist * 0.6) % (90 * dpr) - 90 * dpr; y < H; y += 90 * dpr) { const lg = g.createRadialGradient(roadX + roadW / 2, y, 0, roadX + roadW / 2, y, roadW * 0.6); lg.addColorStop(0, "rgba(255,214,140,.08)"); lg.addColorStop(1, "transparent"); g.fillStyle = lg; g.fillRect(roadX, y - roadW * 0.6, roadW, roadW * 1.2); }
      const kerb = 10 * dpr, seg = 28 * dpr, off = dist % (seg * 2);
      for (let y = -seg * 2 + off; y < H; y += seg) {
        const red = Math.round((y - off) / seg) % 2 === 0;
        g.fillStyle = red ? "#d62828" : "#f1f1f1";
        g.fillRect(roadX - kerb, y, kerb, seg); g.fillRect(roadX + roadW, y, kerb, seg);
      }
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3 * dpr; g.setLineDash([26 * dpr, 30 * dpr]); g.lineDashOffset = -dist % (56 * dpr);
      for (let l = 1; l < lanes; l++) { g.beginPath(); g.moveTo(roadX + laneW * l, 0); g.lineTo(roadX + laneW * l, H); g.stroke(); }
      g.setLineDash([]);
      // fuel cans to collect
      for (const o of orbs) {
        const x = laneX(o.lane);
        glow(g, C.lime, 16 * dpr); g.fillStyle = "#2dc653"; g.beginPath(); g.roundRect(x - 9 * dpr, o.y - 11 * dpr, 18 * dpr, 22 * dpr, 4 * dpr); g.fill();
        g.shadowBlur = 0; g.fillStyle = "#fff"; g.font = `800 ${11 * dpr}px 'Barlow Condensed', sans-serif`; g.textAlign = "center"; g.fillText("+25", x, o.y + 4 * dpr); g.textAlign = "left";
      }
      // traffic coming towards you (drawn nose-down)
      for (const o of obs) {
        const x = laneX(o.lane);
        g.save(); g.translate(x, o.y); g.rotate(Math.PI);
        if (o.kind === "auto") drawAuto(g, 0, 0, o.w, o.h);
        else if (o.kind === "bus") drawBus(g, 0, 0, o.w, o.h);
        else drawCar(g, 0, 0, o.w, o.h, o.hue);
        g.restore();
      }
      if (!dead) {
        const cy = H - car.h * 1.4, x = car.x, tilt = (laneX(target) - car.x) / laneW;
        // headlight beams
        const beam = g.createLinearGradient(0, cy - car.h * 2.4, 0, cy - car.h * 0.4); beam.addColorStop(0, "rgba(255,245,200,0)"); beam.addColorStop(1, "rgba(255,245,200,.22)");
        g.fillStyle = beam; g.beginPath(); g.moveTo(x - car.w * 0.35, cy - car.h * 0.45); g.lineTo(x - car.w * 0.9, cy - car.h * 2.4); g.lineTo(x + car.w * 0.9, cy - car.h * 2.4); g.lineTo(x + car.w * 0.35, cy - car.h * 0.45); g.closePath(); g.fill();
        g.save(); g.translate(x, cy); g.rotate(tilt * 0.25);
        drawCar(g, 0, 0, car.w, car.h, "#29AAE4");
        g.restore();
      }
      g.shadowBlur = 0;
      parts.draw(g, dpr);
    },
  };
}

/* ───────────────────────── 2. PULSE BREAKER — glowing brick breaker ───────────────────────── */
export function pulseBreaker(g, api) {
  const { W, H, dpr } = api;
  const C = cssColors();
  const cols = 8, rows = 6, pad = 6 * dpr;
  const bw = (Math.min(W, 640 * dpr) - pad * (cols + 1)) / cols, bh = 20 * dpr;
  const ox = (W - (bw * cols + pad * (cols + 1))) / 2;
  const paddle = { x: W / 2, w: Math.max(90 * dpr, W * 0.16), h: 12 * dpr };
  let ball, bricks, score = 0, lives = 3, level = 1, launched = false;
  const parts = makeParticles();
  const trail = [];
  const palette = [C.ice, C.mint, C.lime, "#a98bff", "#ff8fd1", "#ffd36e"];
  const build = () => {
    bricks = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (level > 1 && Math.random() < 0.12) continue;
      bricks.push({ x: ox + pad + c * (bw + pad), y: 70 * dpr + r * (bh + pad), hp: r < level - 1 ? 2 : 1, color: palette[r % palette.length] });
    }
  };
  const reset = () => { launched = false; ball = { x: paddle.x, y: H - 60 * dpr, vx: 0, vy: 0, r: 7 * dpr }; };
  build(); reset();
  const launch = () => { if (!launched) { launched = true; const sp = (5.2 + level * 0.5) * dpr; const a = rnd(-0.6, 0.6); ball.vx = Math.sin(a) * sp; ball.vy = -Math.cos(a) * sp; } };
  return {
    input(e) {
      if (e.type === "move") paddle.x = clamp(e.x, paddle.w / 2, W - paddle.w / 2);
      if (e.type === "key") { if (e.key === "ArrowLeft") paddle.x -= 40 * dpr; if (e.key === "ArrowRight") paddle.x += 40 * dpr; if (e.key === " ") launch(); paddle.x = clamp(paddle.x, paddle.w / 2, W - paddle.w / 2); }
      if (e.type === "tap") { paddle.x = clamp(e.x, paddle.w / 2, W - paddle.w / 2); launch(); }
    },
    step(dt) {
      const k = dt * 60;
      if (!launched) { ball.x = paddle.x; ball.y = H - 46 * dpr - ball.r; parts.step(dt); return; }
      ball.x += ball.vx * k; ball.y += ball.vy * k;
      trail.push({ x: ball.x, y: ball.y }); if (trail.length > 14) trail.shift();
      if (ball.x < ball.r || ball.x > W - ball.r) { ball.vx *= -1; ball.x = clamp(ball.x, ball.r, W - ball.r); }
      if (ball.y < ball.r) { ball.vy *= -1; ball.y = ball.r; }
      const py = H - 40 * dpr;
      if (ball.vy > 0 && ball.y + ball.r > py && ball.y < py + paddle.h && Math.abs(ball.x - paddle.x) < paddle.w / 2 + ball.r) {
        const hit = (ball.x - paddle.x) / (paddle.w / 2);
        const sp = Math.hypot(ball.vx, ball.vy) * 1.01;
        ball.vx = sp * Math.sin(hit * 1.05); ball.vy = -Math.abs(sp * Math.cos(hit * 1.05));
        parts.burst(ball.x, py, C.mint, 8, 2.5);
      }
      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i];
        if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + bw && ball.y + ball.r > b.y && ball.y - ball.r < b.y + bh) {
          const ox2 = Math.min(ball.x + ball.r - b.x, b.x + bw - (ball.x - ball.r));
          const oy2 = Math.min(ball.y + ball.r - b.y, b.y + bh - (ball.y - ball.r));
          if (ox2 < oy2) ball.vx *= -1; else ball.vy *= -1;
          b.hp--;
          parts.burst(b.x + bw / 2, b.y + bh / 2, b.color, b.hp ? 6 : 18, 3.5);
          if (b.hp <= 0) { bricks.splice(i, 1); score += 10 * level; }
          break;
        }
      }
      if (!bricks.length) { level++; build(); reset(); }
      if (ball.y > H + 30) { lives--; if (lives <= 0) { api.over(score); launched = false; ball.y = H * 2; return; } reset(); }
      api.score(score, `♥ ${lives} · L${level}`);
      parts.step(dt);
    },
    draw() {
      g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(94,230,255,.05)"; g.lineWidth = 1;
      for (let x = 0; x < W; x += 32 * dpr) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 32 * dpr) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (const b of bricks) {
        glow(g, b.color, 14 * dpr); g.fillStyle = b.color; g.globalAlpha = b.hp > 1 ? 1 : 0.85;
        g.beginPath(); g.roundRect(b.x, b.y, bw, bh, 7 * dpr); g.fill();
        if (b.hp > 1) { g.shadowBlur = 0; g.strokeStyle = "#fff"; g.lineWidth = 2 * dpr; g.stroke(); }
      }
      g.globalAlpha = 1; g.shadowBlur = 0;
      trail.forEach((t, i) => { g.globalAlpha = i / trail.length * 0.4; g.fillStyle = C.ice; g.beginPath(); g.arc(t.x, t.y, ball.r * (i / trail.length), 0, 7); g.fill(); });
      g.globalAlpha = 1;
      glow(g, "#fff", 18 * dpr); g.fillStyle = "#fff"; g.beginPath(); g.arc(ball.x, ball.y, ball.r, 0, 7); g.fill();
      const pg = g.createLinearGradient(paddle.x - paddle.w / 2, 0, paddle.x + paddle.w / 2, 0); pg.addColorStop(0, C.ice); pg.addColorStop(1, C.mint);
      glow(g, C.mint, 20 * dpr); g.fillStyle = pg; g.beginPath(); g.roundRect(paddle.x - paddle.w / 2, H - 40 * dpr, paddle.w, paddle.h, 6 * dpr); g.fill();
      g.shadowBlur = 0;
      parts.draw(g, dpr);
      if (!launched && ball.y < H) { g.fillStyle = C.muted; g.font = `${14 * dpr}px 'Plus Jakarta Sans', sans-serif`; g.textAlign = "center"; g.fillText("Tap / Space to launch", W / 2, H - 80 * dpr); g.textAlign = "left"; }
    },
  };
}

/* ───────────────────────── 3. ORBIT HOP — switch rings, grab stars, dodge shards ───────────────────────── */
export function orbitHop(g, api) {
  const { W, H, dpr } = api;
  const C = cssColors();
  const cx = W / 2, cy = H / 2;
  const R = [Math.min(W, H) * 0.18, Math.min(W, H) * 0.3, Math.min(W, H) * 0.42];
  let ring = 1, angle = -Math.PI / 2, dir = 1, speed = 1.6, score = 0, t = 0, spawnT = 1, dead = false;
  const items = [];
  const parts = makeParticles();
  let shownR = R[ring];
  const pos = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  return {
    input(e) {
      if (dead) return;
      if (e.type === "tap" || (e.type === "key" && (e.key === " " || e.key === "ArrowUp"))) { ring = (ring + 1) % 3; }
      if (e.type === "key" && e.key === "ArrowDown") ring = (ring + 2) % 3;
      if (e.type === "key" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) dir *= -1;
    },
    step(dt) {
      parts.step(dt);
      if (dead) return;
      t += dt; speed += dt * 0.03;
      angle += dir * speed * dt;
      shownR += (R[ring] - shownR) * Math.min(1, dt * 12);
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = clamp(1.2 - t * 0.01, 0.45, 1.2);
        const bad = Math.random() < clamp(0.35 + t * 0.006, 0.35, 0.65);
        items.push({ ring: (Math.random() * 3) | 0, a: angle + dir * rnd(1.6, 3.2), bad, life: 6, born: t });
      }
      const [px, py] = pos(shownR, angle);
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.life -= dt;
        if (it.bad) it.a -= dir * dt * 0.4;
        const [ix, iy] = pos(R[it.ring], it.a);
        if (Math.hypot(ix - px, iy - py) < 18 * dpr && t - it.born > 0.3) {
          if (it.bad) { dead = true; parts.burst(px, py, C.danger, 60, 6); api.over(score); return; }
          score += 10; parts.burst(ix, iy, C.lime, 20, 4); items.splice(i, 1); continue;
        }
        if (it.life <= 0) items.splice(i, 1);
      }
      api.score(score);
    },
    draw() {
      g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
      const bg = g.createRadialGradient(cx, cy, 0, cx, cy, R[2] * 1.4); bg.addColorStop(0, "rgba(124,245,200,.12)"); bg.addColorStop(1, "transparent");
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      R.forEach((r, i) => { g.strokeStyle = i === ring ? C.ice : "rgba(94,230,255,.18)"; g.lineWidth = (i === ring ? 2.5 : 1.5) * dpr; if (i === ring) glow(g, C.ice, 14 * dpr); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.shadowBlur = 0; });
      const core = 26 * dpr + Math.sin(t * 3) * 3 * dpr;
      glow(g, C.mint, 40 * dpr); g.fillStyle = C.mint; g.beginPath(); g.arc(cx, cy, core, 0, 7); g.fill(); g.shadowBlur = 0;
      g.fillStyle = C.bg; g.font = `800 ${16 * dpr}px 'Bricolage Grotesque', sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DQD", cx, cy); g.textAlign = "left"; g.textBaseline = "alphabetic";
      for (const it of items) {
        const [x, y] = pos(R[it.ring], it.a);
        const fade = Math.min(1, it.life, (t - it.born) * 3);
        g.globalAlpha = fade;
        if (it.bad) {
          glow(g, C.danger, 16 * dpr); g.fillStyle = C.danger; g.save(); g.translate(x, y); g.rotate(t * 4);
          g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, rr = k % 2 ? 6 * dpr : 13 * dpr; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
        } else {
          glow(g, C.lime, 18 * dpr); g.fillStyle = C.lime; g.save(); g.translate(x, y); g.rotate(-t * 2);
          g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = k % 2 ? 4 * dpr : 10 * dpr; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
        }
        g.globalAlpha = 1; g.shadowBlur = 0;
      }
      if (!dead) {
        const [px, py] = pos(shownR, angle);
        for (let k = 1; k < 10; k++) { const [tx, ty] = pos(shownR, angle - dir * k * 0.05); g.globalAlpha = (10 - k) / 25; g.fillStyle = C.ice; g.beginPath(); g.arc(tx, ty, (11 - k * 0.6) * dpr, 0, 7); g.fill(); }
        g.globalAlpha = 1; glow(g, C.ice, 24 * dpr); g.fillStyle = "#fff"; g.beginPath(); g.arc(px, py, 11 * dpr, 0, 7); g.fill(); g.shadowBlur = 0;
      }
      parts.draw(g, dpr);
    },
  };
}

/* ───────────────────────── 4. SKY STACK — time your drops, build the tallest tower ───────────────────────── */
export function skyStack(g, api) {
  const { W, H, dpr } = api;
  const C = cssColors();
  const bh = 34 * dpr;
  const baseW = Math.min(W * 0.5, 280 * dpr);
  let stack = [{ x: (W - baseW) / 2, w: baseW }];
  let cur = { x: 0, w: baseW, dir: 1 };
  let speed = 3.2 * dpr, score = 0, cam = 0, dead = false;
  const falling = [];
  const parts = makeParticles();
  const hue = (i) => `hsl(${(185 + i * 9) % 360} 85% ${60 - (i % 3) * 4}%)`;
  const drop = () => {
    if (dead) return;
    const top = stack[stack.length - 1];
    const l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
    const yTop = H - bh * (stack.length + 1) + cam;
    if (r <= l) { dead = true; falling.push({ x: cur.x, w: cur.w, y: yTop, vy: 0, c: hue(stack.length) }); api.over(score); return; }
    const perfect = Math.abs(cur.x - top.x) < 5 * dpr;
    if (perfect) { cur.x = top.x; parts.burst(cur.x + cur.w / 2, yTop + bh / 2, C.lime, 30, 5); score += 2; }
    else {
      const cutX = cur.x < top.x ? cur.x : r, cutW = cur.w - (r - l);
      falling.push({ x: cutX, w: cutW, y: yTop, vy: 0, c: hue(stack.length) });
      cur.x = l; cur.w = r - l;
    }
    stack.push({ x: cur.x, w: cur.w });
    score += 1;
    api.score(score);
    speed += 0.12 * dpr;
    cur = { x: Math.random() < 0.5 ? -cur.w : W, w: cur.w, dir: 1 };
    cur.dir = cur.x < 0 ? 1 : -1;
  };
  return {
    input(e) { if (e.type === "tap" || (e.type === "key" && (e.key === " " || e.key === "ArrowDown"))) drop(); },
    step(dt) {
      const k = dt * 60;
      if (!dead) { cur.x += cur.dir * speed * k; if (cur.x + cur.w > W + cur.w * 0.2 || cur.x < -cur.w * 0.2) cur.dir *= -1; }
      const want = Math.max(0, (stack.length - 6) * bh);
      cam += (want - cam) * Math.min(1, dt * 6);
      for (const f of falling) { f.vy += 0.5 * dpr * k; f.y += f.vy * k; }
      parts.step(dt);
    },
    draw() {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, C.bg); sky.addColorStop(1, C.surface);
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect((i * 97) % W, ((i * 53 + cam * 0.3) % H), 1.5 * dpr, 1.5 * dpr); }
      stack.forEach((s, i) => {
        const y = H - bh * (i + 1) + cam;
        if (y > H + bh) return;
        glow(g, hue(i), 10 * dpr); g.fillStyle = hue(i); g.beginPath(); g.roundRect(s.x, y, s.w, bh - 3 * dpr, 8 * dpr); g.fill();
        g.shadowBlur = 0; g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(s.x + 6 * dpr, y + 5 * dpr, s.w - 12 * dpr, 4 * dpr);
      });
      if (!dead) {
        const y = H - bh * (stack.length + 1) + cam;
        glow(g, hue(stack.length), 18 * dpr); g.fillStyle = hue(stack.length); g.beginPath(); g.roundRect(cur.x, y, cur.w, bh - 3 * dpr, 8 * dpr); g.fill(); g.shadowBlur = 0;
      }
      for (const f of falling) { g.fillStyle = f.c; g.globalAlpha = 0.8; g.beginPath(); g.roundRect(f.x, f.y, f.w, bh - 3 * dpr, 8 * dpr); g.fill(); g.globalAlpha = 1; }
      parts.draw(g, dpr);
    },
  };
}

export const GAMES = [
  { key: "drift", name: "Kochi Night Drift", tag: "Racer · dodge autos & KSRTC buses", how: "← → or tap the left/right side to switch lanes. Grab the fuel cans, dodge the traffic.", make: neonDrift, color: "var(--ice)", icon: "Car" },
  { key: "cricket", name: "Six Machine", tag: "Cricket · timing", how: "Tap or Space as the ball reaches the bat. Perfect timing = SIX. Three wickets and you're out.", make: sixMachine, color: "#2dc653", icon: "Target", fresh: true },
  { key: "penalty", name: "Penalty King", tag: "Football · aim", how: "Tap (or ← ↑ →) where you want to shoot. Hit the +3 ring for top bins. Three misses and it's over.", make: penaltyKing, color: "#ffd60a", icon: "Goal", fresh: true },
  { key: "breaker", name: "Pulse Breaker", tag: "Brick breaker", how: "Move the mouse / drag to steer. Tap or Space to launch.", make: pulseBreaker, color: "var(--mint)", icon: "Blocks" },
  { key: "orbit", name: "Orbit Hop", tag: "Reflex", how: "Tap or Space to hop rings. ← → reverses direction. Stars good, shards bad.", make: orbitHop, color: "var(--lime)", icon: "Orbit" },
  { key: "stack", name: "Sky Stack", tag: "Timing", how: "Tap or Space to drop the block. Perfect drops sparkle and score double.", make: skyStack, color: "#a98bff", icon: "Layers" },
];
