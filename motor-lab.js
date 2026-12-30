/* Motor lab: how solid motors work. Measured curves of factory-made motors, plus relative teaching pictures. */
{
const K = window.Rocket, $ = id => document.getElementById(id), n = (v, d = 0) => v.toFixed(d), PI = Math.PI;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const at = (m, t) => { const c = m.curve; if (t <= 0 || t >= m.burn) return 0; let i = 1; while (c[i][0] < t) i++; const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / ((b[0] - a[0]) || 1); };
const sumTo = (m, t) => { const N = 200; let s = 0; for (let i = 0; i < N; i++) s += at(m, t * (i + .5) / N) * t / N; return s; };
const groups = () => ['Klima', 'Estes'].map(k => `<optgroup label="${k}">${K.motorOptions.filter(o => o.m.maker === k).map(o => `<option value="${o.id}">${o.id}</option>`).join('')}</optgroup>`).join('');
const size = s => { const W = s.clientWidth, H = s.clientHeight; s.setAttribute('viewBox', `0 0 ${W} ${H}`); return [W, H]; };

/* ---------- cutaway ---------- */
let u = 0, run = 0;
const motor = () => K.findMotor($('lab-motor').value);
// slider 0..1 to real seconds: the short burn is stretched so it can be followed
const clock = (o, u) => u < .55 ? u / .55 * o.m.burn : u < .88 ? o.m.burn + (u - .55) / .33 * o.delay : o.m.burn + o.delay + (u - .88) / .12 * .5;
function cutaway() {
  const s = $('cut'), [W, H] = size(s); if (!W) return;
  const o = motor(), t = clock(o, u), m = o.m, F = at(m, t), done = t >= m.burn, got = done ? m.impulse : sumTo(m, t), f = got / m.impulse, dl = done ? Math.min(1, (t - m.burn) / o.delay) : 0, pop = u > .88 ? (u - .88) / .12 : 0;
  const plume = Math.min(130, W * .24), x0 = Math.min(40, W * .08), L = W - x0 - plume, X = v => x0 + L * v / 100, y = H / 2 - 6, r = Math.min(H * .27, 62), w = Math.max(5, r * .13), ri = r - w;
  const face = 88 - 58 * f, tp = m.curve.find(p => p[1] === m.peak)[0], dip = 15 * Math.max(0, 1 - t / (tp * 1.6)), dx = 30 - 17 * dl, flick = calm ? 1 : .88 + .12 * Math.sin(performance.now() / 45);
  const ex = X(100), len = F / m.peak * plume * .95 * flick, lab = (x, tx, up, a = 'middle') => `<path d="M${X(x)} ${y + (up ? -r : r)}v${up ? -9 : 9}" stroke="var(--skyink)" stroke-width="1.5"/><text x="${X(x)}" y="${y + (up ? -r - 14 : r + 24)}" text-anchor="${a}" style="font-weight:600">${tx}</text>`;
  s.innerHTML = `<defs><linearGradient id="fl"><stop stop-color="#fff6c8"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></linearGradient></defs>
    ${F > .05 ? `<path d="M${ex - 4} ${y - ri * .36}Q${ex + len * .4} ${y - ri * .75} ${ex + len} ${y}Q${ex + len * .4} ${y + ri * .75} ${ex - 4} ${y + ri * .36}Z" fill="url(#fl)"/>` : ''}
    ${done && dl < 1 ? [0, 1, 2, 3].map(i => `<circle cx="${ex + 12 + i * plume * .2}" cy="${y - i * 3}" r="${5 + i * 4}" fill="#fff" fill-opacity="${.75 - i * .16}"/>`).join('') : ''}
    ${pop ? `<path d="${[...Array(18)].map((_, i) => { const a = i / 18 * 2 * PI, q = (i % 2 ? .55 : 1) * r * (.5 + .7 * Math.sin(Math.min(1, pop * 1.4) * PI / 1.6)); return `${i ? 'L' : 'M'}${X(3) + Math.cos(a) * q * .9} ${y + Math.sin(a) * q}`; }).join('')}Z" fill="#ffb02e" fill-opacity="${1 - pop * .5}"/>` : ''}
    <rect x="${X(0)}" y="${y - r}" width="${L}" height="${2 * r}" rx="3" fill="#c79a63"/><rect x="${X(0)}" y="${y - ri}" width="${L}" height="${2 * ri}" fill="${F > .05 ? '#ffe08a' : '#37414a'}"/>
    ${pop ? '' : `<rect x="${X(0)}" y="${y - ri}" width="${L * .035}" height="${2 * ri}" fill="#e9dcc6"/><rect x="${X(3.5)}" y="${y - ri}" width="${L * .095}" height="${2 * ri}" fill="#d92b12"/>`}
    ${dl < 1 ? `<rect x="${X(13)}" y="${y - ri}" width="${L * (dx - 13) / 100}" height="${2 * ri}" fill="#8d99a3"/>` : ''}
    ${f < 1 ? `<path d="M${X(30)} ${y - ri}H${X(face)}Q${X(face)} ${y - ri * .3} ${X(face - dip)} ${y}Q${X(face)} ${y + ri * .3} ${X(face)} ${y + ri}H${X(30)}Z" fill="#2a2f35" ${F > .05 ? 'stroke="#ff5a1f" stroke-width="4"' : ''}/>` : ''}
    <path d="M${X(88)} ${y - ri}H${X(100)}V${y - ri * .42}L${X(94)} ${y - ri * .17}Z M${X(88)} ${y + ri}H${X(100)}V${y + ri * .42}L${X(94)} ${y + ri * .17}Z" fill="#ece8df" stroke="#0d1b26" stroke-opacity=".35"/>
    ${lab(8, W < 560 ? 'Chute charge' : 'Parachute charge', false, W < 560 ? 'start' : 'middle').replace(`x="${X(8)}" y`, `x="${W < 560 ? X(0) : X(8)}" y`)}${lab(21.5, 'Delay', true)}${lab(56, 'Fuel', true)}${lab(94, 'Nozzle', false)}`;
  $('phase').textContent = u === 0 ? `Ready. This one has ${n(m.prop, 1)} g of fuel and a ${o.delay} s delay.` : !done ? `Thrust: ${n(F, 1)} N after ${n(t, 2)} s. ${t <= tp ? 'The small hollow gives extra surface, so it kicks hard at the start.' : t > tp * 2 && F > m.peak * .25 ? 'The fuel now burns from its flat end, so the push is steady.' : 'The hollow is burning away, so there is less surface and less push.'}` : dl < 1 ? `Delay: ${n(t - m.burn, 1)} of ${o.delay} s. It makes smoke but almost no push, while the rocket coasts up.` : 'The parachute charge fires forward and pushes the nose off.';
  curve(o, Math.min(t, m.burn)); const lim = [0, 2.5, 5, 10, 20];
  $('cls').innerHTML = ['A', 'B', 'C', 'D'].map((c, i) => `<div><i style="width:${Math.max(0, Math.min(1, (got - lim[i]) / (lim[i + 1] - lim[i]))) * 100}%"></i><b>${c}</b></div>`).join('');
}
function axes(W, H, tm, fm, unit = 1) { const m = { l: 36, r: 10, t: 22, b: 26 }, X = t => m.l + (W - m.l - m.r) * t / tm, Y = f => H - m.b - (H - m.t - m.b) * f / fm, st = s => { const p = 10 ** Math.floor(Math.log10(s / 4)); return [1, 2, 5, 10].map(q => q * p).find(q => s / q <= 5); };
  let g = ''; for (let f = 0; f <= fm; f += st(fm)) g += `<path d="M${m.l} ${Y(f)}H${W - m.r}" stroke="currentColor" stroke-opacity=".22"/><text x="${m.l - 6}" y="${Y(f) + 5}" text-anchor="end">${+n(f, 1)}</text>`;
  for (let t = st(tm); t <= tm; t += st(tm)) g += `<text x="${Math.min(X(t), W - 16)}" y="${H - 5}" text-anchor="middle">${+n(t, 1)} s</text>`; return { X, Y, g: g + `<text x="0" y="13">Thrust, N</text>` }; }
const pathOf = (m, X, Y) => m.curve.map((p, i) => `${i ? 'L' : 'M'}${n(X(p[0]), 1)} ${n(Y(p[1]), 1)}`).join('');
function curve(o, t) { const s = $('burncurve'), [W, H] = size(s); if (!W) return; const { X, Y, g } = axes(W, H, o.m.burn, o.m.peak * 1.05), pts = o.m.curve.filter(p => p[0] < t);
  s.innerHTML = g + (t > 0 ? `<path d="M${X(0)} ${Y(0)}${pts.map(p => `L${X(p[0])} ${Y(p[1])}`).join('')}L${X(t)} ${Y(at(o.m, t))}V${Y(0)}Z" fill="var(--red)"/>` : '') + `<path d="${pathOf(o.m, X, Y)}" fill="none" stroke="var(--skyink)" stroke-width="2.5" stroke-linejoin="round"/>`; }
function setU(v) { u = v; $('scrub').value = v * 1000; cutaway(); }
function halt() { cancelAnimationFrame(run); run = 0; $('lab-play').textContent = u >= 1 ? 'Ignite again' : 'Ignite'; }
$('lab-play').onclick = () => { if (run) return halt(); const u0 = u >= 1 ? 0 : u, t0 = performance.now(); $('lab-play').textContent = 'Pause'; const go = now => { const v = u0 + (now - t0) / 9000; if (v >= 1) { setU(1); halt(); return; } setU(v); run = requestAnimationFrame(go); }; run = requestAnimationFrame(go); };
$('scrub').oninput = e => { halt(); setU(e.target.value / 1000); }; $('lab-motor').onchange = () => { halt(); setU(0); };

/* ---------- fuel shapes: unit circle, relative only ---------- */
const ring = (r, N = 200) => [...Array(N)].map((_, i) => [r * Math.cos(2 * PI * i / N), r * Math.sin(2 * PI * i / N)]);
const poly = (v, N = 24) => v.flatMap((a, i) => { const b = v[(i + 1) % v.length]; return [...Array(N)].map((_, k) => [a[0] + (b[0] - a[0]) * k / N, a[1] + (b[1] - a[1]) * k / N]); });
const star = [...Array(10)].map((_, i) => { const q = i % 2 ? .22 : .62, a = i * PI / 5 - PI / 2; return [q * Math.cos(a), q * Math.sin(a)]; });
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const SHAPES = {
  end: { name: 'Flat end', text: 'It burns like a cigarette, from one end. The surface never changes size, so the thrust is low, flat and long.' },
  hole: { name: 'Round hole', dist: (x, y) => Math.hypot(x, y) - .25, text: 'The hole gets wider as it burns, so the surface keeps growing. Thrust climbs until the fuel suddenly runs out.' },
  star: { name: 'Star', edge: poly(star), dist(x, y) { if (inside(star, x, y)) return -1; let d = 9; for (const p of this.edge) d = Math.min(d, Math.hypot(x - p[0], y - p[1])); return d; }, text: 'The points give lots of surface at the start. They burn away while the rest grows, so the thrust stays steadier than with a round hole, then fades.' },
  rod: { name: 'Rod and tube', dist: (x, y) => { const r = Math.hypot(x, y); return r < .42 ? .42 - r : r < .58 ? -1 : r - .58; }, text: 'The rod shrinks while the tube around it grows. The two changes cancel out, so the thrust is almost flat.' },
  moon: { name: 'Offset hole', dist: (x, y) => Math.hypot(x - .55, y) - .25, text: 'The hole reaches the wall on one side early. The surface grows, then shrinks slowly, so the thrust fades out in a long tail.' }
};
const N = 320, RES = 60, smooth = h => h.map((_, i) => { const w = Math.min(3, i, h.length - 1 - i), a = h.slice(i - w, i + w + 1); return a.reduce((p, q) => p + q, 0) / a.length; });
function solve(k) { const s = SHAPES[k]; if (s.c) return s; if (k === 'end') { s.c = Array(RES).fill(1); return s; }
  const D = new Float32Array(N * N).fill(-2), h = Array(RES).fill(0); let max = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1; if (x * x + y * y > .98) continue; const d = s.dist(x, y); D[j * N + i] = d < 0 ? -1 : d; max = Math.max(max, d); }
  for (const d of D) if (d >= 0) h[Math.min(RES - 1, Math.floor(d / max * RES))]++;
  const sm = smooth(smooth(h)), top = Math.max(...sm); s.D = D; s.max = max; s.c = sm.map(v => v / top); return s; }
