// Along the line, one of the three ways from the Timeline to the Universe or the Viewfinder (between.js). Everything goes along the
// line, the one thing every page has. The Timeline's photos slide off the way the line runs and out over the edge of the window. The line
// stays, runs on and bends into the line of the other page: the one the Universe strings its trips on, or the brackets of the Viewfinder.
// That page's photos come in along it.
//
// These use the same canvas, wall and opening layout as the other transitions. Only the selected
// page's words and pictures come along. There's no second page running behind the Timeline.
//
// Everything is put where it is far along the way: 0 is the Timeline, 1 the other page
const LONG = 1.15, SETS = .08 // seconds on the way, and how far along the line sets out
const seen = e => e?.getClientRects().length ? e.getBoundingClientRect() : null

// ---------- the Timeline's side ----------

// Its line, as so many points on the screen. On a computer it runs down the menu, on a phone across the top. m: how much there is of each
// point, where the menu lets it fade. dir: the way it runs. bare(): without its own line, which this draws from then on
function line(d, n, W) {
  const way = d.querySelector(".way"), X = new Float32Array(n + 1), Y = new Float32Array(n + 1), m = new Float32Array(n + 1).fill(1)
  if (seen(way) && !d.documentElement.classList.contains("menu-open")) {
    const p = way.querySelector("path"), o = way.firstElementChild.getBoundingClientRect(), box = way.getBoundingClientRect(), long = p.getTotalLength(), over = parseFloat(way.style.getPropertyValue("--over")), fade = Math.min(64, isNaN(over) ? 64 : over)
    let a = 0, b = long
    while (a < long && p.getPointAtLength(a).y + o.top < box.top) a += 2
    while (b > a && p.getPointAtLength(b).y + o.top > box.bottom) b -= 2
    for (let j = 0; j <= n; j++) { const q = p.getPointAtLength(mix(a, b, j / n)); X[j] = q.x + o.left; Y[j] = q.y + o.top; m[j] = clamp((Y[j] - box.top) / 8) * (fade ? clamp((box.bottom - Y[j]) / fade) : 1) }
    return { X, Y, m, dir: [0, 1], box: [box.top, box.bottom, fade], bare: on => p.style.visibility = on ? "hidden" : "" }
  }
  const strip = d.querySelector(".strip"), dot = strip?.querySelector(".dot"), first = strip?.querySelector("a")
  if (!dot || !first) return null
  // The browser draws it on whole dots of the screen
  const dots = d.defaultView.devicePixelRatio || 1, y = Math.round((first.getBoundingClientRect().top + 7) * dots) / dots + 1.5, from = Math.max(0, dot.getBoundingClientRect().left)
  // Menu lies over its end there, and lets it fade
  const menu = d.querySelector(".bar .menu"), over = seen(menu), fade = over && over.bottom > y && parseFloat(d.defaultView.getComputedStyle(menu).paddingLeft) * .8, end = fade ? [over.left, over.left + fade] : null
  for (let j = 0; j <= n; j++) { X[j] = mix(from, W, j / n); Y[j] = y; if (end) m[j] = clamp((end[1] - X[j]) / fade) }
  // on: how much there is of what Menu has behind it
  return { X, Y, m, dir: [1, 0], end, bare: on => strip.classList.toggle("bare-line", on), veil: on => { if (end) menu.style.background = on < 1 ? `linear-gradient(90deg,transparent,color-mix(in srgb,var(--bg) ${(on * 100).toFixed(1)}%,transparent) ${fade / .8}px)` : "" } }
}

// Everything on the page that's in the window, photo by photo and heading by heading. They leave one after the other, those nearest the
// edge they go out over first
function pieces(visible, H, dir) {
  const all = visible.map(({ e, b }) => ({ e, late: clamp(b.top / H), end: dir[1] ? b.bottom : b.right }))
  const long = Math.max(0, ...all.map(p => p.end)) + 40 // as far as the last of them has to go
  const move = far => { for (const { e, late } of all) { const k = clamp((far - .14 * late) / .4) ** 3 * long; e.style.translate = k ? `${-dir[0] * k}px ${-dir[1] * k}px` : "" } }
  move.prepare = () => { for (const { e } of all) e.style.willChange = "translate" }
  move.end = () => { for (const { e } of all) e.style.willChange = e.style.translate = "" }
  return move
}

