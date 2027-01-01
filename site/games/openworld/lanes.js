'use strict';
/* Arcadia Wilds: city lane graph. Junctions sit on a 40 m grid; cars keep to the right-hand lane,
   pick a new direction at each junction (no U-turns) and follow a curve through turns. */
(function () {
  const S = 40, MIN = -4, MAX = 3, R = 7, OFF = 2, DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const inside = (i, j) => i >= MIN && i <= MAX && j >= MIN && j <= MAX;
  function choose(i, j, d, rnd) {   // at junction (i, j), arriving with direction d
    const ok = [0, 1, 3].map(t => (d + t) % 4).filter(e => inside(i + DIR[e][0], j + DIR[e][1]));
    return ok.includes(d) && rnd() < 0.55 ? d : ok[(rnd() * ok.length) | 0];
  }
  const L = G.lanes = {};
  /* road route between two points in the city; a straight line if either end is outside the grid */
  L.route = function (cx, cz, from, to) {
    const ok = p => p.x - cx > MIN * S - 20 && p.x - cx < MAX * S + 20 && p.z - cz > MIN * S - 20 && p.z - cz < MAX * S + 20;
    if (!ok(from) || !ok(to)) return L.network(cx, cz, from, to);
    const near = (v, c) => c + S * Math.max(MIN, Math.min(MAX, Math.round((v - c) / S)));
    const x0 = near(from.x, cx), z0 = near(from.z, cz), x1 = near(to.x, cx), z1 = near(to.z, cz);
    const across = Math.abs(from.z - z0) < Math.abs(from.x - x0);   // on an east-west street
    const pts = [from, across ? { x: x1, z: z0 } : { x: x0, z: z1 }, { x: x1, z: z1 }, to];
    return pts.filter((p, i) => !i || i === pts.length - 1 || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 5);
  };
  /* Road graph for routes outside the downtown grid, built from the same polylines the roads are drawn from.
     Roads that cross or meet are joined; the flyover deck joins only at its two feet, so no route jumps between levels. */
  let net = null;
  const project = (p, [a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return { t, p: [a[0] + dx * t, a[1] + dz * t], d: Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) }; };
  function build(cx, cz) {
    const segs = [], B = G.BRIDGE, F = G.FLYOVER;
    for (const r of [...G.ROADS, ...G.HIGHWAYS, [[B.x, B.z0], [B.x, B.z1]]]) for (let i = 1; i < r.length; i++) segs.push([r[i - 1], r[i]]);
    for (let k = MIN; k <= MAX + 1; k++) { const v = k * S; segs.push([[cx + v, cz + MIN * S], [cx + v, cz + (MAX + 1) * S]], [[cx + MIN * S, cz + v], [cx + (MAX + 1) * S, cz + v]]); }
    const cuts = segs.map(() => [0, 1]);
    for (let i = 0; i < segs.length; i++) for (let j = 0; j < segs.length; j++) {
      if (i === j) continue;
      const [a, b] = segs[i], [c, d] = segs[j];
      for (const e of [c, d]) { const q = project(e, segs[i]); if (q.d < 10) cuts[i].push(q.t); }   // a road ending on this one
      const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!den) continue;
      const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts[i].push(t);
    }
    const nodes = [], edges = [];
    const node = p => { let n = nodes.findIndex(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 10); if (n < 0) n = nodes.push({ p, to: new Map() }) - 1; return n; };
    const link = (i, j) => { if (i === j) return; const d = Math.hypot(nodes[i].p[0] - nodes[j].p[0], nodes[i].p[1] - nodes[j].p[1]); nodes[i].to.set(j, d); nodes[j].to.set(i, d); edges.push([i, j]); };
    segs.forEach(([a, b], i) => { let last = -1; for (const t of cuts[i].sort((x, y) => x - y)) { const n = node([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (last >= 0) link(last, n); last = n; } });
    link(node([F.x0, F.z]), node([F.x1, F.z]));
    return { nodes, edges };
  }
  L.network = function (cx, cz, from, to) {
    const { nodes, edges } = net || (net = build(cx, cz));
    const snap = p => { let best = null; for (const [i, j] of edges) { const q = project([p.x, p.z], [nodes[i].p, nodes[j].p]); if (!best || q.d < best.d) best = { i, j, p: q.p, d: q.d }; } return best; };
    const a = snap(from), b = snap(to), len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const dist = nodes.map(() => Infinity), prev = [], done = [];
    for (const n of [a.i, a.j]) dist[n] = len(a.p, nodes[n].p);
    for (;;) {
      let n = -1; for (let k = 0; k < nodes.length; k++) if (!done[k] && dist[k] < Infinity && (n < 0 || dist[k] < dist[n])) n = k;
      if (n < 0) break; done[n] = true;
      for (const [m, d] of nodes[n].to) if (dist[n] + d < dist[m]) { dist[m] = dist[n] + d; prev[m] = n; }
    }
    const end = dist[b.i] + len(nodes[b.i].p, b.p) < dist[b.j] + len(nodes[b.j].p, b.p) ? b.i : b.j, path = [];
    const same = (a.i === b.i && a.j === b.j) || (a.i === b.j && a.j === b.i);
    if (!same) { if (!(dist[end] < Infinity)) return [from, to]; for (let n = end; n !== undefined; n = prev[n]) path.unshift(nodes[n].p); }
    const pts = [from, ...[a.p, ...path, b.p].map(([x, z]) => ({ x, z })), to];
    return pts.filter((p, i) => !i || i === pts.length - 1 || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 5);
  };
  /* the next bend on a route: { d: metres to it, turn: 'left' | 'right' | '' (none), at: point to head for } */
  L.next = function (pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z); d += len;
      if (!c) break;
      const ux = (b.x - a.x) / (len || 1), uz = (b.z - a.z) / (len || 1), m = Math.hypot(c.x - b.x, c.z - b.z) || 1, side = (-uz * (c.x - b.x) + ux * (c.z - b.z)) / m;
      if (d > 6 && Math.abs(side) > 0.5) return { d, turn: side > 0 ? 'right' : 'left', at: b };
    }
    return { d, turn: '', at: pts[pts.length - 1] };
  };
  /* start on the segment under (x, z), heading roughly along `face` */
  L.join = function (cx, cz, x, z, face, rnd = Math.random) {
    const d = (Math.round(face / (Math.PI / 2)) % 4 + 4) % 4, [dx, dz] = DIR[d], clamp = n => Math.max(MIN, Math.min(MAX, n));
    let i = clamp(dx ? Math.floor((x - cx) * dx / S) * dx : Math.round((x - cx) / S));
    let j = clamp(dz ? Math.floor((z - cz) * dz / S) * dz : Math.round((z - cz) / S));
    if (!inside(i + dx, j + dz)) { i -= dx; j -= dz; }
    const s = Math.max(R, Math.min(S - R, (x - cx - i * S) * dx + (z - cz - j * S) * dz));
    return { cx, cz, i, j, d, s, e: choose(i + dx, j + dz, d, rnd) };
  };
  /* advance by `dist` metres and return [x, z, heading, turning soon] */
  L.step = function (n, dist, rnd = Math.random) {
    n.s += dist;
    while (n.s >= S + R) { n.i += DIR[n.d][0]; n.j += DIR[n.d][1]; n.d = n.e; n.s -= S; n.e = choose(n.i + DIR[n.d][0], n.j + DIR[n.d][1], n.d, rnd); }
    const [dx, dz] = DIR[n.d], ax = n.cx + n.i * S, az = n.cz + n.j * S, turning = n.e !== n.d && n.s > S - R - 12;
    if (n.s <= S - R) return [ax + dx * n.s - dz * OFF, az + dz * n.s + dx * OFF, Math.atan2(dx, dz), turning];
    const [ex, ez] = DIR[n.e], bx = ax + dx * S, bz = az + dz * S, u = (n.s - (S - R)) / (2 * R), v = 1 - u;
    const p0 = [bx - dx * R - dz * OFF, bz - dz * R + dx * OFF], p2 = [bx + ex * R - ez * OFF, bz + ez * R + ex * OFF];
    const c = n.e === n.d ? [bx - dz * OFF, bz + dx * OFF] : [bx - dz * OFF - ez * OFF, bz + dx * OFF + ex * OFF];
    const at = k => v * v * p0[k] + 2 * u * v * c[k] + u * u * p2[k], tan = k => v * (c[k] - p0[k]) + u * (p2[k] - c[k]);
    return [at(0), at(1), Math.atan2(tan(0), tan(1)), turning];
  };
})();
