// ════════════════════════════════════════════════════════════════
// AECTA — Mysuru City Traffic Intelligence Backend
// Node.js + Express server with Dijkstra routing engine
// ════════════════════════════════════════════════════════════════

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5002;

// ── Middleware ──────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Mysuru Road Network: Nodes with real GPS coordinates ───────
const nodes = [
  { id: 0, label: 'NH 275\nBengaluru Entry',  lat: 12.3350, lng: 76.6150, fx: 0.06, fy: 0.22 },
  { id: 1, label: 'Hunsur Rd\nJunction',       lat: 12.3100, lng: 76.6000, fx: 0.20, fy: 0.12 },
  { id: 2, label: 'KRS Road\nJunction',        lat: 12.3050, lng: 76.5750, fx: 0.40, fy: 0.10 },
  { id: 3, label: 'KR Circle',                 lat: 12.2958, lng: 76.6394, fx: 0.34, fy: 0.42 },
  { id: 4, label: 'Mysore Palace',             lat: 12.2958, lng: 76.6554, fx: 0.54, fy: 0.36 },
  { id: 5, label: 'City Bus Stand\n(KSRTC)',    lat: 12.3074, lng: 76.6470, fx: 0.46, fy: 0.60 },
  { id: 6, label: 'Railway\nStation',           lat: 12.3120, lng: 76.6528, fx: 0.62, fy: 0.60 },
  { id: 7, label: 'Chamundi\nHill Base',        lat: 12.2680, lng: 76.6550, fx: 0.30, fy: 0.82 },
  { id: 8, label: 'Mandakalli\nAirport',        lat: 12.2320, lng: 76.6560, fx: 0.74, fy: 0.46 },
  { id: 9, label: 'Nanjangud\nRoad Exit',       lat: 12.1250, lng: 76.6800, fx: 0.92, fy: 0.72 },
];

// ── Edges: Mysuru roads with base weights ──────────────────────
const edges = [
  { from: 0, to: 1, w: 3, name: 'NH275_S1' },
  { from: 1, to: 2, w: 3, name: 'NH275_S2' },
  { from: 0, to: 3, w: 6, name: 'NH275_DIR' },
  { from: 2, to: 4, w: 3, name: 'KRS_RD' },
  { from: 1, to: 3, w: 5, name: 'BOGADI_RD' },
  { from: 3, to: 4, w: 2, name: 'SAYAJI_RAO' },
  { from: 4, to: 5, w: 2, name: 'DHANVANTRI' },
  { from: 3, to: 5, w: 3, name: 'JLB_RD' },
  { from: 5, to: 6, w: 2, name: 'STATION_RD' },
  { from: 3, to: 6, w: 5, name: 'IRWIN_RD' },
  { from: 3, to: 7, w: 4, name: 'CHAMUNDI_RD' },
  { from: 5, to: 7, w: 4, name: 'GUNHOUSE_RD' },
  { from: 2, to: 8, w: 5, name: 'AIRPORT_RD1' },
  { from: 4, to: 8, w: 5, name: 'RING_RD' },
  { from: 6, to: 8, w: 4, name: 'METAGALLI' },
  { from: 8, to: 9, w: 3, name: 'NH766' },
  { from: 6, to: 9, w: 6, name: 'NANJ_ALT' },
  { from: 7, to: 9, w: 8, name: 'NANJ_SOUTH' },
];

// Human-readable road names
const roadNames = {
  NH275_S1: 'NH 275', NH275_S2: 'NH 275', NH275_DIR: 'NH 275 (Bypass)',
  BOGADI_RD: 'Bogadi Rd', KRS_RD: 'KRS Road', SAYAJI_RAO: 'Sayyaji Rao Rd',
  DHANVANTRI: 'Dhanvantri Rd', JLB_RD: 'JLB Rd', STATION_RD: 'Station Rd',
  IRWIN_RD: 'Irwin Rd', CHAMUNDI_RD: 'Chamundi Rd', GUNHOUSE_RD: 'Gun House Rd',
  AIRPORT_RD1: 'Airport Rd', RING_RD: 'Ring Rd', METAGALLI: 'Metagalli Rd',
  NH766: 'NH 766', NANJ_ALT: 'Nanjangud Alt', NANJ_SOUTH: 'Nanjangud South',
};