// The line, over everything: points on the screen, one after the other. box, end: where the menu let it fade, which goes as it comes out (whole)
function stroke() {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = svg.appendChild(document.createElementNS(ns, "path"))
  svg.setAttribute("class", "between-line")
  // Drawn once before it's wanted, as good as out of sight, so the first of it doesn't hold up a frame
  svg.style.opacity = .002; svg.style.mask = "linear-gradient(#000,transparent)"; path.setAttribute("d", "M0 0L40 40")
  document.body.append(svg)
  return {
    svg, path,
    draw(d, { box, end }, whole, W, H) {
      path.setAttribute("d", `M${d.join("L")}`)
      svg.style.mask = whole >= 1 ? "" : box ? `linear-gradient(transparent ${box[0] - whole * H}px,#000 ${box[0] + 8 - whole * H}px ${box[1] - box[2] + whole * H}px,transparent ${box[1] + whole * H}px)` : end ? `linear-gradient(90deg,#000 ${end[0] + whole * W}px,transparent ${end[1] + whole * W}px)` : ""
    },
  }
}

// ---------- into the Universe ----------

// The line becomes the one its trips are strung on, and each photo comes in along it to where its trip is, and then out to its own place.
// From another view of it, which has no line, the photos gather on a line down its middle, and the Timeline's comes in over the edge
function universe(S, goal, lined, above, src) {
  const P = SITE.photos, N = P.length, { pos } = S, n = lined ? lined.length / 6 : 160, at = (j, a) => j < n ? lined[j * 6 + a] : lined[j * 6 - 3 + a]
  const un = (x, y, D, out, o) => { const k = S.H / 2 * S.LENS / D, mx = (x - S.W / 2) / k, my = (S.H / 2 - y) / k; for (let a = 0; a < 3; a++) out[o + a] = S.eye[a] + S.r[a] * mx + S.u[a] * my - S.f[a] * D }
  const D = S.project(...goal.mid)[2], px = D / (S.H / 2 * S.LENS) // how far away the line is, and how much of space a pixel is there
  const { X, Y, m, dir } = src, over = stroke(), last = n * 3, ahead = (dir[1] ? S.H - Y[n] : S.W - X[n]) + 90, back = dir[1] ? Y[n] + 40 : S.W + 40
  // Where they are once they're there
  const rest = new Float32Array(last + 3), were = pos.slice(0, N * 3), on = new Float32Array(N), off = new Float32Array(N * 3)
  if (lined) for (let j = 0; j <= n; j++) for (let a = 0; a < 3; a++) rest[j * 3 + a] = at(j, a)
  else for (let j = 0; j <= n; j++) un(S.W / 2, mix(above + S.H * .12, S.H * .9, j / n), D, rest, j * 3)
  const spot = (l, v, a) => { const j = Math.min(n - 1, Math.floor(v * n)), k = v * n - j; return mix(l[j * 3 + a], l[j * 3 + 3 + a], k) }
  for (let i = 0; i < N; i++) {
    on[i] = lined ? P[i].t / Math.max(1, SITE.trips.length - 1) : clamp((S.project(were[i * 3], were[i * 3 + 1], were[i * 3 + 2])[1] - above - S.H * .12) / (S.H * .78 - above))
    for (let a = 0; a < 3; a++) off[i * 3 + a] = were[i * 3 + a] - spot(rest, on[i], a)
  }
  const now = new Float32Array(last + 3), rail = new Float32Array(last + 3), pairs = new Float32Array(n * 6), way = [0, 1, 2].map(a => dir[0] * S.r[a] - dir[1] * S.u[a])
  const scene = far => {
    const bent = smooth((far - SETS) / .84)
    for (let j = 0; j <= n; j++) un(X[j], Y[j], D, rail, j * 3)
    for (let k = 0; k < last + 3; k++) now[k] = mix(rail[k], rest[k], bent)
    for (let i = 0; i < N; i++) {
      const p = clamp((far - .08 - .2 * on[i] - .06 * hash(i, 21)) / .62), v = mix(2 + .7 * hash(i, 22), on[i], smooth(p)), out = mix(.1, 1, smooth((p - .3) / .7))
      for (let a = 0; a < 3; a++) pos[i * 3 + a] = (v > 1 ? now[last + a] + way[a] * (v - 1) * ahead * px : spot(now, v, a)) + off[i * 3 + a] * out
    }
    // The line itself. Where the menu let it fade it comes out, bit by bit
    const lines = [], whole = smooth((far - SETS) / .25), slid = lined ? 0 : smooth(far / .7) * back * px, l = lined ? now : rail
    for (let j = 0; j < n; j++) for (let a = 0; a < 3; a++) { pairs[j * 6 + a] = l[j * 3 + a] - way[a] * slid; pairs[j * 6 + 3 + a] = l[j * 3 + 3 + a] - way[a] * slid }
    // Its own line comes up under the one that runs over the photos, slowly, so nobody sees one take over from the other
    const under = lined ? smooth((far - SETS - .3) / .14) : 1
    const much = j => Math.round(mix((m[j] + m[j + 1]) / 2, 1, whole) * 8) / 8
    if (far > SETS + .3 && (lined || far < 1) || !lined && far > SETS && far < 1) for (let j = 0, from = 0; j < n; j++) if (j === n - 1 || much(j + 1) !== much(from)) { lines.push([pairs.subarray(from * 6, j * 6 + 6), much(from) * under]); from = j + 1 }
    // While the Timeline's photos are there, it runs over them as well
    const up = far > SETS && lined ? 1 - smooth((far - .5) / .14) : 0, d = []
    if (up) for (let j = 0; j <= n; j++) { const [x, y] = S.project(l[j * 3], l[j * 3 + 1], l[j * 3 + 2]); d.push(`${x.toFixed(2)} ${y.toFixed(2)}`) }
    if (up) over.draw(d, src, whole, S.W, S.H)
    over.svg.style.visibility = up ? "" : "hidden"; over.svg.style.opacity = up
    return { lines, names: smooth((far - .8) / .2), busy: far < 1 }
  }
  scene.end = () => over.svg.remove()
  return scene
}

