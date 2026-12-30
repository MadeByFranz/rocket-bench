/* Rocket bench: flight engine. Plain script, no dependencies.
   Methods: Barrowman (1967) for centre of pressure; the drag build-up described in
   S. Niskanen's OpenRocket technical documentation; RK4 flight in a vertical plane.
   Motor curves: ThrustCurve.org. Lengths in mm and masses in g at the interface, SI inside. */
(function (root) {
const MOTORS = [
  {maker:"Klima",name:"A6",delays:[4],mass:14.5,prop:3.5,curve:[[0,0],[0.088,0.5],[0.314,10.48],[0.418,6.71],[0.501,0.42],[0.71,0]]},
  {maker:"Klima",name:"B4",delays:[4],mass:16.3,prop:5.4,curve:[[0,0],[0.335,6.09],[0.411,8],[0.465,6.24],[0.516,5.06],[0.564,4.46],[1.025,3.72],[1.364,0]]},
  {maker:"Klima",name:"C6",delays:[3,5,7],mass:20.5,prop:9.6,curve:[[0,0],[0.046,0.95],[0.168,5.26],[0.235,10.02],[0.291,15],[0.418,9.87],[0.505,7.55],[0.582,6.63],[0.786,5.72],[1.357,5.49],[1.423,4.99],[1.618,1.22],[1.701,0]]},
  {maker:"Klima",name:"D9",delays:[3,5,7],mass:27.1,prop:16.1,curve:[[0,0],[0.025,1.08],[0.243,19.08],[0.423,9.94],[0.588,8.44],[1.706,8.57],[2.214,8.1],[2.303,2]]},
  {maker:"Estes",name:"A8",delays:[3,5],mass:16.3,prop:3.3,curve:[[0,0],[0.016,1.08],[0.036,0.29],[0.08,0.35],[0.124,1.44],[0.152,2.97],[0.224,9.05],[0.246,9.55],[0.256,9.32],[0.276,7.96],[0.294,6.11],[0.326,4.24],[0.35,3.81],[0.452,3.72],[0.532,4.15],[0.534,0]]},
  {maker:"Estes",name:"B4",delays:[2,4],mass:18.9,prop:6,curve:[[0,0],[0.058,2.36],[0.102,2.92],[0.122,3.8],[0.216,11.37],[0.238,11.24],[0.293,6.13],[0.322,5.31],[0.544,4.36],[0.96,4.41],[1,4.07],[1.047,2.56],[1.049,0]]},
  {maker:"Estes",name:"B6",delays:[2,4,6],mass:19.1,prop:5.6,curve:[[0,0],[0.064,2.73],[0.135,9.05],[0.146,9.54],[0.172,11.9],[0.181,12.15],[0.191,11.9],[0.211,9.17],[0.264,6.07],[0.394,4.83],[0.556,4.34],[0.78,4.34],[0.793,4.09],[0.833,1.24],[0.857,0]]},
  {maker:"Estes",name:"C6",delays:[3,5,7],mass:24.1,prop:10.8,curve:[[0,0],[0.031,0.95],[0.092,4.83],[0.139,9.94],[0.192,14.09],[0.209,11.45],[0.231,7.38],[0.248,6.15],[0.292,5.49],[0.475,4.45],[0.671,4.26],[0.702,4.54],[0.723,4.16],[0.85,4.45],[1.211,4.35],[1.242,4.07],[1.821,4.45],[1.86,0]]}
];
MOTORS.forEach(m => {
  let sum = 0; m.cum = [0];
  for (let i = 1; i < m.curve.length; i++) {
    sum += (m.curve[i][0] - m.curve[i - 1][0]) * (m.curve[i][1] + m.curve[i - 1][1]) / 2;
    m.cum.push(sum);
  }
  m.impulse = sum; m.burn = m.curve.at(-1)[0]; m.peak = Math.max(...m.curve.map(p => p[1]));
});
const motorOptions = MOTORS.flatMap(m => m.delays.map(d => ({ id: `${m.maker} ${m.name}-${d}`, code: `${m.name}-${d}`, m, delay: d })));
const findMotor = id => motorOptions.find(o => o.id === id) || motorOptions[0];

// density kg/m3
const MATERIALS = {
  card: { name: 'Cardboard', rho: 680 }, balsa: { name: 'Balsa', rho: 170 }, ply: { name: 'Birch ply', rho: 630 },
  pla: { name: 'PLA print', rho: 1240, print: 1 }, petg: { name: 'PETG print', rho: 1270, print: 1 }, asa: { name: 'ASA print', rho: 1070, print: 1 },
  ps: { name: 'Polystyrene', rho: 1050 }
};
const G = 9.80665, PI = Math.PI;
const airRho = z => 1.225 * Math.pow(1 - 2.25577e-5 * z, 4.2559);

// nose radius as a fraction of base radius, x from 0 (tip) to 1 (base)
function noseR(shape, x, L, R) {
  if (shape === 'cone') return x;
  if (shape === 'ellipse') return Math.sqrt(Math.max(0, 1 - (1 - x) ** 2));
  if (shape === 'parabola') return 2 * x - x * x;
  const p = (R * R + L * L) / (2 * R);
  return (Math.sqrt(Math.max(0, p * p - (L * (1 - x)) ** 2)) + R - p) / R;
}

function build(d) {
  const mm = v => v / 1000, R = mm(d.dia) / 2, Ln = mm(d.noseL), Lt = mm(d.tubeL), Ltot = Ln + Lt;
  const Aref = PI * R * R, parts = [], add = (name, m, x) => { parts.push({ name, m, x }); };
  // nose: thin shell plus a 20 mm shoulder
  const rn = MATERIALS[d.noseMat].rho, w = mm(d.noseWall), N = 80;
  let vol = 0, mom = 0, wetN = 0, volFull = 0;
  for (let i = 0; i < N; i++) {
    const r1 = R * noseR(d.nose, i / N, Ln, R), r2 = R * noseR(d.nose, (i + 1) / N, Ln, R);
    const r = (r1 + r2) / 2, h = Ln / N, x = (i + .5) * h, ds = Math.hypot(h, r2 - r1);
    const v = PI * h * (r * r - Math.max(0, r - w * ds / h) ** 2);
    vol += v; mom += v * x; wetN += 2 * PI * r * ds; volFull += PI * r * r * h;
  }
  const rs = R - mm(d.tubeWall), sv = PI * .02 * (rs * rs - Math.max(0, rs - w) ** 2);
  add('Nose cone', (vol + sv) * rn, (mom + sv * (Ln + .01)) / (vol + sv));
  if (d.noseWeight > 0) add('Nose weight', d.noseWeight / 1000, Ln * .75);
  add('Body tube', PI * (R * R - rs * rs) * Lt * MATERIALS[d.tubeMat].rho, Ln + Lt / 2);
  const joins = MATERIALS[d.tubeMat].print ? tubeSections(d) - 1 : 0, rj = rs - .00015;
  if (joins) add('Tube joiners', joins * PI * (rj * rj - (rj - .0008) ** 2) * .04 * MATERIALS[d.tubeMat].rho, Ln + Lt / 2);
  // fins, flush with the aft end
  const cr = mm(d.root), ct = mm(d.tip), s = mm(d.span), sw = mm(d.sweep), t = mm(d.finT), n = d.fins, fm = MATERIALS[d.finMat];
  const xf = Ltot - cr, Af = (cr + ct) / 2 * s;
  add('Fins', n * Af * t * fm.rho, xf + (sw * (cr + 2 * ct) + (cr * cr + cr * ct + ct * ct)) / (3 * (cr + ct)));
  if (fm.print) add('Fin sleeve', PI * ((R + .0012) ** 2 - R * R) * cr * fm.rho, xf + cr / 2);
  add('Motor mount', d.mountMass / 1000, Ltot - .037);
  const cd = mm(d.chute);
  add('Parachute and cord', PI * cd * cd / 4 * .067 + 6 * cd * .0018 + .4 * .0018, Ln + .055);
  add('Wadding and lug', .003, Ln + .1);
  if (d.payload > 0) add('Payload', d.payload / 1000, Ln + .035);
  let dry = parts.reduce((a, p) => a + p.m, 0);
  const dryX = parts.reduce((a, p) => a + p.m * p.x, 0) / dry, calcDry = dry;
  if (d.weighed > 0) dry = d.weighed / 1000;
  // Barrowman
  const cnN = 2, xN = Ln - volFull / Aref, dd = 2 * R;
  const lm = Math.hypot(s, sw + ct / 2 - cr / 2), K = 1 + R / (s + R);
  const cnF = K * (4 * n * (s / dd) ** 2) / (1 + Math.sqrt(1 + (2 * lm / (cr + ct)) ** 2));
  const xF = xf + sw / 3 * (cr + 2 * ct) / (cr + ct) + (cr + ct - cr * ct / (cr + ct)) / 6;
  const cp = (cnN * xN + cnF * xF) / (cnN + cnF);
  // drag
  const wetB = wetN + 2 * PI * R * Lt, fB = Ltot / dd, wetF = 2 * n * Af, mac = 2 / 3 * (cr + ct - cr * ct / (cr + ct));
  const noseP = d.nose === 'cone' ? .8 * Math.sin(Math.atan(R / Ln)) ** 2 : 0;
  const rough = d.rough * 1e-6, sleeve = fm.print ? ((R + .0012) ** 2 - R * R) / (R * R) * .5 : 0;
  function Cd(v) {
    v = Math.max(v, .1);
    const M = v / 340, Re = v * Ltot / 1.48e-5, comp = 1 - .1 * M * M;
    const cf = comp * Math.max(Re < 1e4 ? .0148 : 1 / (1.5 * Math.log(Re) - 5.6) ** 2, .032 * Math.pow(rough / Ltot, .2));
    const friction = cf * ((1 + 1 / (2 * fB)) * wetB + (1 + 2 * t / mac) * wetF) / Aref, base = .12 + .13 * M * M;
    return friction + base + noseP + base / 2 * n * t * s / Aref + sleeve + .024 * (4.9e-4 / Aref);
  }
  return { d, parts, calcDry, dry, dryX, cp, Cd, Aref, Ltot, R, dia: dd };
}

function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  let i = 1; while (i < xs.length && xs[i] < x) i++;
  return i >= xs.length ? ys.at(-1) : ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / ((xs[i] - xs[i - 1]) || 1);
}

function fly(b, opt, env) {
  const { m, delay } = opt, T = m.curve.map(p => p[0]), F = m.curve.map(p => p[1]);
  const thrust = t => t > m.burn ? 0 : interp(T, F, t);
  const burnt = t => t >= m.burn ? 1 : interp(T, m.cum, t) / m.impulse;
  const motorMass = t => (m.mass - m.prop * burnt(t)) / 1000, mass = t => b.dry + motorMass(t);
  const xm = b.Ltot + .003 - .035, cg = t => (b.dry * b.dryX + motorMass(t) * xm) / mass(t);
  const a0 = env.angle * PI / 180, ux = Math.sin(a0), uz = Math.cos(a0);
  const Ac = PI * (b.d.chute / 1000) ** 2 / 4, eject = m.burn + delay;
  // wind blows towards +x and is slower near the ground
  const wind = z => env.wind * Math.min(1, Math.pow(Math.max(z, .5) / 10, .14));
  let phase = 'rod', S = [0, 0, 0, 0], t = 0, rodV = 0, apo = 0, tApo = 0, vMax = 0, aMax = 0, ejV = null, ejZ = null;
  const f = (S, t) => {
    const [, z, vx, vz] = S, M = mass(t), rho = airRho(z);
    if (phase === 'rod') {
      const v = vx * ux + vz * uz; let a = (thrust(t) - .5 * rho * v * Math.abs(v) * b.Cd(Math.abs(v)) * b.Aref) / M - G * uz;
      if (z <= 0 && a < 0) a = 0;
      return [vx, vz, a * ux, a * uz];
    }
    const rx = vx - wind(z), rz = vz, v = Math.hypot(rx, rz) || 1e-6;
    let k = .5 * rho * v * b.Cd(v) * b.Aref; if (phase === 'chute') k += .5 * rho * v * .8 * Ac;
    const th = phase === 'chute' ? 0 : thrust(t);
    return [vx, vz, (th * rx / v - k * rx) / M, (th * rz / v - k * rz) / M - G];
  };
  const path = [[0, 0, 0, 0]]; let i = 0, ok = true;
  while (t < 400) {
    const dt = phase === 'chute' ? .01 : .005, q = (k, h) => S.map((s, j) => s + k[j] * h);
    const k1 = f(S, t), k2 = f(q(k1, dt / 2), t + dt / 2), k3 = f(q(k2, dt / 2), t + dt / 2), k4 = f(q(k3, dt), t + dt);
    S = S.map((s, j) => s + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])); t += dt; i++;
    const v = Math.hypot(S[2], S[3]);
    if (phase !== 'chute') { vMax = Math.max(vMax, v); aMax = Math.max(aMax, Math.hypot(k1[2], k1[3])); }
    if (phase === 'rod') {
      if (Math.hypot(S[0], S[1]) >= env.rod) { rodV = v; phase = 'free'; }
      else if (t > m.burn) { ok = false; break; }
    }
    if (S[1] > apo) { apo = S[1]; tApo = t; }
    if (phase === 'free' && t >= eject) { phase = 'chute'; ejV = v; ejZ = S[1]; }
    if (env.quick && phase === 'chute' && S[3] < 0) break;
    if (i % 10 === 0) path.push([t, S[0], S[1], v]);
    if (phase !== 'rod' && S[1] <= 0) break;
  }
  path.push([t, S[0], Math.max(0, S[1]), Math.hypot(S[2], S[3])]);
  const M0 = mass(0), cg0 = cg(0);
  return { ok, path, apogee: apo, tApo, vMax, aMax, rodV, ejV, ejZ, tEject: eject, noChute: ok && ejV === null, tLand: t, xLand: S[0], vLand: Math.abs(S[3]),
    liftoff: M0, cg: cg0, stability: (b.cp - cg0) / b.dia, tw: m.impulse / m.burn / (M0 * G), bestDelay: Math.max(0, tApo - m.burn) };
}