// ── Dijkstra's Algorithm ───────────────────────────────────────
function dijkstra(startId, endId, blockedNames, weightMap) {
  const dist = {};
  const prev = {};
  const visited = new Set();

  nodes.forEach(n => {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  });
  dist[startId] = 0;

  const queue = [{ id: startId, d: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.d - b.d);
    const current = queue.shift();

    if (visited.has(current.id)) continue;
    visited.add(current.id);
    if (current.id === endId) break;

    edges.forEach(edge => {
      if (edge.from !== current.id && edge.to !== current.id) return;
      const neighbor = edge.from === current.id ? edge.to : edge.from;
      if (visited.has(neighbor)) return;
      if (blockedNames.has(edge.name)) return;

      const edgeWeight = weightMap[edge.name] !== undefined
        ? weightMap[edge.name]
        : edge.w;
      if (edgeWeight === null) return;

      const newDist = dist[current.id] + edgeWeight;
      if (newDist < dist[neighbor]) {
        dist[neighbor] = newDist;
        prev[neighbor] = current.id;
        queue.push({ id: neighbor, d: newDist });
      }
    });
  }

  const path = [];
  let current = endId;
  while (current !== null) {
    path.unshift(current);
    current = prev[current];
  }

  if (path[0] !== startId) {
    return { path: [], distance: Infinity, edgePath: [] };
  }

  const edgePath = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const edge = edges.find(e =>
      (e.from === a && e.to === b) || (e.from === b && e.to === a)
    );
    if (edge) edgePath.push(edge.name);
  }

  return { path, distance: dist[endId], edgePath };
}

// ── Haversine Distance (meters) ────────────────────────────────
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ── Bearing calculation ────────────────────────────────────────
function calculateBearing(lat1, lng1, lat2, lng2) {
  const toRad = deg => (deg * Math.PI) / 180;
  const toDeg = rad => (rad * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// ── Bearing to cardinal direction ──────────────────────────────
function bearingToCardinal(bearing) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(bearing / 45) % 8];
}