// ---------- into the Viewfinder ----------

// The line runs once around the photo in the middle and opens at the sides, which leaves the four brackets. The wall comes in the way the
// line runs, the places nearest to where it was first
function viewfinder(ring, src) {
  const n = 240, { X, Y, dir } = src, W = innerWidth, H = innerHeight, r = ring.getBoundingClientRect(), arm = ring.firstElementChild.getBoundingClientRect().width - 1.5
  // It closes around the photo from the side the line was on: on a computer from the left, and the two ends meet in the middle of the
  // right side. On a phone from above, and they meet below. Worked out for the first, and turned for the other
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, [w, h] = dir[1] ? [r.width - 3, r.height - 3] : [r.height - 3, r.width - 3], put = dir[1] ? (x, y) => [cx - x, cy + y] : (x, y) => [cx + y, cy - x]
  const round = 2 * (w + h), turns = [0, h / 2, h / 2 + w, h * 1.5 + w, h * 1.5 + 2 * w, round], knot = turns.map(s => Math.round(s / round * n))
  // How far round each point is, so that every corner is one of them, and where that is with corners this round
  const far0 = Array.from({ length: n + 1 }, (_, j) => { const k = knot.findLastIndex(q => q <= j), e = Math.min(k, 4); return mix(turns[e], turns[e + 1], (j - knot[e]) / (knot[e + 1] - knot[e])) / round })
  const around = (f, q) => {
    const arc = Math.PI * q / 2, sides = [h / 2 - q, arc, w - 2 * q, arc, h - 2 * q, arc, w - 2 * q, arc, h / 2 - q], mid = [[q - w / 2, q - h / 2], [w / 2 - q, q - h / 2], [w / 2 - q, h / 2 - q], [q - w / 2, h / 2 - q]]
    let s = f * sides.reduce((a, b) => a + b), k = 0
    while (k < 8 && s > sides[k]) s -= sides[k++]
    if (k % 2) { const a = Math.PI * (1 + (k - 1) / 4) + (q ? s / q : 0), c = mid[k >> 1]; return put(c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)) }
    return k === 0 ? put(-w / 2, -s) : k === 2 ? put(q - w / 2 + s, -h / 2) : k === 4 ? put(w / 2, q - h / 2 + s) : k === 6 ? put(w / 2 - q - s, h / 2) : put(-w / 2, h / 2 - q - s)
  }
  const drawn = stroke(), { svg, path } = drawn
  path.setAttribute("pathLength", round)
  const lock = getComputedStyle(document.documentElement).getPropertyValue("--lock").trim(), gaps = [h / 2 - arm, w / 2 - arm, h / 2 - arm, w / 2 - arm], mids = [0, turns[1] + w / 2, turns[2] + h / 2, turns[3] + w / 2, round]
  const far = dir[1] ? H + 220 : W + 220
  let shut = 0
  const out = (x, y) => x < -160 || x > W + 160 || y < -160 || y > H + 160
  const act = (x, y) => { if (out(x, y)) return [x, y]; const k = 1 - smooth((shut - .1 - .3 * clamp(dir[1] ? x / W : y / H)) / .56); return [x + dir[0] * far * k, y + dir[1] * far * k] }
  const draw = at => {
    shut = at
    const bent = smooth((at - SETS) / .8), open = smooth((at - .8) / .2), d = [], q = Math.min(w, h) / 2 * (1 - smooth((at - .3) / .56))
    for (let j = 0; j <= n; j++) { const to = around(far0[j], q); d.push(`${mix(X[j], to[0], bent).toFixed(2)} ${mix(Y[j], to[1], bent).toFixed(2)}`) }
    drawn.draw(d, src, smooth((at - SETS) / .25), W, H)
    // Each side opens from its middle
    const g = gaps.map(v => v * open), dash = [0, g[0]]
    for (let k = 1; k < 4; k++) dash.push(mids[k] - g[k] - (mids[k - 1] + g[k - 1]), 2 * g[k])
    dash.push(round - g[0] - (mids[3] + g[3]), g[0])
    path.style.strokeDasharray = open ? dash.map(v => Math.max(0, v).toFixed(2)).join(" ") : ""
    // It takes the color of the brackets as it closes around the photo, little by little, so it never turns
    const turned = smooth((at - .3) / .6)
    path.style.stroke = turned && lock ? `color-mix(in oklab,var(--line),${lock} ${(turned * 100).toFixed(1)}%)` : ""
    svg.style.opacity = ""; svg.style.visibility = at > SETS && at < 1 ? "" : "hidden"; ring.style.visibility = at < 1 ? "hidden" : ""
    return act
  }
  draw.end = () => { svg.remove(); ring.style.visibility = "" }
  return draw
}

