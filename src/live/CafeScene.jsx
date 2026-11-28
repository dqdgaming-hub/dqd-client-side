/**
 * DQD café — interactive 3D digital twin (React Three Fiber + drei). Lazy-loaded only on /live.
 *
 * Rendering is on demand (frameloop="demand"): frames are drawn when the camera moves, data changes or a
 * status indicator is animating — never a constant 60 fps loop. Low-power devices get no shadows, lower DPR
 * and simpler materials.
 */
import { CameraControls, Instance, Instances, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { createContext, memo, useContext, useEffect, useImperativeHandle, useMemo, useRef, forwardRef } from "react";
import * as THREE from "three";
import { FLOOR, STATIONS, VIEWS, ZONES } from "./layout";
import { matchesFilter, STATUS } from "./logic";

const W = FLOOR.width / 2;
const D = FLOOR.depth / 2;
const H = FLOOR.wallHeight;
const CYAN = "#29AAE4";
const SHIRTS = ["#29AAE4", "#f97316", "#a855f7", "#22c55e", "#ef4444", "#eab308", "#ec4899", "#14b8a6"];
const SKINS = ["#f1c7a5", "#d9a37c", "#a8714d", "#7a4b2f"];
const HAIR = ["#1f1a17", "#3b2a20", "#5a3b22", "#0d0d0d"];

/* ───────────── procedural textures (no image downloads) ───────────── */
function canvasTexture(size, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function noise(ctx, size, base, spread, dots = 2400) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < dots; i++) {
    const v = Math.random() * spread;
    ctx.fillStyle = `rgba(255,255,255,${v})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.4, 1.4);
  }
}
function signTexture() {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = "#0d1114";
    ctx.fillRect(0, 0, s, s);
    ctx.font = "900 132px Orbitron, Barlow Condensed, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = CYAN;
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 28;
    ctx.fillText("DQD", s / 2, s * 0.52);
    ctx.font = "700 46px Orbitron, Barlow Condensed, sans-serif";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#e6f6fd";
    ctx.fillText("GAMING HUB", s / 2, s * 0.74);
  });
}
function movieTexture(kind) {
  return canvasTexture(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    if (kind === "stream") { g.addColorStop(0, "#1b3a6b"); g.addColorStop(0.5, "#29AAE4"); g.addColorStop(1, "#f59e0b"); }
    else { g.addColorStop(0, "#0f2a3a"); g.addColorStop(0.6, "#29AAE4"); g.addColorStop(1, "#7c3aed"); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "rgba(255,255,255,.18)";
    for (let i = 0; i < 6; i++) ctx.fillRect(0, (i * s) / 6 + 6, s, 3);
  });
}

/* ───────────── shared materials (created once per scene, disposed on unmount) ───────────── */
const Mats = createContext(null);
const useMats = () => useContext(Mats);

function useMaterialSet(hq) {
  const set = useMemo(() => {
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const concrete = canvasTexture(256, (c, s) => noise(c, s, "#3a3f44", 0.07, 3000), [8, 6]);
    const carpet = canvasTexture(128, (c, s) => noise(c, s, "#1d2433", 0.05, 2600), [10, 10]);
    const tiles = canvasTexture(128, (c, s) => { c.fillStyle = "#cfd5da"; c.fillRect(0, 0, s, s); c.fillStyle = "#9aa3ab"; c.fillRect(0, 0, s / 2, s / 2); c.fillRect(s / 2, s / 2, s / 2, s / 2); }, [8, 6]);
    const rubber = canvasTexture(128, (c, s) => { noise(c, s, "#25292e", 0.05, 1600); c.strokeStyle = "rgba(41,170,228,.18)"; c.lineWidth = 2; c.strokeRect(1, 1, s - 2, s - 2); }, [6, 5]);
    return {
      floor: std({ map: concrete, roughness: 0.55, metalness: 0.15, color: "#ffffff" }),
      carpet: std({ map: carpet, roughness: 1 }),
      tiles: std({ map: tiles, roughness: 0.5 }),
      rubber: std({ map: rubber, roughness: 0.85 }),
      wall: std({ color: "#2b3035", roughness: 0.92 }),
      wallDark: std({ color: "#1c2024", roughness: 0.95 }),
      panel: std({ color: "#353b42", roughness: 0.8 }),
      trim: std({ color: "#15181b", roughness: 0.6, metalness: 0.3 }),
      metal: std({ color: "#a5adb5", roughness: 0.32, metalness: 0.85 }),
      steel: std({ color: "#c6ccd2", roughness: 0.25, metalness: 0.9 }),
      black: std({ color: "#0e1013", roughness: 0.4, metalness: 0.2 }),
      white: std({ color: "#eef1f3", roughness: 0.35 }),
      wood: std({ color: "#4a3426", roughness: 0.6 }),
      woodDark: std({ color: "#2e2018", roughness: 0.55 }),
      quartz: std({ color: "#e4e7ea", roughness: 0.2, metalness: 0.05 }),
      sofa: std({ color: "#3d4656", roughness: 0.95 }),
      cushion: std({ color: "#4b566a", roughness: 1 }),
      leather: std({ color: "#1d2127", roughness: 0.5 }),
      seat: std({ color: "#5a2430", roughness: 0.85 }),
      felt: std({ color: "#1d6b3c", roughness: 0.95 }),
      feltDark: std({ color: "#164f2d", roughness: 0.95 }),
      glass: new THREE.MeshStandardMaterial({ color: "#a8d8ee", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
      led: new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: hq ? 2.2 : 1.6, toneMapped: false }),
      warm: new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ffcf8a", emissiveIntensity: 1.6, toneMapped: false }),
      screenOff: std({ color: "#07090b", roughness: 0.2, metalness: 0.4 }),
      sign: (() => { const t = signTexture(); return new THREE.MeshStandardMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.1, toneMapped: false }); })(),
      movieTv: new THREE.MeshBasicMaterial({ map: movieTexture("tv"), toneMapped: false }),
      movieStream: new THREE.MeshBasicMaterial({ map: movieTexture("stream"), toneMapped: false }),
      hit: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      shirts: SHIRTS.map((color) => std({ color, roughness: 0.85 })),
      skins: SKINS.map((color) => std({ color, roughness: 0.7 })),
      hair: HAIR.map((color) => std({ color, roughness: 0.9 })),
      jeans: std({ color: "#2d3e5c", roughness: 0.95 }),
      cone: std({ color: "#f97316", roughness: 0.6 }),
      stripe: std({ map: canvasTexture(64, (c, sz) => { c.fillStyle = "#facc15"; c.fillRect(0, 0, sz, sz); c.fillStyle = "#111"; for (let i = -sz; i < sz * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 8, 0); c.lineTo(i + 8 - sz, sz); c.lineTo(i - sz, sz); c.fill(); } }, [6, 1]), roughness: 0.6 }),
    };
  }, [hq]);
  useEffect(() => () => {
    Object.values(set).flat().forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
  }, [set]);
  return set;
}

/* ───────────── primitives ───────────── */
function Box({ args, position, rotation, m, cast = true, receive = true, ...rest }) {
  return (
    <mesh position={position} rotation={rotation} material={m} castShadow={cast} receiveShadow={receive} {...rest}>
      <boxGeometry args={args} />
    </mesh>
  );
}
function Cyl({ args, position, rotation, m, cast = true }) {
  return (
    <mesh position={position} rotation={rotation} material={m} castShadow={cast} receiveShadow>
      <cylinderGeometry args={args} />
    </mesh>
  );
}

/* ───────────── status indicator (floor outline + glow) ───────────── */
function StatusPad({ w, d, status, active, dim, pulse }) {
  const color = STATUS[status]?.color || STATUS.closed.color;
  const fill = useRef();
  const edge = useMemo(() => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true }), [color]);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false }), [color]);
  useEffect(() => () => { edge.dispose(); glow.dispose(); }, [edge, glow]);
  edge.opacity = dim ? 0.25 : 1;
  useFrame(({ clock }) => {
    if (!fill.current) return;
    const base = dim ? 0.03 : active ? 0.24 : 0.12;
    fill.current.material.opacity = pulse && !dim ? base + Math.sin(clock.elapsedTime * 3) * 0.06 : base;
  });
  const t = active ? 0.09 : 0.05;
  return (
    <group position={[0, 0.012, 0]}>
      <mesh ref={fill} rotation={[-Math.PI / 2, 0, 0]} material={glow}><planeGeometry args={[w, d]} /></mesh>
      {[[0, -d / 2, w + t, t], [0, d / 2, w + t, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]].map(([x, z, a, b], i) => (
        <mesh key={i} position={[x, 0.004, z]} rotation={[-Math.PI / 2, 0, 0]} material={edge}><planeGeometry args={[a, b]} /></mesh>
      ))}
    </group>
  );
}

/* ───────────── interactive wrapper: hover + click + highlight ───────────── */
function StationShell({ station, ui, children, pad, labelY, hit }) {
  const p = STATIONS[station.code];
  const selected = ui.selected === station.code;
  const hovered = ui.hovered === station.code;
  const dim = !matchesFilter(station, ui.filter);
  const over = (e) => { e.stopPropagation(); ui.setHovered(station.code); document.body.style.cursor = "pointer"; };
  const out = () => { ui.setHovered(null); document.body.style.cursor = ""; };
  return (
    <group position={[p.x, 0, p.z]}>
      {children}
      {pad && <StatusPad w={pad[0]} d={pad[1]} status={station.status} active={selected || hovered} dim={dim} pulse={station.status === "occupied" && !ui.reduced} />}
      <mesh position={hit.pos} material={ui.mats.hit} onClick={(e) => { e.stopPropagation(); ui.onSelect(station.code); }} onPointerOver={over} onPointerOut={out}>
        <boxGeometry args={hit.size} />
      </mesh>
    </group>
  );
}

/* ───────────── live screen: game cover art (or a title card) drawn into a canvas texture ───────────── */
function useScreenTexture(title, image, caption) {
  const invalidate = useThree((st) => st.invalidate);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 288;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.canvas = c;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => {
    if (!title) return undefined;
    const c = tex.userData.canvas;
    const ctx = c.getContext("2d");
    const paint = (img) => {
      const g = ctx.createLinearGradient(0, 0, 512, 288);
      g.addColorStop(0, "#0f2a3a"); g.addColorStop(0.6, "#1f7fb0"); g.addColorStop(1, "#5b2fb8");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 288);
      if (img) {
        const r = Math.max(512 / img.width, 288 / img.height);
        ctx.drawImage(img, (512 - img.width * r) / 2, (288 - img.height * r) / 2, img.width * r, img.height * r);
      } else {
        ctx.fillStyle = "rgba(255,255,255,.08)";
        for (let i = 0; i < 9; i++) ctx.fillRect(0, i * 32 + 10, 512, 4);
        ctx.beginPath();
        ctx.moveTo(380, 60); ctx.lineTo(470, 110); ctx.lineTo(380, 160); ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,.14)";
        ctx.fill();
      }
      const band = ctx.createLinearGradient(0, 140, 0, 288);
      band.addColorStop(0, "rgba(0,0,0,0)"); band.addColorStop(1, "rgba(0,0,0,.86)");
      ctx.fillStyle = band;
      ctx.fillRect(0, 140, 512, 148);
      ctx.font = "800 22px Barlow Condensed, sans-serif";
      ctx.fillStyle = CYAN;
      ctx.fillText(caption, 22, 226);
      let size = 44;
      ctx.font = `900 ${size}px Barlow Condensed, sans-serif`;
      while (ctx.measureText(title).width > 468 && size > 22) { size -= 2; ctx.font = `900 ${size}px Barlow Condensed, sans-serif`; }
      ctx.fillStyle = "#ffffff";
      ctx.fillText(title, 22, 266);
      tex.needsUpdate = true;
      invalidate();
    };
    paint(null);
    if (!image) return undefined;
    const img = new Image();
    img.crossOrigin = "anonymous"; // the API sends CORS headers; without them the image just doesn't load (never taints)
    img.onload = () => paint(img);
    img.src = image;
    return () => { img.onload = null; };
  }, [title, image, caption, tex, invalidate]);
  return tex;
}

function useScreenMaterial(title, image, caption) {
  const tex = useScreenTexture(title, image, caption);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex]);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

/* ───────────── people (simple, friendly low-poly figures — only where a place is really in use) ───────────── */
function Limb({ r = 0.05, len = 0.3, position, rotation, m }) {
  return <mesh position={position} rotation={rotation} material={m} castShadow><capsuleGeometry args={[r, len, 3, 8]} /></mesh>;
}

function Person({ position, rotation = 0, i = 0, pose = "sit", reduced }) {
  const m = useMats();
  const body = useRef();
  const shirt = m.shirts[i % m.shirts.length];
  const skin = m.skins[(i * 3 + 1) % m.skins.length];
  const hair = m.hair[i % m.hair.length];
  useFrame(({ clock }) => {
    if (!body.current || reduced) return;
    const t = clock.elapsedTime + i * 1.7;
    body.current.rotation.z = Math.sin(t * 1.2) * (pose === "drive" ? 0.06 : 0.03);
    body.current.rotation.x = pose === "stand" ? 0.25 + Math.sin(t * 0.9) * 0.04 : 0;
  });
  const stand = pose === "stand";
  const hip = stand ? 0.86 : 0;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <group ref={body} position={[0, hip, 0]}>
        <mesh position={[0, 0.3, 0.02]} material={shirt} castShadow><capsuleGeometry args={[0.13, 0.26, 4, 10]} /></mesh>
        <mesh position={[0, 0.66, 0]} material={skin} castShadow><sphereGeometry args={[0.1, 16, 12]} /></mesh>
        <mesh position={[0, 0.69, 0.015]} material={hair}><sphereGeometry args={[0.104, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        {[-1, 1].map((sd) => (
          <Limb key={sd} r={0.042} len={pose === "drive" ? 0.3 : 0.22} m={shirt}
            position={[sd * 0.16, pose === "drive" ? 0.4 : 0.32, pose === "drive" ? -0.16 : -0.1]}
            rotation={[pose === "drive" ? 1.25 : stand ? 0.9 : 1.05, 0, sd * 0.22]} />
        ))}
        {pose === "sit" && <Box args={[0.17, 0.045, 0.08]} position={[0, 0.24, -0.25]} m={m.black} cast={false} />}
        {stand && <Cyl args={[0.008, 0.014, 1.45, 8]} position={[0.05, 0.25, -0.55]} rotation={[1.32, 0, 0]} m={m.wood} cast={false} />}
      </group>
      {stand ? (
        [-1, 1].map((sd) => <Limb key={sd} r={0.06} len={0.62} position={[sd * 0.08, 0.43, 0]} m={m.jeans} />)
      ) : (
        <>
          {[-1, 1].map((sd) => <Limb key={`t${sd}`} r={0.056} len={0.3} position={[sd * 0.075, 0.04, -0.2]} rotation={[Math.PI / 2, 0, 0]} m={m.jeans} />)}
          {[-1, 1].map((sd) => pose === "drive"
            ? <Limb key={`s${sd}`} r={0.05} len={0.32} position={[sd * 0.085, -0.06, -0.55]} rotation={[1.25, 0, 0]} m={m.jeans} />
            : <Limb key={`s${sd}`} r={0.05} len={0.36} position={[sd * 0.075, -0.25, -0.42]} m={m.jeans} />)}
        </>
      )}
    </group>
  );
}

/** Two cones + striped bar: a place switched off in Screens & spaces (frozen, under maintenance). */
function MaintenanceBarrier({ width = 1.4, position = [0, 0, 0], rotation = 0 }) {
  const m = useMats();
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[-width / 2, width / 2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Cyl args={[0.025, 0.14, 0.5, 14]} position={[0, 0.27, 0]} m={m.cone} />
          <Box args={[0.32, 0.03, 0.32]} position={[0, 0.015, 0]} m={m.black} />
        </group>
      ))}
      <Box args={[width, 0.09, 0.03]} position={[0, 0.44, 0]} m={m.stripe} />
    </group>
  );
}

/* ───────────── furniture ───────────── */
function Sofa({ position, rotation = 0, width = 1.5 }) {
  const m = useMats();
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Box args={[width, 0.28, 0.82]} position={[0, 0.2, 0]} m={m.sofa} />
      <Box args={[width, 0.5, 0.2]} position={[0, 0.5, 0.31]} m={m.sofa} />
      <Box args={[0.16, 0.42, 0.82]} position={[-width / 2 + 0.08, 0.38, 0]} m={m.sofa} />
      <Box args={[0.16, 0.42, 0.82]} position={[width / 2 - 0.08, 0.38, 0]} m={m.sofa} />
      {[-0.36, 0.36].map((x) => <RoundedBox key={x} args={[width / 2 - 0.2, 0.14, 0.6]} radius={0.05} smoothness={2} position={[x * (width / 1.5), 0.41, -0.04]} material={m.cushion} castShadow />)}
      <Box args={[width - 0.1, 0.06, 0.7]} position={[0, 0.04, 0]} m={m.black} />
    </group>
  );
}

function TvWall({ playing, wide = 1.3, screen }) {
  const m = useMats();
  return (
    <group>
      <Box args={[wide + 0.4, 1.7, 0.05]} position={[0, 1.15, -0.03]} m={m.panel} />
      <Box args={[wide, wide * 0.58, 0.06]} position={[0, 1.35, 0.03]} m={m.black} />
      <mesh position={[0, 1.35, 0.065]} material={playing ? screen || m.movieTv : m.screenOff}><planeGeometry args={[wide - 0.06, wide * 0.58 - 0.06]} /></mesh>
      <Box args={[wide + 0.3, 0.025, 0.03]} position={[0, 0.98, 0.04]} m={m.led} cast={false} />
      <Box args={[1.15, 0.42, 0.42]} position={[0, 0.21, 0.2]} m={m.trim} />
      <Box args={[0.1, 0.36, 0.26]} position={[0.32, 0.6, 0.2]} m={m.white} />
      <Box args={[0.04, 0.3, 0.24]} position={[0.32, 0.6, 0.2]} m={m.black} />
    </group>
  );
}

function SimRig() {
  const m = useMats();
  return (
    <group>
      <Box args={[0.55, 0.06, 1.25]} position={[0, 0.06, 0]} m={m.metal} />
      <RoundedBox args={[0.5, 0.12, 0.52]} radius={0.05} smoothness={2} position={[0, 0.42, 0.28]} material={m.leather} castShadow />
      <RoundedBox args={[0.5, 0.75, 0.12]} radius={0.05} smoothness={2} position={[0, 0.78, 0.55]} rotation={[0.25, 0, 0]} material={m.leather} castShadow />
      <Box args={[0.06, 0.6, 0.06]} position={[0, 0.36, -0.35]} m={m.metal} />
      <mesh position={[0, 0.68, -0.3]} rotation={[0.35, 0, 0]} material={m.black} castShadow><torusGeometry args={[0.15, 0.025, 10, 28]} /></mesh>
      <Box args={[0.34, 0.04, 0.18]} position={[0, 0.12, -0.5]} rotation={[-0.4, 0, 0]} m={m.black} />
      <Box args={[0.5, 0.012, 0.012]} position={[0, 0.07, -0.62]} m={m.led} cast={false} />
    </group>
  );
}

/* ───────────── zones ───────────── */
function Ps5Station({ station, ui }) {
  const m = useMats();
  const sim = (station.modes || []).includes("simulator");
  const playing = station.status === "occupied";
  const title = playing ? station.game?.title || station.activity || "PlayStation 5" : "";
  const screen = useScreenMaterial(title, playing ? station.game?.image : null, station.mode === "simulator" ? "RACING SIM · NOW PLAYING" : "NOW PLAYING");
  const n = playing ? Math.max(1, Math.min(station.players || 1, 4)) : 0;
  const driving = playing && sim && station.mode === "simulator";
  const sofaX = sim ? 0.28 : 0;
  const onSofa = Math.max(0, n - (driving ? 1 : 0));
  const spots = sim ? [-0.26, 0.26] : onSofa === 1 ? [0] : onSofa === 2 ? [-0.33, 0.33] : [-0.47, 0, 0.47];
  return (
    <StationShell station={station} ui={ui} pad={[1.62, 2.7]} labelY={2.3} hit={{ pos: [0, 0.8, -0.3], size: [1.6, 1.6, 2.6] }}>
      <group position={[0, 0, -5.38 - STATIONS[station.code].z]}><TvWall playing={playing} screen={screen} /></group>
      <Sofa position={[sofaX, 0, 0.75]} rotation={0} width={sim ? 1.1 : 1.45} />
      {sim && <group position={[-0.5, 0, -0.35]}><SimRig /></group>}
      <Cyl args={[0.16, 0.16, 0.42, 16]} position={[sim ? 0.62 : 0.66, 0.21, -0.2]} m={m.trim} />
      {driving && <Person position={[-0.5, 0.48, -0.1]} pose="drive" i={1} reduced={ui.reduced} />}
      {spots.slice(0, onSofa).map((x, k) => <Person key={k} position={[sofaX + x, 0.48, 0.74]} i={k + 2 + station.code.length} reduced={ui.reduced} />)}
      {station.frozen && <MaintenanceBarrier width={1.3} position={[0, 0, 1.25]} />}
    </StationShell>
  );
}

function Ps5Zone() {
  const m = useMats();
  const z = ZONES.ps5;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(z.x0 + z.x1) / 2, 0.004, (z.z0 + z.z1) / 2]} material={m.rubber} receiveShadow><planeGeometry args={[z.x1 - z.x0, z.z1 - z.z0]} /></mesh>
      {[-6.15, -4.35].map((x) => <Box key={x} args={[0.06, 1.5, 2.6]} position={[x, 0.75, -4.2]} m={m.panel} />)}
      <Box args={[0.08, FLOOR.lowWall, 3.2]} position={[z.x1, FLOOR.lowWall / 2, -3.9]} m={m.wall} />
      <Box args={[0.04, 0.03, 3.2]} position={[z.x1, FLOOR.lowWall + 0.01, -3.9]} m={m.led} cast={false} />
      <Box args={[5.3, 0.06, 0.06]} position={[(z.x0 + z.x1) / 2, H - 0.25, -5.42]} m={m.led} cast={false} />
    </group>
  );
}

function Theatre({ station, ui }) {
  const m = useMats();
  const z = ZONES.theatre;
  const playing = station.status === "occupied";
  const screen = useScreenMaterial(playing ? station.activity || "Private screening" : "", null, "NOW SHOWING");
  // Screen on the right-hand wall; two rows face it (front row nearest), so the audience looks left -> right.
  const C = 0.65; // seating centred in front of the screen
  const seats = [];
  [0.7, -0.75].forEach((dx, row) => [-1.25, -0.42, 0.42, 1.25].forEach((dz) => seats.push([dx, row * 0.18, dz + C])));
  const n = playing ? Math.max(1, Math.min(station.players || 1, seats.length)) : 0;
  return (
    <>
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(z.x0 + z.x1) / 2, 0.004, (z.z0 + z.z1) / 2]} material={m.carpet} receiveShadow><planeGeometry args={[z.x1 - z.x0, z.z1 - z.z0]} /></mesh>
        <Box args={[z.x1 - z.x0, 1.5, 0.12]} position={[(z.x0 + z.x1) / 2, 0.75, z.z0]} m={m.wallDark} />
        <Box args={[z.x1 - z.x0, 0.03, 0.06]} position={[(z.x0 + z.x1) / 2, 1.51, z.z0]} m={m.led} cast={false} />
        <Box args={[0.1, FLOOR.lowWall, 3.3]} position={[z.x1, FLOOR.lowWall / 2, 3.85]} m={m.wallDark} />
        <Box args={[0.1, FLOOR.lowWall, 0.8]} position={[z.x1, FLOOR.lowWall / 2, 0.8]} m={m.wallDark} />
        <Box args={[0.06, 0.03, 3.3]} position={[z.x1, FLOOR.lowWall + 0.01, 3.85]} m={m.led} cast={false} />
      </group>
      <StationShell station={station} ui={ui} pad={[4.9, 4.7]} labelY={2.75} hit={{ pos: [0, 0.8, 0], size: [5, 1.6, 4.6] }}>
        <group position={[2.42, 0, C + 0.1]}>
          <Box args={[0.14, 0.9, 3.1]} position={[0.02, 0.45, 0]} m={m.trim} />
          <Box args={[0.1, 1.75, 3.05]} position={[0, 1.6, 0]} m={m.black} />
          <mesh position={[-0.06, 1.6, 0]} rotation={[0, -Math.PI / 2, 0]} material={playing ? screen : m.screenOff}><planeGeometry args={[2.9, 1.63]} /></mesh>
          <Box args={[0.04, 0.03, 3.0]} position={[-0.06, 0.72, 0]} m={m.led} cast={false} />
          {[-1.62, 1.62].map((dz) => <Box key={dz} args={[0.28, 1.0, 0.3]} position={[-0.12, 0.5, dz]} m={m.black} />)}
        </group>
        <Box args={[1.5, 0.18, 4.0]} position={[-0.75, 0.09, C]} m={m.wallDark} />
        <Instances limit={8} material={m.seat} castShadow receiveShadow>
          <boxGeometry args={[0.7, 0.42, 0.72]} />
          {seats.map(([x, y, dz], i) => <Instance key={i} position={[x, 0.3 + y, dz]} />)}
        </Instances>
        <Instances limit={8} material={m.seat} castShadow>
          <boxGeometry args={[0.18, 0.62, 0.72]} />
          {seats.map(([x, y, dz], i) => <Instance key={i} position={[x - 0.3, 0.6 + y, dz]} rotation={[0, 0, 0.18]} />)}
        </Instances>
        <Instances limit={16} material={m.leather} castShadow>
          <boxGeometry args={[0.66, 0.5, 0.08]} />
          {seats.flatMap(([x, y, dz], i) => [-0.37, 0.37].map((o) => <Instance key={`${i}${o}`} position={[x, 0.36 + y, dz + o]} />))}
        </Instances>
        {seats.slice(0, n).map(([x, y, dz], i) => <Person key={i} position={[x - 0.06, 0.51 + y, dz]} rotation={-Math.PI / 2} i={i} reduced={ui.reduced} />)}
        {station.frozen && <MaintenanceBarrier width={1.6} position={[2.0, 0, -1.4]} rotation={Math.PI / 2} />}
      </StationShell>
      <pointLight position={[-3.4, 1.7, 3.7]} color="#5fb6ff" intensity={playing ? 6 : 0.6} distance={6} decay={2} />
    </>
  );
}

/** Oval counter: an extruded elliptical ring, open at the back for staff. */
function ovalShape(rx, rz, irx, irz, gap = 0.55) {
  const s = new THREE.Shape();
  const a0 = Math.PI / 2 + gap;
  const a1 = Math.PI / 2 - gap + Math.PI * 2;
  s.moveTo(Math.cos(a0) * rx, Math.sin(a0) * rz);
  s.absellipse(0, 0, rx, rz, a0, a1, false);
  s.lineTo(Math.cos(a1) * irx, Math.sin(a1) * irz);
  s.absellipse(0, 0, irx, irz, a1, a0, true);
  s.closePath();
  return s;
}

function CounterAndKitchen({ counter, kitchen, ui }) {
  const m = useMats();
  const body = useMemo(() => new THREE.ExtrudeGeometry(ovalShape(2.0, 1.15, 1.45, 0.62), { depth: 1.0, bevelEnabled: false, curveSegments: 48 }), []);
  const top = useMemo(() => new THREE.ExtrudeGeometry(ovalShape(2.08, 1.22, 1.38, 0.56), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 48 }), []);
  const strip = useMemo(() => new THREE.ExtrudeGeometry(ovalShape(1.97, 1.12, 1.92, 1.07), { depth: 0.03, bevelEnabled: false, curveSegments: 48 }), []);
  useEffect(() => () => { body.dispose(); top.dispose(); strip.dispose(); }, [body, top, strip]);
  const stools = Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI * 1.5 + (i - 2.5) * 0.36;
    return [Math.cos(a) * 2.45, -Math.sin(a) * 1.55];
  });
  const k = ZONES.counter;
  return (
    <>
      {counter && (
        <StationShell station={counter} ui={ui} pad={[4.6, 2.9]} labelY={1.95} hit={{ pos: [0, 0.6, 0], size: [4.2, 1.2, 2.5] }}>
          <group rotation={[-Math.PI / 2, 0, 0]}>
            <mesh geometry={body} material={m.woodDark} castShadow receiveShadow />
            <mesh geometry={top} material={m.quartz} position={[0, 0, 1.0]} castShadow />
            <mesh geometry={strip} material={m.led} position={[0, 0, 0.06]} />
          </group>
          <Box args={[0.34, 0.24, 0.04]} position={[0.5, 1.2, -0.66]} rotation={[-0.4, 0.3, 0]} m={m.black} />
          <Box args={[0.3, 0.02, 0.22]} position={[-0.6, 1.07, -0.75]} m={m.black} />
          <Instances limit={6} material={m.metal} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.72, 10]} />
            {stools.map(([x, z], i) => <Instance key={i} position={[x, 0.36, z]} />)}
          </Instances>
          <Instances limit={6} material={m.leather} castShadow>
            <cylinderGeometry args={[0.19, 0.19, 0.07, 18]} />
            {stools.map(([x, z], i) => <Instance key={i} position={[x, 0.75, z]} />)}
          </Instances>
        </StationShell>
      )}
      {/* staff area + kitchen */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.3, 0.005, -4.05]} material={m.tiles} receiveShadow><planeGeometry args={[k.x1 - k.x0, 2.9]} /></mesh>
      <Box args={[1.9, 1.0, 0.1]} position={[-0.85, 0.5, -2.6]} m={m.wall} />
      <Box args={[1.9, 1.15, 0.04]} position={[-0.85, 1.6, -2.6]} m={m.glass} cast={false} />
      <Box args={[0.7, 1.0, 0.1]} position={[2.05, 0.5, -2.6]} m={m.wall} />
      <Box args={[0.1, 1.3, 2.9]} position={[k.x0, 0.65, -4.05]} m={m.wall} />
      <Box args={[0.1, 1.3, 2.9]} position={[k.x1, 0.65, -4.05]} m={m.wall} />
      <Box args={[0.06, 0.03, 2.9]} position={[k.x1, 1.31, -4.05]} m={m.led} cast={false} />
      {kitchen && (
        <StationShell station={kitchen} ui={ui} pad={[4.0, 2.7]} labelY={2.6} hit={{ pos: [0, 1, 0], size: [4, 2, 2.6] }}>
          <group position={[0, 0, -1.05]}>
            <Box args={[3.6, 0.9, 0.62]} position={[0, 0.45, 0]} m={m.steel} />
            {[-1.0, -0.6].map((x) => [-0.12, 0.12].map((dz) => <Cyl key={`${x}${dz}`} args={[0.09, 0.09, 0.02, 16]} position={[x, 0.91, dz]} m={m.black} />))}
            <Box args={[0.55, 0.12, 0.45]} position={[0.1, 0.96, 0]} m={m.black} />
            <Box args={[0.3, 0.08, 0.25]} position={[0.7, 0.95, 0]} m={m.warm} cast={false} />
            <Box args={[1.6, 0.4, 0.7]} position={[-0.6, 2.05, 0.05]} m={m.steel} />
            <Box args={[1.3, 0.5, 0.25]} position={[0.9, 1.6, -0.2]} m={m.wood} />
            {[-0.2, 0.2].map((x) => <Cyl key={x} args={[0.07, 0.07, 0.16, 12]} position={[0.9 + x, 1.93, -0.2]} m={m.white} />)}
          </group>
          <Box args={[0.75, 1.95, 0.7]} position={[1.55, 0.98, 0.35]} m={m.steel} />
          <Box args={[1.4, 0.9, 0.7]} position={[-0.4, 0.45, 0.65]} m={m.steel} />
          <Box args={[0.3, 0.1, 0.2]} position={[-0.6, 0.95, 0.65]} m={m.wood} />
          <pointLight position={[0, 2.2, 0]} color="#ffd9a0" intensity={kitchen.status === "closed" ? 0 : 4} distance={5} decay={2} />
        </StationShell>
      )}
    </>
  );
}

function PoolTable({ station, ui }) {
  const m = useMats();
  const balls = useMemo(() => {
    const colors = ["#f5c518", "#1f4fd8", "#d62828", "#5b2a86", "#f77f00", "#1b7f3b", "#7a1f1f", "#111111", "#f5c518", "#1f4fd8", "#d62828", "#5b2a86", "#f77f00", "#1b7f3b", "#7a1f1f"];
    const out = [];
    let n = 0;
    for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++) out.push({ p: [(i - row / 2) * 0.06, 0.83, -0.65 - row * 0.052], c: colors[n++] });
    out.push({ p: [0, 0.83, 0.75], c: "#f8f8f2" });
    return out;
  }, []);
  return (
    <StationShell station={station} ui={ui} pad={[3.6, 5.2]} labelY={2.05} hit={{ pos: [0, 0.6, 0], size: [2.4, 1.2, 3.8] }}>
      <Box args={[1.3, 0.55, 2.5]} position={[0, 0.48, 0]} m={m.woodDark} />
      {[[-0.6, -1.2], [0.6, -1.2], [-0.6, 1.2], [0.6, 1.2]].map(([x, z]) => <Box key={`${x}${z}`} args={[0.16, 0.42, 0.16]} position={[x, 0.21, z]} m={m.woodDark} />)}
      <Box args={[1.27, 0.04, 2.54]} position={[0, 0.79, 0]} m={m.felt} cast={false} />
      {[[0, -1.34, 1.6, 0.15], [0, 1.34, 1.6, 0.15], [-0.72, 0, 0.15, 2.84], [0.72, 0, 0.15, 2.84]].map(([x, z, w, d], i) => <Box key={i} args={[w, 0.09, d]} position={[x, 0.835, z]} m={m.wood} />)}
      {[[-0.64, -1.27], [0.64, -1.27], [-0.64, 1.27], [0.64, 1.27], [-0.67, 0], [0.67, 0]].map(([x, z], i) => <Cyl key={i} args={[0.055, 0.055, 0.1, 16]} position={[x, 0.84, z]} m={m.black} cast={false} />)}
      <Instances limit={16} castShadow>
        <sphereGeometry args={[0.028, 16, 12]} />
        <meshStandardMaterial roughness={0.15} metalness={0.05} />
        {balls.map((b, i) => <Instance key={i} position={b.p} color={b.c} />)}
      </Instances>
      {[[-0.25, 0.25], [0.3, -0.1]].map(([x, r], i) => <Cyl key={i} args={[0.007, 0.013, 1.45, 8]} position={[x, 0.825, 0.1 + i * 0.2]} rotation={[Math.PI / 2, 0, r]} m={m.wood} />)}
      <Box args={[0.5, 0.06, 2.2]} position={[0, 1.95, 0]} m={m.black} />
      <Box args={[0.42, 0.02, 2.1]} position={[0, 1.915, 0]} m={m.warm} cast={false} />
      <pointLight position={[0, 1.7, 0]} color="#ffe2b0" intensity={station.status === "occupied" ? 5 : 2.5} distance={4} decay={2} />
      {station.status === "occupied" && [[-1.05, 0.3, -Math.PI / 2], [1.05, -0.5, Math.PI / 2], [0.1, 1.85, 0], [-0.2, -1.9, Math.PI]]
        .slice(0, Math.max(1, Math.min(station.players || 1, 4)))
        .map(([x, z, r], k) => <Person key={k} position={[x, 0, z]} rotation={r} pose="stand" i={k + 5} reduced={ui.reduced} />)}
      {station.frozen && <MaintenanceBarrier width={1.5} position={[0, 0, 2.0]} />}
    </StationShell>
  );
}

function CueRack() {
  const m = useMats();
  return (
    <group position={[W - 0.08, 0, -0.2]}>
      <Box args={[0.06, 1.3, 0.8]} position={[0, 1.15, 0]} m={m.wood} />
      {[-0.27, -0.09, 0.09, 0.27].map((z) => <Cyl key={z} args={[0.008, 0.013, 1.45, 8]} position={[-0.06, 0.95, z]} m={m.woodDark} />)}
    </group>
  );
}

function Entrance() {
  const m = useMats();
  return (
    <group position={[0, 0, D]}>
      {[-1.1, 1.1].map((x) => <Box key={x} args={[0.14, 2.45, 0.2]} position={[x, 1.22, 0]} m={m.trim} />)}
      <Box args={[2.4, 0.18, 0.22]} position={[0, 2.5, 0]} m={m.trim} />
      <Box args={[0.95, 2.2, 0.03]} position={[-0.5, 1.12, 0.02]} rotation={[0, 0.35, 0]} m={m.glass} cast={false} />
      <Box args={[0.95, 2.2, 0.03]} position={[0.5, 1.12, 0.02]} rotation={[0, -0.35, 0]} m={m.glass} cast={false} />
      <Box args={[1.5, 0.5, 0.06]} position={[0, 2.95, 0.02]} m={m.sign} cast={false} />
      <Box args={[1.6, 0.02, 1.0]} position={[0, 0.012, -0.6]} m={m.black} cast={false} />
      <Box args={[2.6, 0.12, 1.2]} position={[0, -0.06, 0.6]} m={m.panel} />
      <Box args={[2.2, 0.02, 0.04]} position={[0, 2.4, -0.11]} m={m.led} cast={false} />
    </group>
  );
}

function Shell() {
  const m = useMats();
  const low = FLOOR.lowWall;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={m.floor}><planeGeometry args={[FLOOR.width, FLOOR.depth]} /></mesh>
      <Box args={[FLOOR.width, H, 0.18]} position={[0, H / 2, -D - 0.09]} m={m.wall} />
      <Box args={[0.18, H, FLOOR.depth]} position={[-W - 0.09, H / 2, 0]} m={m.wall} />
      <Box args={[0.14, low, FLOOR.depth]} position={[W + 0.07, low / 2, 0]} m={m.wall} />
      <Box args={[W - 1.2, low, 0.14]} position={[-(W + 1.2) / 2, low / 2, D + 0.07]} m={m.wall} />
      <Box args={[W - 1.2, low, 0.14]} position={[(W + 1.2) / 2, low / 2, D + 0.07]} m={m.wall} />
      {/* LED edge strips: tops of the low walls + ceiling line on the back wall */}
      <Box args={[0.05, 0.03, FLOOR.depth]} position={[W + 0.07, low + 0.015, 0]} m={m.led} cast={false} />
      <Box args={[W - 1.2, 0.03, 0.05]} position={[-(W + 1.2) / 2, low + 0.015, D + 0.07]} m={m.led} cast={false} />
      <Box args={[W - 1.2, 0.03, 0.05]} position={[(W + 1.2) / 2, low + 0.015, D + 0.07]} m={m.led} cast={false} />
      <Box args={[0.05, 0.05, FLOOR.depth]} position={[-W + 0.02, H - 0.08, 0]} m={m.led} cast={false} />
      {/* ceiling light bars (no ceiling slab, so the camera can look in) */}
      {[[-5.3, -1.6], [0.3, 2.6], [5.6, -2.2], [5.6, 1.9]].map(([x, z], i) => <Box key={i} args={[1.6, 0.04, 0.12]} position={[x, H + 0.05, z]} m={m.led} cast={false} />)}
      <CueRack />
    </group>
  );
}

/** Screen-space label layer: projects 3D anchor points to the DOM labels the page renders (one React tree,
 *  no per-label roots). Runs only on rendered frames, so it costs nothing while the scene is idle. */
function LabelProjector({ labelRef }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const invalidate = useThree((st) => st.invalidate);
  // after any data/UI change, draw one frame so freshly mounted labels get positioned
  useEffect(() => { const t = setTimeout(invalidate, 30); return () => clearTimeout(t); });
  useFrame(({ camera, size }) => {
    const els = labelRef?.current;
    if (!els) return;
    els.forEach((el) => {
      const [x, y, z] = el.__anchor || [];
      if (x === undefined) return;
      v.set(x, y, z);
      const dist = camera.position.distanceTo(v);
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.25 || Math.abs(v.y) > 1.25) { el.style.visibility = "hidden"; return; }
      const px = (v.x * 0.5 + 0.5) * size.width;
      const py = (-v.y * 0.5 + 0.5) * size.height;
      const scale = Math.min(1.12, Math.max(0.62, 15 / dist));
      el.style.visibility = "visible";
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      el.classList.toggle("far", dist > 17);
      el.style.zIndex = String(1000 - Math.round(dist * 10));
    });
  });
  return null;
}

/* ───────────── animation ticker: only while something is pulsing ───────────── */
function Ticker({ active }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => { if (!document.hidden) invalidate(); }, 60);
    return () => clearInterval(t);
  }, [active, invalidate]);
  return null;
}

/* ───────────── camera ───────────── */
const CameraRig = forwardRef(function CameraRig({ mobile, initial }, ref) {
  const controls = useRef();
  const go = (key, smooth = true) => {
    const v = VIEWS[key] || VIEWS.overview;
    const pos = (mobile && v.mobile?.pos) || v.pos;
    controls.current?.setLookAt(...pos, ...v.target, smooth);
  };
  useImperativeHandle(ref, () => ({
    view: go,
    focus: (code) => {
      const p = STATIONS[code];
      if (!p) return;
      controls.current?.setLookAt(p.x + 3.2, mobile ? 7.4 : 5.8, p.z + 6.2, p.x, 0.7, p.z, true);
    },
  }));
  useEffect(() => { go(initial, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <CameraControls ref={controls} makeDefault minDistance={3} maxDistance={mobile ? 48 : 38} maxPolarAngle={Math.PI / 2 - 0.06}
      smoothTime={0.45} draggingSmoothTime={0.12} dollySpeed={0.6} truckSpeed={1.2}
      boundaryEnclosesCamera />
  );
});

/* ───────────── scene ───────────── */
const SceneContent = memo(function SceneContent({ stations, ui, hq, labelRef }) {
  const mats = useMaterialSet(hq);
  const by = Object.fromEntries(stations.map((s) => [s.code, s]));
  const u = { ...ui, mats };
  const pulsing = !ui.reduced && stations.some((s) => s.status === "occupied");
  return (
    <Mats.Provider value={mats}>
      <color attach="background" args={["#1b1f23"]} />
      <fog attach="fog" args={["#1b1f23", 34, 70]} />
      <hemisphereLight args={["#cfe8ff", "#14171a", 0.55]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[7, 13, 9]} intensity={hq ? 1.15 : 0.9} castShadow={hq}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0004} />
      <pointLight position={[-5.3, 2.4, -3.6]} color={CYAN} intensity={hq ? 5 : 3} distance={7} decay={2} />
      <Shell />
      <Ps5Zone />
      {["PS5-01", "PS5-02", "PS5-03"].map((c) => by[c] && <Ps5Station key={c} station={by[c]} ui={u} />)}
      {by["STREAM-01"] && <Theatre station={by["STREAM-01"]} ui={u} />}
      <CounterAndKitchen counter={by["COUNTER-01"]} kitchen={by["KITCHEN-01"]} ui={u} />
      {by["POOL-01"] && <PoolTable station={by["POOL-01"]} ui={u} />}
      <Entrance />
      <LabelProjector labelRef={labelRef} />
      <Ticker active={pulsing} />
    </Mats.Provider>
  );
});

/**
 * <CafeScene stations ui cameraRef labelRef quality /> — ui: { selected, hovered, setHovered, onSelect, filter, reduced }
 * labelRef: Map of DOM label elements (each with __anchor = [x, y, z]) rendered by the page over the canvas.
 */
export default function CafeScene({ stations, ui, cameraRef, labelRef, quality = "high", initialView = "overview", mobile = false }) {
  const hq = quality === "high";
  return (
    <Canvas frameloop="demand" shadows={hq} dpr={hq ? [1, 1.75] : [1, 1.25]} camera={{ fov: mobile ? 46 : 38, near: 0.1, far: 140, position: [9, 14, 15] }}
      gl={{ antialias: hq, powerPreference: hq ? "high-performance" : "low-power", toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => ui.onSelect(null)} aria-label="Interactive 3D model of the DQD Gaming café">
      <SceneContent stations={stations} ui={ui} hq={hq} labelRef={labelRef} />
      <CameraRig ref={cameraRef} mobile={mobile} initial={initialView} />
    </Canvas>
  );
}