// ── Scenario Definitions ───────────────────────────────────────
const SCENARIOS = {
  normal: {
    name: 'Normal Flow',
    description: 'All Mysuru corridors clear. Standard weekday traffic.',
    blocked: [],
    weights: {},
    traffic: 'Normal Flow',
    trafficCls: 'g',
    route: 'NH 275 → KRS Road → Ring Road → NH 766',
    decision: 'PROCEED: All Mysuru corridors clear. Optimal route via KRS Road and Ring Road to Nanjangud exit.',
    reason: 'MCC sensors at KR Circle (42 veh/min), Hunsur Rd (28 veh/min), KRS Rd (31 veh/min) — all within normal thresholds for weekday afternoon. Dijkstra shortest path: 0→1→2→8→9 via NH 275 + Airport Road + NH 766 with total cost 14. No Dasara events, no accidents reported. Chamundi Hill foot traffic at baseline.',
    confidence: 93,
    eta: '14 min',
    scenarios: [
      { route: 'Via KRS Rd + Airport (Primary)', traffic: 'Normal', conf: 93, out: 'Fastest, 14 min, NH 275→KRS→Airport→NH 766', best: true },
      { route: 'Via KR Circle + Metagalli', traffic: 'Normal', conf: 87, out: 'City route, 15 min, through KR Circle junction', best: false },
      { route: 'Via Bogadi + Ring Road', traffic: 'Light', conf: 74, out: 'Longer, 17 min, avoids city core', best: false },
    ],
  },
  dasara: {
    name: 'Dasara Crowd',
    description: 'Dasara procession zone active — Palace Road barricaded.',
    blocked: [],
    weights: { SAYAJI_RAO: 8, DHANVANTRI: 7, CHAMUNDI_RD: 6, KRS_RD: 5 },
    traffic: 'Dasara Peak Crowd',
    trafficCls: 'r',
    route: 'Via Bogadi Rd → JLB Rd → Metagalli → NH 766',
    decision: 'DASARA REROUTE: Palace Road and Sayyaji Rao Road at 180% capacity. All tourist traffic diverted via Bogadi and JLB Road.',
    reason: 'Dasara procession zone active: Sayyaji Rao Rd (87 veh/min vs 35 capacity), Dhanvantri Rd (72 veh/min). Weights multiplied: Sayyaji Rao ×4, Dhanvantri ×3.5, Chamundi Rd ×1.5 (devotee surge), KRS Rd ×1.7. MCC traffic police confirmed barricades at Palace North Gate. Optimal reroute: 0→1→3→6→8→9 via Bogadi + JLB + Metagalli, cost 18. Saves estimated 25 min vs attempting Palace route.',
    confidence: 79,
    eta: '18 min',
    scenarios: [
      { route: 'Bogadi → JLB → Metagalli', traffic: 'Moderate', conf: 79, out: 'Rerouted away from Palace, 18 min, best available', best: true },
      { route: 'Via Palace Road (Attempt)', traffic: 'Severe', conf: 22, out: 'Near-gridlock, 45+ min, Palace barricades active', best: false },
      { route: 'Via Chamundi South Route', traffic: 'Heavy', conf: 55, out: 'Devotee traffic, 28 min, risky during Dasara', best: false },
    ],
  },
  accident: {
    name: 'NH 275 Accident',
    description: 'Multi-vehicle collision on NH 275 near Hunsur Rd junction.',
    blocked: ['NH275_S2'],
    weights: { NH275_S1: 7 },
    traffic: 'NH 275 Accident Zone',
    trafficCls: 'r',
    route: 'Via Bogadi Rd → KR Circle → Ring Road → NH 766',
    decision: 'IMMEDIATE REROUTE: Multi-vehicle collision on NH 275 near Hunsur Rd junction. Segment blocked. Mysuru traffic police notified.',
    reason: 'CCTV at Hunsur Rd junction + NH 275 km marker confirms collision at 2.3 km from junction. Impact zone ~300m. NH275_S2 fully blocked, estimated 30-45 min clearance. NH275_S1 congested from diversion backup (7 weight). Reroute: 0→3→4→8→9 via NH 275 direct → Sayyaji Rao → Ring Road → NH 766, cost 17. Mysuru traffic police dispatched. Ambulance en route from KR Circle.',
    confidence: 84,
    eta: '17 min',
    scenarios: [
      { route: 'Bogadi → Palace → Ring Road', traffic: 'Normal', conf: 84, out: 'Rerouted, 17 min, avoids NH 275 collision', best: true },
      { route: 'Wait on NH 275', traffic: 'Blocked', conf: 18, out: 'Collision zone, 30-45 min blockage, unsafe', best: false },
      { route: 'Via Chamundi South', traffic: 'Light', conf: 63, out: 'Detour through south Mysuru, 26 min', best: false },
    ],
  },
  roadblock: {
    name: 'Palace Road Block',
    description: 'Sayyaji Rao Road and Irwin Road blocked — procession/barricade.',
    blocked: ['SAYAJI_RAO', 'IRWIN_RD'],
    weights: {},
    traffic: 'Palace Road Blockaded',
    trafficCls: 'r',
    route: 'Via JLB Rd → Station Rd → Metagalli → NH 766',
    decision: 'ROADBLOCK DIVERSION: Sayyaji Rao Road and Irwin Road blocked — procession/barricade. Only viable: JLB Road corridor.',
    reason: 'MCC confirmed roadblocks on Sayyaji Rao Rd (Vidyaranyapuram side) and Irwin Rd (near Hardinge Circle) — likely cultural procession or VIP movement. Both primary Palace-access roads impassable ~2-3 hrs. Only viable route to east: 0→1→3→5→6→8→9 via Bogadi→KR Circle→JLB→Station→Metagalli, cost 18. JLB Road at 65% capacity — manageable.',
    confidence: 72,
    eta: '18 min',
    scenarios: [
      { route: 'JLB → Station → Metagalli', traffic: 'Moderate', conf: 72, out: 'Only viable corridor, 18 min, JLB at 65%', best: true },
      { route: 'Via Palace Road (Attempt)', traffic: 'Blocked', conf: 4, out: 'Confirmed roadblock, impassable', best: false },
      { route: 'Via Chamundi South Detour', traffic: 'Light', conf: 58, out: 'Long detour south, 24 min, single lane risk', best: false },
    ],
  },
  chamundi: {
    name: 'Chamundi Surge',
    description: 'Weekend devotee surge on Chamundi Hill temple road.',
    blocked: [],
    weights: { CHAMUNDI_RD: 8, GUNHOUSE_RD: 7, NANJ_SOUTH: 6 },
    traffic: 'Chamundi Weekend Surge',
    trafficCls: 'a',
    route: 'Via KRS Rd → Ring Road → NH 766',
    decision: 'CHAMUNDI SURGE: Temple road at 220% capacity. Devotee traffic redirected. Southern routes degraded.',
    reason: 'Saturday morning — Chamundi Hills footfall surge detected: Temple Rd (76 veh/min vs 30 capacity), Gun House Rd (61 veh/min). Weekend pattern from Mysuru traffic police historical data: 85% probability of sustained surge 8AM-12PM. Weights: Chamundi Rd ×2, Gun House Rd ×1.75, Nanjangud South ×0.75 (overflow spillover). Optimal: 0→1→2→8→9 via NH 275→KRS→Airport→NH 766, cost 14. Avoids all Chamundi-affected segments.',
    confidence: 81,
    eta: '14 min',
    scenarios: [
      { route: 'NH 275 → KRS → Airport → NH 766', traffic: 'Normal', conf: 81, out: 'Avoids Chamundi zone entirely, 14 min', best: true },
      { route: 'Via KR Circle → Metagalli', traffic: 'Moderate', conf: 68, out: 'Slight Chamundi spillover at KR Circle, 16 min', best: false },
      { route: 'Via Chamundi South', traffic: 'Heavy', conf: 35, out: 'Devotee traffic overflow, 30+ min, avoid', best: false },
    ],
  },
  sensor_fail: {
    name: 'Sensor Failure',
    description: 'MCC cameras at 4 junctions offline. Fallback to manual counts.',
    blocked: [],
    weights: { NH275_S2: null, KRS_RD: null, CHAMUNDI_RD: null, METAGALLI: null },
    traffic: 'Degraded — Sensor Fallback',
    trafficCls: 'm',
    route: 'NH 275 — Default (Historical)',
    decision: 'FALLBACK: MCC cameras at 4 junctions offline (Hunsur, KRS, Chamundi, Metagalli). Using Mysuru traffic police manual count data with reduced confidence.',
    reason: 'MCC server room reports camera cluster failure — nodes at Hunsur Rd junction, KRS Rd junction, Chamundi Hill base, and Metagalli offline for 3 consecutive polling cycles (15s). Likely power relay issue Sector 4. Switched to 30-day average from Mysuru traffic police manual counts at Devaraja and Krishnaraja stations. NH275_S2, KRS_RD, CHAMUNDI_RD, METAGALLI marked uncertain (±45% margin). Route A historically optimal 76% for this window. Maintenance team dispatched.',
    confidence: 54,
    eta: '~14 min (unverified)',
    scenarios: [
      { route: 'NH 275 → Airport → NH 766 (Historical)', traffic: 'Unknown', conf: 54, out: 'Best guess from history, 14 min, ±45% uncertainty', best: true },
      { route: 'Via KR Circle → Metagalli', traffic: 'Unknown', conf: 48, out: 'Safer if NH 275 worse, 16 min, unverified', best: false },
      { route: 'Via Chamundi South', traffic: 'Unknown', conf: 41, out: 'Longest fallback, 22 min, high uncertainty', best: false },
    ],
  },
};