let shape = 'hole';
function relCurve(svg, c, q) { const [W, H] = size(svg); if (!W) return; const X = v => 8 + (W - 16) * v, Y = v => H - 26 - (H - 56) * v, P = [[0, 0], ...c.map((v, i) => [(i + .5) / c.length, v]), [1, 0]], line = p => p.map((p, i) => `${i ? 'L' : 'M'}${n(X(p[0]), 1)} ${n(Y(p[1]), 1)}`).join('');
  const v = q === undefined ? 0 : c[Math.min(c.length - 1, Math.floor(q * c.length))];
  svg.innerHTML = `<path d="${line(P)}Z" fill="var(--bar)" fill-opacity=".35"/>${q > 0 ? `<path d="${line([...P.filter(p => p[0] < q), [q, v], [q, 0]])}Z" fill="var(--red)"/>` : ''}<path d="${line(P)}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 ${Y(0)}H${W - 8}" stroke="var(--line)"/><text x="8" y="14">More thrust</text><text x="8" y="${H - 6}">Start</text><text x="${W - 8}" y="${H - 6}" text-anchor="end">Burned out</text>`; }
function grain() {
  const s = solve(shape), q = $('eat').value / 1000, c = $('grain'), g = c.getContext('2d'), w = c.width; g.clearRect(0, 0, w, w);
  if (shape === 'end') { const y0 = 24, h = w - 60, y = y0 + h * (1 - q); g.fillStyle = '#c79a63'; g.fillRect(74, y0 - 8, 152, h + 16); g.fillStyle = q < 1 ? '#ffe08a' : '#37414a'; g.fillRect(84, y0, 132, h + 8); g.fillStyle = '#2a2f35'; g.fillRect(84, y0, 132, y - y0); if (q < 1) { g.fillStyle = '#ff5a1f'; g.fillRect(84, y - 5, 132, 6); } }
  else { const im = new ImageData(N, N), d = q * s.max; for (let i = 0; i < N * N; i++) { const v = s.D[i]; if (v < -1.5) continue; const col = v < 0 || v < d ? (q < 1 ? [255, 224, 138] : [55, 65, 74]) : v < d + .035 ? [255, 90, 31] : [42, 47, 53]; im.data.set([...col, 255], i * 4); }
    const o = document.createElement('canvas'); o.width = o.height = N; o.getContext('2d').putImageData(im, 0, 0); g.drawImage(o, 12, 12, w - 24, w - 24); g.lineWidth = 12; g.strokeStyle = '#c79a63'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 9, 0, 7); g.stroke(); }
  relCurve($('shapecurve'), s.c, q); $('shapetext').textContent = s.text + (shape === 'end' ? ' Seen from the side.' : '');
}
$('shapes').innerHTML = Object.entries(SHAPES).map(([k, s]) => `<button data-s="${k}">${s.name}</button>`).join('');
const pick = k => { shape = k; for (const b of $('shapes').children) b.setAttribute('aria-pressed', b.dataset.s === k); grain(); };
$('shapes').onclick = e => { if (e.target.dataset.s) pick(e.target.dataset.s); }; $('eat').oninput = grain;

