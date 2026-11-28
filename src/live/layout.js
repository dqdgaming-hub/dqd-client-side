/**
 * DQD café floor plan (metres). Change numbers here to match exact measurements — the 3D scene, the 2D
 * fallback plan and the camera presets all read from this file.
 *
 *   x → right, z → towards the entrance (bottom of the blueprint).  Origin = centre of the floor.
 *
 *   ┌──────────────────────────────────────────────┐  back wall
 *   │ PS5 ZONE (3 stations) │   KITCHEN    │        │
 *   │                       │──────────────│  POOL  │
 *   ├────────── ┐           │  ( COUNTER ) │  TABLE │
 *   │ STREAMING │           │              │        │
 *   │  THEATRE  │                                   │
 *   └──────────────────────[ ENTRANCE ]─────────────┘
 */
export const FLOOR = { width: 16, depth: 11, wallHeight: 2.8, lowWall: 1.05 };
const W = FLOOR.width / 2;
const D = FLOOR.depth / 2;

export const ZONES = {
  ps5: { label: "PS5 Gaming Zone", x0: -W, x1: -2.6, z0: -D, z1: -0.4 },
  theatre: { label: "Streaming Theatre", x0: -W, x1: -2.6, z0: 0.4, z1: D },
  counter: { label: "Counter & Kitchen", x0: -1.8, x1: 2.4, z0: -D, z1: 2.2 },
  pool: { label: "Pool / Snooker", x0: 3.2, x1: W, z0: -4.2, z1: 3.6 },
  entrance: { label: "Entrance", x0: -1.2, x1: 1.2, z0: 4.4, z1: D },
};

/** Where each live station sits on the floor (matched to LiveStation.code from the API). */
export const STATIONS = {
  "PS5-01": { x: -7.05, z: -4.0, zone: "ps5", label: { y: 2.25 } },
  "PS5-02": { x: -5.25, z: -4.0, zone: "ps5", label: { y: 2.25 } },
  "PS5-03": { x: -3.45, z: -4.0, zone: "ps5", label: { y: 2.25 } },
  "STREAM-01": { x: -5.2, z: 2.95, zone: "theatre", label: { y: 2.5 } },
  "POOL-01": { x: 5.6, z: -0.2, zone: "pool", label: { y: 2.0 } },
  "COUNTER-01": { x: 0.3, z: 0.7, zone: "counter", label: { y: 1.9 } },
  "KITCHEN-01": { x: 0.3, z: -4.1, zone: "counter", label: { y: 2.6 } },
};

/** Camera presets: [position], [target]. */
export const VIEWS = {
  overview: { label: "Overview", pos: [9, 14, 15.5], target: [0, 0, 0.4], mobile: { pos: [12, 22, 24] } },
  ps5: { label: "PS5 zone", pos: [-4.6, 5.2, 2.2], target: [-5.2, 0.6, -3.8] },
  theatre: { label: "Theatre", pos: [-7.7, 4.9, 8.9], target: [-3.8, 0.8, 3.0] }, // from behind the audience, facing the screen
  counter: { label: "Counter", pos: [4.4, 4.8, 6.2], target: [0.3, 0.6, -0.9] },
  pool: { label: "Pool", pos: [1.6, 5.2, 4.6], target: [5.6, 0.5, -0.2] },
  entrance: { label: "Entrance", pos: [0, 3.0, 12.5], target: [0, 1.0, 2.5] },
  top: { label: "Top-down", pos: [0, 26, 0.01], target: [0, 0, 0], mobile: { pos: [0, 36, 0.01] } },
};

export const ZONE_FILTERS = [
  { key: "all", label: "All areas" },
  { key: "ps5", label: "PS5" },
  { key: "simulator", label: "Simulator" },
  { key: "stream", label: "Streaming" },
  { key: "pool", label: "Pool / Snooker" },
  { key: "available", label: "Available" },
  { key: "occupied", label: "Occupied" },
];