const EMERGENCY = {
  name: '108 Ambulance Override',
  description: 'Green corridor activated for 108 ambulance.',
  blocked: [],
  weights: {
    NH275_S1: 0.5, NH275_S2: 0.8, NH275_DIR: 0.6,
    KRS_RD: 0.7, RING_RD: 0.6, NH766: 0.5,
  },
  traffic: 'Green Corridor — CLEARED',
  trafficCls: 'g',
  route: 'GREEN CORRIDOR — NH 275 Direct → KR Circle → Hospital',
  decision: '108 AMBULANCE OVERRIDE: Green corridor activated from NH 275 entry through KR Circle to Apollo Hospital. All signals preempted.',
  reason: '108 ambulance beacon detected via active priority receiver at NH 275 entry point. All traffic signals on corridor preempted within 0.8s: Hunsur Rd, KR Circle, Sayyaji Rao, JLB junction. Weights reduced to reflect cleared corridor. Non-emergency vehicles auto-diverted to Ring Road. Mysuru traffic police notified per protocol M-108. Estimated corridor traversal: 6.2 min to hospital zone.',
  confidence: 97,
  eta: '6 min',
  scenarios: [
    { route: 'NH 275 Direct → KR Circle (Green Corridor)', traffic: 'Cleared', conf: 97, out: 'Uninterrupted, 6 min, all signals green', best: true },
    { route: 'Via KRS Road (Backup)', traffic: 'Diverted traffic', conf: 88, out: 'If corridor obstructed, 11 min', best: false },
    { route: 'Via Bogadi (Last resort)', traffic: 'Light', conf: 59, out: 'Emergency alternate, 15 min', best: false },
  ],
};