/* ---------- quiz ---------- */
const real = { real: 1, q: 'This is a real one: the measured curve of a Klima C6. What makes it spike and then settle?', opts: ['Hollow first, then a flat end', 'Rod and tube', 'It runs out of air'], a: 0, why: 'A small hollow by the nozzle gives extra surface at the start. Once it burns out, the flat end burns steadily. Rockets never run out of air, because the fuel carries its own oxygen.' };
let order = ['hole', 'end', 'moon', 'real', 'rod', 'star'], qi = 0, good = 0, tries = 0, answered = false;
function ask() { const k = order[qi]; answered = false; $('verdict2').textContent = ''; const o = k === 'real' ? real.opts : Object.values(SHAPES).map(s => s.name);
  $('q').textContent = k === 'real' ? real.q : 'Which fuel shape made this curve?'; $('answers').innerHTML = o.map((t, i) => `<button data-a="${i}">${t}</button>`).join(''); drawQuiz(); }
function drawQuiz() { const k = order[qi]; if (k !== 'real') return relCurve($('quiz'), solve(k).c); const s = $('quiz'), [W, H] = size(s), m = K.findMotor('Klima C6-5').m; if (!W) return; const { X, Y, g } = axes(W, H, m.burn, m.peak * 1.05); s.innerHTML = g + `<path d="${pathOf(m, X, Y)}Z" fill="var(--bar)" fill-opacity=".35"/><path d="${pathOf(m, X, Y)}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`; }
$('answers').onclick = e => { const i = e.target.dataset.a; if (i === undefined || answered) return; answered = true; const k = order[qi], a = k === 'real' ? real.a : Object.keys(SHAPES).indexOf(k), ok = +i === a; tries++; if (ok) good++;
  $('answers').children[a].className = 'right'; if (!ok) e.target.className = 'wrong'; $('verdict2').textContent = (ok ? 'Right. ' : 'Not quite. ') + (k === 'real' ? real.why : SHAPES[k].text); $('score').textContent = `${good} of ${tries} right`; };