/* ---------- printable parts, millimetres ---------- */
function revolve(pts, seg = 96) { // closed profile of [r, z], counter-clockwise; r = 0 is a pole
  const T = [], P = (p, j) => { const a = 2 * PI * (j % seg) / seg; return [p[0] * Math.cos(a), p[0] * Math.sin(a), p[1]]; };
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length];
    for (let j = 0; j < seg; j++) {
      if (b[0] > 0) T.push([P(a, j), P(b, j + 1), P(b, j)]);
      if (a[0] > 0) T.push([P(a, j), P(a, j + 1), P(b, j + 1)]);
    } });
  return T;
}
function noseMesh(d) { // point up, shoulder at the bottom, hollow and open underneath
  const R = d.dia / 2, L = d.noseL, w = d.noseWall, sh = 20, rs = R - d.tubeWall - .15, ri = rs - w, N = 60, out = [], inn = [], Li = L - 4 * w;
  for (let i = N; i >= 1; i--) out.push([R * noseR(d.nose, i / N, L, R), sh + L * (1 - i / N)]);
  for (let i = 1; i < N; i++) { const z = Li * (1 - i / N), r = Math.min(ri, noseR(d.nose, 1 - z / L, L, R) * R - w * 1.15); if (r > .05) inn.push([r, sh + z]); }
  return revolve([[ri, 0], [rs, 0], [rs, sh], ...out, [0, sh + L], [0, Math.max(...inn.map(p => p[1])) + .2], ...inn]);
}
function finCanMesh(d) { // stands on its aft end
  const ri = d.dia / 2 + .15, ro = ri + 1.2, T = revolve([[ri, 0], [ro, 0], [ro, d.root], [ri, d.root]]), h = d.finT / 2, r0 = ri + .4;
  for (let k = 0; k < d.fins; k++) {
    const a = 2 * PI * k / d.fins, c = Math.cos(a), s = Math.sin(a), at = (r, x, y) => [r * c - y * s, r * s + y * c, d.root - x];
    const q = [[r0, d.root], [ro + d.span, d.sweep + d.tip], [ro + d.span, d.sweep], [r0, 0]];
    const lo = q.map(p => at(p[0], p[1], h)), hi = q.map(p => at(p[0], p[1], -h));
    T.push([hi[0], hi[1], hi[2]], [hi[0], hi[2], hi[3]], [lo[0], lo[2], lo[1]], [lo[0], lo[3], lo[2]]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.push([hi[i], lo[i], lo[j]], [hi[i], lo[j], hi[j]]); }
  }
  return T;
}
// a printed tube is split so that each section fits a 256 mm tall printer, with some margin
const tubeSections = d => Math.ceil(d.tubeL / 245);
function tubeMesh(d) { const R = d.dia / 2, r = R - d.tubeWall, L = d.tubeL / tubeSections(d); return revolve([[r, 0], [R, 0], [R, L], [r, L]]); }
function couplerMesh(d) { const R = d.dia / 2 - d.tubeWall - .15; return revolve([[R - .8, 0], [R, 0], [R, 40], [R - .8, 40]]); }
function mountMesh(d) { // sleeve for an 18 mm motor, forward thrust ring, two centring rings
  const rt = d.dia / 2 - d.tubeWall - .15, ri = 9.2, ro = 10, L = 75; if (rt < ro + .4) return null;
  return revolve([[ri, 0], [rt, 0], [rt, 2.4], [ro, 2.4], [ro, 60], [rt, 60], [rt, 62.4], [ro, 62.4], [ro, L], [6.5, L], [6.5, L - 2.3], [ri, L - 5]]);
}
const meshVolume = T => T.reduce((s, [a, b, c]) => s + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
function toSTL(T) {
  const buf = new ArrayBuffer(84 + 50 * T.length), v = new DataView(buf); v.setUint32(80, T.length, true); let o = 84;
  for (const [a, b, c] of T) {
    const u = a.map((x, i) => b[i] - x), w = a.map((x, i) => c[i] - x), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    for (const p of [n.map(x => x / l), a, b, c]) for (const x of p) { v.setFloat32(o, x, true); o += 4; }
    o += 2;
  }
  return buf;
}
root.Rocket = { MOTORS, motorOptions, findMotor, MATERIALS, noseR, build, fly, tubeSections, tubeMesh, couplerMesh, noseMesh, finCanMesh, mountMesh, meshVolume, toSTL };
})(typeof window === 'undefined' ? module.exports : window);