// ── Build weight map for Dijkstra ──────────────────────────────
function buildWeightMap(scenarioData) {
  const wm = {};
  edges.forEach(e => {
    wm[e.name] = scenarioData.weights[e.name] !== undefined
      ? scenarioData.weights[e.name]
      : e.w;
  });
  return wm;
}

// ── Validation helpers ─────────────────────────────────────────
function validateNodeId(id) {
  const n = parseInt(id);
  if (isNaN(n) || n < 0 || n >= nodes.length) return null;
  return n;
}

function validateLatLon(lat, lng) {
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);
  if (isNaN(latitude) || latitude < -90 || latitude > 90) return null;
  if (isNaN(longitude) || longitude < -180 || longitude > 180) return null;
  return { lat: latitude, lng: longitude };
}

// ── Find nearest node to coordinates ───────────────────────────
function findNearestNode(lat, lng) {
  let nearest = null;
  let minDist = Infinity;

  nodes.forEach(n => {
    const d = haversine(lat, lng, n.lat, n.lng);
    if (d < minDist) {
      minDist = d;
      nearest = n;
    }
  });

  return { node: nearest, distance: minDist };
}

// ════════════════════════════════════════════════════════════════
// API ROUTES
// ════════════════════════════════════════════════════════════════

// ── Health Check ───────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    version: '2.1.0',
    uptime: process.uptime(),
    city: 'Mysuru',
    nodes: nodes.length,
    edges: edges.length,
    scenarios: Object.keys(SCENARIOS).length,
    timestamp: new Date().toISOString(),
  });
});

// ── Get all nodes with coordinates ─────────────────────────────
app.get('/api/nodes', (req, res) => {
  res.json({
    count: nodes.length,
    nodes: nodes.map(n => ({
      id: n.id,
      label: n.label,
      lat: n.lat,
      lng: n.lng,
      canvasX: n.fx,
      canvasY: n.fy,
    })),
  });
});

// ── Get all edges ──────────────────────────────────────────────
app.get('/api/edges', (req, res) => {
  res.json({
    count: edges.length,
    edges: edges.map(e => ({
      from: e.from,
      to: e.to,
      weight: e.w,
      name: e.name,
      roadName: roadNames[e.name] || e.name,
      fromNode: nodes[e.from].label.replace('\n', ' '),
      toNode: nodes[e.to].label.replace('\n', ' '),
    })),
  });
});

// ── Get available scenarios ────────────────────────────────────
app.get('/api/scenarios', (req, res) => {
  res.json({
    scenarios: Object.entries(SCENARIOS).map(([key, val]) => ({
      id: key,
      name: val.name,
      description: val.description,
      traffic: val.traffic,
      confidence: val.confidence,
    })),
    emergency: {
      id: 'emergency',
      name: EMERGENCY.name,
      description: EMERGENCY.description,
    },
  });
});