$('nextq').onclick = () => { qi = (qi + 1) % order.length; ask(); };

/* ---------- nozzle ---------- */
const gap = x => x < .5 ? .2 + .8 * (.5 + .5 * Math.cos(PI * x / .5)) : .2 + .5 * (x - .5) / .5, speed = x => x < .5 ? .1 + .9 * (x / .5) ** 3 : 1 + 1.6 * Math.sqrt((x - .5) / .5);
let dots = [...Array(70)].map((_, i) => [(i * 0.754878) % 1, ((i * 0.618034) % 1) * 2 - 1]), nz = 0, seen = false, last = 0;
function nozzle() { const s = $('nozzle'), [W, H] = size(s); if (!W) return; const y = H / 2 - 8, r = H / 2 - 40, X = x => 6 + (W - 12) * x, wall = q => { let p = ''; for (let i = 0; i <= 60; i++) p += `L${X(i / 60)} ${y + q * gap(i / 60) * r}`; return `<path d="M${X(0)} ${y + q * (r + 14)}${p}L${X(1)} ${y + q * (r + 14)}Z" fill="#8d99a3"/>`; };
  s.innerHTML = `<rect x="${X(0)}" y="${y - r}" width="${W - 12}" height="${2 * r}" fill="var(--soft)"/>` + wall(-1) + wall(1) + dots.map(([x, v]) => { const q = speed(x), l = 2 + q * 9; return `<path d="M${X(x)} ${y + v * gap(x) * r * .88}h${-l}" stroke="${q < .95 ? 'var(--bar)' : 'var(--red)'}" stroke-width="4" stroke-linecap="round"/>`; }).join('') + `<path d="M${X(.5)} ${y - r * .2}V${y + r * .2}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/><text x="${X(0)}" y="${H - 6}">Slow</text><text x="${X(.5)}" y="${H - 6}" text-anchor="middle">Speed of sound</text><text x="${X(1)}" y="${H - 6}" text-anchor="end">Supersonic</text>`; }