// ---------- the way ----------

function trip(G, { html, stage }, src, goal, lined) {
  const { box, S } = stage, U = Opens.universe, P = SITE.photos, { $, $$ } = G
  const words = G.borrow(html, "universe", ".bar")
  for (const b of $$("[data-pull]", words)) b.setAttribute("aria-pressed", b.dataset.pull === "Trip")
  const labelsBox = G.el("div", "names between-words", box), labels = U.labels(labelsBox, goal)
  labelsBox.style.visibility = "hidden"
  box.classList.add("behind", "on")
  G.undo(() => { labelsBox.remove(); box.classList.remove("behind", "on") })
  S.resize(); S.alpha.fill(1); S.dim.fill(0); S.gray.fill(0)
  const above = $(".bar", words).offsetHeight, dist = U.far(S, above, "Trip") * goal.near, fog = U.haze(dist), bg = hex("#121113")
  U.look(S, goal.mid, above, U.yaw, U.pitch, dist)
  for (const l of labels) l.w = l.e.offsetWidth
  for (let i = 0; i < P.length; i++) { S.pos.set(goal.pos[i], i * 3); S.size[i] = U.own(P[i]) }
  const pose = universe(S, goal, lined, above, src)
  G.undo(pose.end)
  return {
    words, told: { by: "trip", lined: 1 },
    draw(far) {
      const { lines, names, busy } = pose(far)
      S.draw({ bg, fog, sharpOff: busy, among: lines.map(([l, on]) => [l, ACCENT, on, 3]) })
      if (names) { labelsBox.style.visibility = ""; U.place(S, goal, labels, above, dist, names, 1) }
    },
  }
}