// ── Main Simulation Endpoint ───────────────────────────────────
function handleSimulate(req, res) {
  const startTime = process.hrtime.bigint();

  const {
    condition = 'normal',
    emergency = false,
    startNode: startId,
    endNode: endId,
  } = req.body;

  // Validate scenario
  if (!SCENARIOS[condition] && !emergency) {
    return res.status(400).json({
      error: 'Invalid scenario',
      validScenarios: Object.keys(SCENARIOS),
    });
  }

  const scenarioData = emergency ? EMERGENCY : SCENARIOS[condition];
  const sNode = startId !== undefined ? validateNodeId(startId) : 0;
  const eNode = endId !== undefined ? validateNodeId(endId) : 9;

  if (sNode === null || eNode === null) {
    return res.status(400).json({
      error: 'Invalid node ID',
      validRange: `0 - ${nodes.length - 1}`,
    });
  }

  if (sNode === eNode) {
    return res.status(400).json({
      error: 'Start and end nodes must be different',
    });
  }

  // Run Dijkstra
  const blockedSet = new Set(scenarioData.blocked || []);
  const weightMap = buildWeightMap(scenarioData);
  const result = dijkstra(sNode, eNode, blockedSet, weightMap);

  const endTime = process.hrtime.bigint();
  const processingMs = Number(endTime - startTime) / 1e6;

  // Build edge details for the computed path
  const pathEdges = [];
  for (let i = 0; i < result.path.length - 1; i++) {
    const a = result.path[i], b = result.path[i + 1];
    const edge = edges.find(e =>
      (e.from === a && e.to === b) || (e.from === b && e.to === a)
    );
    if (edge) {
      pathEdges.push({
        name: edge.name,
        roadName: roadNames[edge.name] || edge.name,
        from: a,
        to: b,
        fromLabel: nodes[a].label.replace('\n', ' '),
        toLabel: nodes[b].label.replace('\n', ' '),
        baseWeight: edge.w,
        effectiveWeight: weightMap[edge.name],
        blocked: blockedSet.has(edge.name),
        uncertain: scenarioData.weights[edge.name] === null,
      });
    }
  }

  res.json({
    success: true,
    scenario: emergency ? 'emergency' : condition,
    emergency,
    startNode: sNode,
    endNode: eNode,
    startLabel: nodes[sNode].label.replace('\n', ' '),
    endLabel: nodes[eNode].label.replace('\n', ' '),
    startCoords: { lat: nodes[sNode].lat, lng: nodes[sNode].lng },
    endCoords: { lat: nodes[eNode].lat, lng: nodes[eNode].lng },
    path: result.path,
    pathLabels: result.path.map(id => nodes[id].label.replace('\n', ' ')),
    pathEdges,
    distance: result.distance,
    noPath: result.path.length === 0 || result.distance === Infinity,
    route: scenarioData.route,
    traffic: scenarioData.traffic,
    trafficCls: scenarioData.trafficCls,
    decision: scenarioData.decision,
    reason: scenarioData.reason,
    confidence: scenarioData.confidence,
    eta: scenarioData.eta,
    scenarios: scenarioData.scenarios,
    blockedRoads: scenarioData.blocked || [],
    modifiedWeights: Object.entries(scenarioData.weights || {}).map(([k, v]) => ({
      road: roadNames[k] || k,
      originalWeight: edges.find(e => e.name === k)?.w ?? null,
      newWeight: v,
      status: v === null
        ? 'uncertain'
        : v > (edges.find(e => e.name === k)?.w ?? 0)
          ? 'congested'
          : 'cleared',
    })),
    processingTimeMs: Math.round(processingMs * 100) / 100,
    timestamp: new Date().toISOString(),
  });
}

app.post('/api/simulate', handleSimulate);
app.post('/simulate', handleSimulate);

// ── Find Nearest Node to Coordinates ───────────────────────────
app.post('/api/location/nearest', (req, res) => {
  const { lat, lng } = req.body;

  const coords = validateLatLon(lat, lng);
  if (!coords) {
    return res.status(400).json({
      error: 'Invalid coordinates',
      message: 'Latitude must be -90 to 90, longitude must be -180 to 180',
    });
  }

  const { node: nearest, distance: minDist } = findNearestNode(coords.lat, coords.lng);
  const bearing = calculateBearing(coords.lat, coords.lng, nearest.lat, nearest.lng);

  res.json({
    query: coords,
    nearest: {
      id: nearest.id,
      label: nearest.label.replace('\n', ' '),
      lat: nearest.lat,
      lng: nearest.lng,
      canvasX: nearest.fx,
      canvasY: nearest.fy,
    },
    distance: {
      meters: Math.round(minDist),
      kilometers: Math.round(minDist / 10) / 100,
    },
    bearing: {
      degrees: Math.round(bearing),
      cardinal: bearingToCardinal(bearing),
    },
    allDistances: nodes
      .map(n => ({
        id: n.id,
        label: n.label.replace('\n', ' '),
        lat: n.lat,
        lng: n.lng,
        meters: Math.round(haversine(coords.lat, coords.lng, n.lat, n.lng)),
      }))
      .sort((a, b) => a.meters - b.meters),
    timestamp: new Date().toISOString(),
  });
});