function flow(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; for (const d of dots) { d[0] += speed(d[0]) * dt * .32; if (d[0] > 1) d[0] -= 1; } nozzle(); nz = seen ? requestAnimationFrame(flow) : 0; }
const eye = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen && !nz && !calm) { last = performance.now(); nz = requestAnimationFrame(flow); } }); eye.observe($('nozzle'));

/* ---------- compare ---------- */
function duelSetup() { $('dueltable').innerHTML = `<span></span><div class="keya"><select id="duel-a" aria-label="First motor">${groups()}</select></div><div class="keyb"><select id="duel-b" aria-label="Second motor">${groups()}</select></div>` + ['Height', 'Top speed', 'Peak push', 'Burn time', 'Total impulse'].map((l, i) => `<span>${l}</span><b id="da${i}"></b><b id="db${i}"></b>`).join('') + '<span></span><button data-use="a">Use this</button><button data-use="b">Use this</button>'; $('duel-a').value = 'Klima A6-4'; $('duel-b').value = 'Klima C6-5'; $('duel-a').onchange = $('duel-b').onchange = duel; }
function duel() { const d = window.Bench.design(), b = K.build(d), A = K.findMotor($('duel-a').value), B = K.findMotor($('duel-b').value);
  [[A, 'da'], [B, 'db']].forEach(([o, p]) => { const f = K.fly(b, o, { ...d, quick: 1 }); (f.ok ? [n(f.apogee) + ' m', n(f.vMax * 3.6) + ' km/h', n(f.aMax / 9.81) + ' g', n(o.m.burn, 1) + ' s', n(o.m.impulse, 1) + ' Ns'] : ['Too weak', '–', '–', n(o.m.burn, 1) + ' s', n(o.m.impulse, 1) + ' Ns']).forEach((t, i) => $(p + i).textContent = t); });
  const s = $('duel'), [W, H] = size(s); if (!W) return; const { X, Y, g } = axes(W, H, Math.max(A.m.burn, B.m.burn), Math.max(A.m.peak, B.m.peak) * 1.05); s.innerHTML = g + `<path d="${pathOf(B.m, X, Y)}Z" fill="var(--bar)" fill-opacity=".45" stroke="var(--bar)" stroke-width="3"/><path d="${pathOf(A.m, X, Y)}Z" fill="var(--red)" fill-opacity=".35" stroke="var(--red)" stroke-width="3"/>`; }
$('dueltable').addEventListener('click', e => { const w = e.target.dataset.use; if (w) { window.Bench.use($('duel-' + w).value); location.hash = 'rocket'; } });

/* ---------- which page ---------- */
$('lab-motor').innerHTML = groups(); duelSetup(); let ready = false;
function route() { const lab = location.hash === '#motor-lab'; $('v-lab').hidden = !lab; $('v-rocket').hidden = lab; $('tools').hidden = lab; $('go-lab').toggleAttribute('aria-current', false); for (const [id, on] of [['go-lab', lab], ['go-rocket', !lab]]) on ? $(id).setAttribute('aria-current', 'page') : $(id).removeAttribute('aria-current');
  if (lab) { if (!ready) { ready = true; pick('hole'); ask(); } draw(); } else halt(); scrollTo(0, 0); }
function draw() { if ($('v-lab').hidden) return; cutaway(); grain(); drawQuiz(); nozzle(); duel(); }
const wide = new ResizeObserver(draw); wide.observe($('v-lab')); addEventListener('hashchange', route); route();
}