function wall(G, { html, middle: { mid, photo } }, src) {
  const { $ } = G, P = SITE.photos, p = P[mid], wall = Opens.viewfinder(innerWidth, innerHeight)
  const [w, h] = wall.tile(p), full = wall.CW / 100 * wall.full(h), fw = w * full, fh = h * full
  const { deal, places } = G.wall(wall, fw, fh, mid, photo)
  const words = G.borrow(html, "viewfinder", ".bar,.reticle,.at,.hud"), ring = $(".reticle", words)
  Opens.tell(p, words); Opens.name(p, $(".at", words)); wall.frame(ring, fw, fh)
  const scale = Opens.scale($(".hud", words), P)
  scale.fit(); scale.put(scale.of(p))
  const pose = viewfinder(ring, src)
  G.undo(pose.end)
  return {
    words, told: { order: deal, mid },
    draw(far) {
      const at = pose(far)
      for (const { e, X, Y, s } of places) { const [x, y] = at(X, Y); wall.move(e, x, y, s) }
    },
  }
}

function set(G, to, got) {
  const td = document, W = innerWidth, H = innerHeight, U = Opens.universe
  const goal = to === "universe" && U.fit(U.trip(SITE.photos)), lined = goal && goal.line.length ? goal.line : null
  const src = line(td, lined ? lined.length / 6 : goal ? 160 : 240, W)
  if (!src) return null
  const move = pieces(G.visible(td.querySelector("main"), H), H, src.dir)
  const { words, told, draw } = goal ? trip(G, got, src, goal, lined) : wall(G, got, src)
  words.classList.add("on", "set"); words.style.setProperty("--words", 1)
  // The words of each page fade, the Timeline's first and the other's last. The site's name and Menu stay if they're in the same place
  const show = (e, o) => { if (e) e.style.opacity = o < 1 ? o : "" }, vis = (e, on) => { if (e) e.style.visibility = on ? "" : "hidden" }
  const fades = [".way", ".foot", ".strip"].map(s => td.querySelector(s)).filter(seen), comes = [".views", ".at", ".back", ".hud"].map(s => words.querySelector(s)).filter(Boolean)
  const same = [".site", ".menu"].map(s => { const a = [...td.querySelectorAll(s)].find(seen), b = [...words.querySelectorAll(`.bar ${s}`)].find(seen), p = a && seen(a), q = b && seen(b); return { a, b, same: !!p && !!q && Math.abs(p.left - q.left) + Math.abs(p.top - q.top) < 1.5 } })
  // The dots on the line go first, so it's the line alone that sets out, and the same line as before
  const dots = []
  for (const e of td.querySelectorAll(":is(.way,.strip) :is(.dot,.bead)")) {
    const r = e.getBoundingClientRect()
    if (r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) dots.push([e, +getComputedStyle(e).opacity])
  }
  move.prepare()
  for (const e of comes) e.style.transition = "none"
  const dom = far => {
    const out = 1 - smooth((far - SETS) / .2), back = smooth((far - .8) / .2), dot = 1 - smooth(far / SETS)
    move(far)
    for (const [e, o] of dots) e.style.opacity = dot < 1 ? o * dot : ""
    for (const e of fades) show(e, out)
    for (const e of comes) show(e, back)
    for (const { a, b, same: s } of same) if (s) { vis(a, far < 1); vis(b, far >= 1) } else { show(a, out); show(b, back) }
    src.bare(far > SETS); src.veil?.(out)
  }
  // The first drawing happens before the page can show through the Timeline.
  const at = z => { const f = clamp(z / LONG); dom(f); draw(f) }
  G.undo(() => {
    try { dom(0); move.end() } catch { }
    td.documentElement.classList.remove("linewise")
  })
  at(0)
  td.documentElement.classList.add("linewise")
  return { long: LONG, told, at, async end() { at(LONG); await G.frames(2) } }
}

export const out = {
  needs: (G, to) => to === "universe" ? ["html", "stage"] : ["html", "tiles", "middle"],
  set,
}