// ── Find Nodes Within Radius ───────────────────────────────────
app.get('/api/location/radius', (req, res) => {
  const { lat, lng, radius = 5 } = req.query;

  const coords = validateLatLon(lat, lng);
  if (!coords) {
    return res.status(400).json({
      error: 'Invalid coordinates',
      message: 'Latitude must be -90 to 90, longitude must be -180 to 180',
    });
  }

  const radiusMeters = parseFloat(radius) * 1000;
  if (isNaN(radiusMeters) || radiusMeters <= 0) {
    return res.status(400).json({ error: 'Radius must be a positive number (in km)' });
  }

  const withinRadius = nodes
    .map(n => ({
      id: n.id,
      label: n.label.replace('\n', ' '),
      lat: n.lat,
      lng: n.lng,
      canvasX: n.fx,
      canvasY: n.fy,
      distanceMeters: Math.round(haversine(coords.lat, coords.lng, n.lat, n.lng)),
    }))
    .filter(n => n.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  res.json({
    query: coords,
    radiusKm: parseFloat(radius),
    radiusMeters,
    count: withinRadius.length,
    nodes: withinRadius,
    timestamp: new Date().toISOString(),
  });
});

// ── Route Between Two Coordinates ──────────────────────────────
app.post('/api/route/by-coords', (req, res) => {
  const { origin, destination, condition = 'normal', emergency = false } = req.body;

  if (!origin || !destination) {
    return res.status(400).json({
      error: 'Both origin and destination coordinates required',
    });
  }

  const origCoords = validateLatLon(origin.lat, origin.lng);
  const destCoords = validateLatLon(destination.lat, destination.lng);

  if (!origCoords) {
    return res.status(400).json({ error: 'Invalid origin coordinates' });
  }
  if (!destCoords) {
    return res.status(400).json({ error: 'Invalid destination coordinates' });
  }

  // Find nearest nodes
  const origResult = findNearestNode(origCoords.lat, origCoords.lng);
  const destResult = findNearestNode(destCoords.lat, destCoords.lng);

  if (origResult.node.id === destResult.node.id) {
    return res.status(400).json({
      error: 'Origin and destination map to the same node',
      node: {
        id: origResult.node.id,
        label: origResult.node.label.replace('\n', ' '),
        lat: origResult.node.lat,
        lng: origResult.node.lng,
      },
      originDistance: Math.round(origResult.distance),
      destinationDistance: Math.round(destResult.distance),
    });
  }

  // Run simulation using the mapped nodes
  const scenarioData = emergency
    ? EMERGENCY
    : (SCENARIOS[condition] || SCENARIOS.normal);
  const blockedSet = new Set(scenarioData.blocked || []);
  const weightMap = buildWeightMap(scenarioData);
  const result = dijkstra(origResult.node.id, destResult.node.id, blockedSet, weightMap);

  const pathEdges = [];
  for (let i = 0; i < result.path.length - 1; i++) {
    const a = result.path[i], b = result.path[i + 1];
    const edge = edges.find(e =>
      (e.from === a && e.to === b) || (e.from === b && e.to === a)
    );
    if (edge) {
      pathEdges.push({
        roadName: roadNames[edge.name] || edge.name,
        from: nodes[a].label.replace('\n', ' '),
        to: nodes[b].label.replace('\n', ' '),
        weight: weightMap[edge.name],
      });
    }
  }

  res.json({
    success: true,
    origin: {
      input: origCoords,
      mappedNode: {
        id: origResult.node.id,
        label: origResult.node.label.replace('\n', ' '),
        lat: origResult.node.lat,
        lng: origResult.node.lng,
      },
      distanceToNode: Math.round(origResult.distance),
    },
    destination: {
      input: destCoords,
      mappedNode: {
        id: destResult.node.id,
        label: destResult.node.label.replace('\n', ' '),
        lat: destResult.node.lat,
        lng: destResult.node.lng,
      },
      distanceToNode: Math.round(destResult.distance),
    },
    scenario: emergency ? 'emergency' : condition,
    path: result.path,
    pathLabels: result.path.map(id => nodes[id].label.replace('\n', ' ')),
    pathEdges,
    distance: result.distance,
    noPath: result.path.length === 0 || result.distance === Infinity,
    route: scenarioData.route,
    decision: scenarioData.decision,
    reason: scenarioData.reason,
    confidence: scenarioData.confidence,
    eta: scenarioData.eta,
    totalDistanceKm: Math.round(
      (origResult.distance + destResult.distance) / 10
    ) / 100,
    timestamp: new Date().toISOString(),
  });
});

// ── Get Full Network GeoJSON ───────────────────────────────────
app.get('/api/geojson', (req, res) => {
  const featureCollection = {
    type: 'FeatureCollection',
    features: [],
  };

  nodes.forEach(n => {
    featureCollection.features.push({
      type: 'Feature',
      properties: {
        id: n.id,
        label: n.label.replace('\n', ' '),
        type: 'junction',
      },
      geometry: {
        type: 'Point',
        coordinates: [n.lng, n.lat],
      },
    });
  });

  edges.forEach(e => {
    featureCollection.features.push({
      type: 'Feature',
      properties: {
        name: e.name,
        roadName: roadNames[e.name] || e.name,
        weight: e.w,
        type: 'road',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [nodes[e.from].lng, nodes[e.from].lat],
          [nodes[e.to].lng, nodes[e.to].lat],
        ],
      },
    });
  });

  res.json(featureCollection);
});

// ── Get simulation result as GeoJSON (route line) ──────────────
app.post('/api/geojson/route', (req, res) => {
  const {
    condition = 'normal',
    emergency = false,
    startNode: startId,
    endNode: endId,
  } = req.body;

  const scenarioData = emergency
    ? EMERGENCY
    : (SCENARIOS[condition] || SCENARIOS.normal);
  const sNode = startId !== undefined ? validateNodeId(startId) : 0;
  const eNode = endId !== undefined ? validateNodeId(endId) : 9;

  if (sNode === null || eNode === null) {
    return res.status(400).json({ error: 'Invalid node ID' });
  }

  const blockedSet = new Set(scenarioData.blocked || []);
  const weightMap = buildWeightMap(scenarioData);
  const result = dijkstra(sNode, eNode, blockedSet, weightMap);

  const routeCoords = result.path.map(id => [nodes[id].lng, nodes[id].lat]);

  const blockedFeatures = edges
    .filter(e => blockedSet.has(e.name))
    .map(e => ({
      type: 'Feature',
      properties: {
        name: e.name,
        roadName: roadNames[e.name] || e.name,
        status: 'blocked',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [nodes[e.from].lng, nodes[e.from].lat],
          [nodes[e.to].lng, nodes[e.to].lat],
        ],
      },
    }));

  res.json({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          type: 'route',
          scenario: emergency ? 'emergency' : condition,
          confidence: scenarioData.confidence,
          distance: result.distance,
          noPath: result.distance === Infinity,
          nodeIds: result.path,
          nodeLabels: result.path.map(id => nodes[id].label.replace('\n', ' ')),
        },
        geometry: {
          type: result.path.length > 1 ? 'LineString' : 'Point',
          coordinates: result.path.length > 1 ? routeCoords : routeCoords[0],
        },
      },
      ...blockedFeatures,
    ],
    timestamp: new Date().toISOString(),
  });
});

// ── SPA Fallback ───────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start Server ───────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║   AECTA — Mysuru Traffic Intelligence Backend   ║');
  console.log('╠══════════════════════════════════════════════════╣');
  console.log(`║  Server:  http://localhost:${PORT}                 ║`);
  console.log('║                                                  ║');
  console.log('║  API Endpoints:                                  ║');
  console.log('║  GET  /api/health             Health check       ║');
  console.log('║  GET  /api/nodes              All junctions      ║');
  console.log('║  GET  /api/edges              All roads          ║');
  console.log('║  GET  /api/scenarios           Available scenarios║');
  console.log('║  POST /api/simulate            Run simulation     ║');
  console.log('║  POST /api/location/nearest    Nearest junction  ║');
  console.log('║  GET  /api/location/radius     Nodes in radius   ║');
  console.log('║  POST /api/route/by-coords     Route by lat/lng  ║');
  console.log('║  GET  /api/geojson             Network GeoJSON   ║');
  console.log('║  POST /api/geojson/route       Route GeoJSON     ║');
  console.log('╚══════════════════════════════════════════════════╝');
});