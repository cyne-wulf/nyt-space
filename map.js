// The Map, one of the Universe's views. Scrolling flies around the world, from the cloud of photos over one place to the next.

// One of those clouds. It's apart from the rest so that npm test can look at it without a browser
window.Cloud = (() => {
  const AHEAD = 17   // the eye is always this far from what it looks at. How large the world is drawn does the rest
  const END = 75     // a flight through a cloud stops this far from the ground
  const SIGN = 24    // a place's name hangs this far into its cloud

  // How deep it is: seven photos for every ten units at most, so there's a moment for each. And how far you scroll through it
  function size(n) {
    const few = n < 3 ? 13 : 9 + 5.4 * n ** .63, room = Math.max(few, n / .7)
    return { room, px: Math.max(300, Math.sqrt(few * room) * 21) }
  }
  const drawn = wide => clamp(1.3 / Math.sqrt(wide), 1, 1.6) // a narrow window sees further in, so there a cloud is drawn out

  // Every photo taken at a place is in its cloud, the newest first. Each tries a few seats around your way and takes the one where
  // you see the most of it: in the window, and with the least in front of it. Those in the showcase have the front row, right beside you.
  //   photos      { i, top, w, h }: its number, whether it's in the showcase, and half its width and height
  //   long        how deep the cloud is
  //   wide, high  the window's shape and its height
  // Answers for each: over, its seat (sideways, up, and how far along), and off, from how far away all of it is in the window
  function seats(photos, long, { wide, high, lens, turn }) {
    const sx = clamp(wide ** .6, .45, 1.45), sy = clamp(wide ** -.45, .8, 1.5), side = wide / lens, top = 1 / lens, name = Math.min(side * .75, .42), sign = SIGN * drawn(wide)
    const clear = 30 / Math.sqrt(wide), looks = [.4, .54, .68, .81, .94].map(k => k * clear) // from further off than this, a photo is too small to look at
    const n = photos.length, last = n < 3 ? n : Math.min(7, Math.ceil(n * .4)), most = n - last, wall = []
    // How much of one lies in this part of the window when it's this far off
    const part = (w, h, x, y, d, l, r, b, t) => { const X = Math.min((x + w) / d, r) - Math.max((x - w) / d, l), Y = Math.min((y + h) / d, t) - Math.max((y - h) / d, b); return X > 0 && Y > 0 ? X * Y * d * d / (4 * w * h) : 0 }
    // And how much of it there's nothing to see of: it's outside the window, or behind those before it
    const hidden = (w, h, x, y, z, d, edge = top) => {
      let sum = 1 - part(w, h, x, y, d, -side, side, -edge, edge)
      for (let k = wall.length - 1; k >= 0 && sum < 1; k--) { const q = wall[k], D = d - q[4] + z; if (D < 2.5) break; sum += part(w, h, x, y, d, (q[2] - q[0]) / D, (q[2] + q[0]) / D, (q[3] - q[1]) / D, (q[3] + q[1]) / D) }
      return Math.min(1, sum)
    }
    return photos.map(({ i, top: star, w, h }, m) => {
      // You fly past most of them. The last few are still ahead of you when you leave
      const j = m - most, deep = clear * mix(.45, .95, j / 6), z = j < 0 ? END - 2 + long - (long + 4) * m / most : END - deep, first = END + long + AHEAD - z
      let least = Infinity, over
      for (let k = 0; k < (n < 2 ? 1 : j < 0 ? 12 : 30); k++) {
        const a = (m + k) * 2.39996 + (hash(i, 31) - .5) * .7 + turn, u = hash(i, 40 + k), r = n < 2 ? 0 : j >= 0 ? deep * mix(.2, .44, u) : star ? mix(5.2, 6.4, u) : mix(7, 11.5, Math.sqrt(u)), x = Math.cos(a) * r * sx, y = Math.sin(a) * r * sy
        // The first ones leave the place's name free as you arrive, and the last few the words at the top and bottom of the window
        const lost = j >= 0 ? hidden(w, h, x, y, z, deep, top * Math.max(.72, 1 - 170 / high)) : looks.reduce((sum, d) => sum + hidden(w, h, x, y, z, d), 0) + (first < sign ? 6 * part(w, h, x, y, first, -name, name, -top * .3, top * .16) : 0)
        if (lost < least) { least = lost; over = [x, y, z] }
      }
      wall.push([w, h, ...over])
      return { over, off: Math.max(13, (Math.abs(over[0]) + w) / side, (Math.abs(over[1]) + h) / top) }
    })
  }
  return { AHEAD, END, SIGN, size, drawn, seats }
})()

//   still        no flying: scrolling steps from one view to the next
//   moved(spot)  you've come to another place, or to none
window.Atlas = (S, P, { still, moved }) => {
  const globe = Globe(S), { unit, dot, at, turn, EARTH, RAD } = globe, { esc } = Pic, { pos, size, dim, alpha } = S, N = P.length
  const SEA = hex("#151317"), EDGE = hex("#0f0e10"), LAND = hex("#242027"), COAST = hex("#a29ca4")
  const { AHEAD, END, SIGN } = Cloud
  const LOCAL = 3.5  // how large a km is inside a cloud
  const LIFT = 1.6   // hills are drawn a little higher than they are
  const FOLLOW = matchMedia("(pointer:coarse)").matches ? 15 : 10 // how closely the view follows the scroll. A wheel moves it in jumps, a finger doesn't
  const LOW = 40 * RAD, NEAR = AHEAD / LOCAL
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, len = v => Math.hypot(...v), span = (v, a, b) => smooth((v - a) / (b - a)), away = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)) * EARTH

  // ---------- places ----------

  const spots = SITE.spots.map((s, i) => ({ ...s, i, dir: unit(s.lat, s.lon), hill: (GROUND.at[[s.lat, s.lon]] ?? 0) / 1000, list: [], seen: 0, deep: 0 })), lost = P.filter(p => !(p.s >= 0))
  for (const p of P) spots[p.s]?.list.push(p)
  for (const s of spots) {
    s.list.sort((a, b) => a.t - b.t || a.p - b.p || b.time - a.time).forEach((p, m) => p.m = m) // the way they are on their trip's page
    Object.assign(s, Cloud.size(s.list.length))
    s.yaw = (hash(s.i, 21) - .5) * .7
    s.ball = 1.1 + .72 * Math.cbrt(s.list.length)
    s.axis = [Math.sin(s.yaw) * Math.cos(LOW), Math.sin(LOW), Math.cos(s.yaw) * Math.cos(LOW)] // from the ground up to the eye: east, up, south
    const [x, y, z] = s.dir, l = Math.hypot(x, y) || 1
    s.east = [-y / l, x / l, 0]; s.south = [z * x / l, z * y / l, -l]
  }
  // The globe first shows the side with all the places on it: turned towards whichever is furthest off, in ever smaller steps
  const middle = (() => { let m = spots[0].dir; for (let k = 1; k < 400; k++) { const far = spots.reduce((a, s) => dot(s.dir, m) < dot(a.dir, m) ? s : a).dir; m = norm(m.map((v, i) => v + (far[i] - v) / (k + 1))) } return m })()

  // ---------- the way round ----------

  // The shortest pleasing way to move a view over a map: rise, cross, come down (van Wijk and Nuij, 2003)
  function hop(a, b, wa, wb) {
    const D = away(a, b), r = 1.42, r2 = r * r
    if (D < wa * .02) { const S = Math.log(wb / wa) / r; return { S: Math.max(.5, Math.abs(S)), at: t => [t, wa * Math.exp(r * S * t)] } }
    const b0 = (wb * wb - wa * wa + r2 * r2 * D * D) / (2 * wa * r2 * D), b1 = (wb * wb - wa * wa - r2 * r2 * D * D) / (2 * wb * r2 * D)
    const r0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1)), r1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1)), S = (r1 - r0) / r
    return { S, at: t => { const s = S * t; return [clamp(wa / r2 * (Math.cosh(r0) * Math.tanh(r * s + r0) - Math.sinh(r0)) / D), wa * Math.cosh(r0) / Math.cosh(r * s + r0)] } }
  }
  const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-6) return a; const s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s; return a.map((v, i) => v * x + b[i] * y) }
  // A point on the line from a place up to the eye, so many units along it
  function above(s, units) {
    const a = s.axis, km = units / LOCAL
    return s.dir.map((v, i) => v * (1 + s.hill * LIFT / EARTH) + (s.east[i] * a[0] + v * a[1] + s.south[i] * a[2]) * km / EARTH)
  }

  // Stretches of the scroll: over the ground to a place, then in through its cloud, and in the end back up to the globe
  let W = 1, H = 1, planned = 1, wide = 1, narrow = 1, drawn = 1, FAR = 12000, legs = [], total = 0, steps = []
  const start = s => s ? { point: above(s, END + s.long), km: NEAR, yaw: s.yaw, spot: s } : { point: middle, km: FAR, yaw: 0, spot: null }
  const cross = (a, b) => ({ kind: "go", a, b, hop: hop(norm(a.point), norm(b.point), a.km * narrow, b.km * narrow) })
  function plan() {
    W = S.W; H = planned = S.H; wide = W / H; narrow = Math.min(1, wide)
    const k = Math.sin(Math.atan(Math.tan(25 * RAD) * narrow * .8)) // the globe fills most of the window
    FAR = EARTH * (1 - k) / k
    legs = []; total = 0
    drawn = Cloud.drawn(wide)
    for (const s of spots) s.long = s.room * drawn
    const add = l => { l.from = total; total += l.px; legs.push(l) }
    let last = start()
    for (const s of spots) {
      const l = cross(last, start(s))
      add({ ...l, px: Math.max(460, l.hop.S * 180) })
      s.leg = legs.length
      add({ kind: "in", spot: s, px: s.px })
      last = { point: above(s, END - AHEAD), km: NEAR, yaw: s.yaw, spot: s }
    }
    const l = cross(last, start())
    add({ ...l, px: Math.max(900, l.hop.S * 180) })
    // Without flying: the globe, then for each place its name and a few looks into its cloud
    steps = [0, ...spots.flatMap(s => { const l = legs[s.leg], n = Math.ceil(s.room / 14); return Array.from({ length: n + 1 }, (_, i) => l.from + l.px * i / n) }), total]
  }
  // Starts at speed a and ends at speed b
  const settle = (t, a, b = 0) => a * t + (3 - 2 * a - b) * t * t + (a + b - 2) * t * t * t
  // How far up the line you are, partway through a cloud
  const eyeAt = (s, t) => END + (s.long + AHEAD) * (1 - settle(t, 1.25, .4))
  // How steeply you look down: along the clouds close by, straight down on the globe
  const tiltAt = km => mix(LOW, Math.PI / 2, span(Math.log(km), Math.log(120), Math.log(4000)))

  function go(l, e) {
    const [x, w] = l.hop.at(e), km = Math.min(FAR, w / narrow), p = slerp(norm(l.a.point), norm(l.b.point), x), up = mix(len(l.a.point), len(l.b.point), smooth(e))
    return { l, t: e, x, point: p.map(v => v * up), km, yaw: mix(l.a.yaw, l.b.yaw, smooth(e)) * (1 - span(Math.log(km), Math.log(300), Math.log(6000))), pitch: tiltAt(km), rest: (1 - e) * l.hop.S * 1.42, gone: e * l.hop.S * 1.42 }
  }
  // Everything about the view follows from how far you've scrolled
  function where(px) {
    px = clamp(px, 0, total)
    const l = legs.find(l => px <= l.from + l.px) ?? legs.at(-1), t = (px - l.from) / l.px
    if (l.kind === "go") return go(l, l.a.spot ? l.b.spot ? smooth(t) * .5 + t * .5 : settle(t, .5) : settle(t, .3, .5))
    const eye = eyeAt(l.spot, t)
    return { l, t, point: above(l.spot, eye - AHEAD), km: NEAR, yaw: l.spot.yaw, pitch: LOW, eye }
  }
  // Where on the scroll a photo is right in front of you
  const pxOf = p => { const s = spots[p.s], l = legs[s.leg]; let a = 0, b = 1; for (let k = 0; k < 24; k++) { const t = (a + b) / 2; eyeAt(s, t) > p.over[2] + p.off ? a = t : b = t } return l.from + l.px * a }

  // ---------- the clouds ----------

  const sphere = n => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r] })
  // Where each photo is in its cloud, and in the ball its place is from afar
  function shape() {
    for (const s of spots) {
      const n = s.list.length, round = sphere(n), seats = Cloud.seats(s.list.map(({ i, top }) => ({ i, top, w: S.card[i * 2] / 2, h: S.card[i * 2 + 1] / 2 })), s.long, { wide, high: H, lens: S.LENS, turn: s.i })
      s.list.forEach((p, m) => { const d = Math.cbrt((m + .6) / n); Object.assign(p, seats[m], { ball: round[(m * 7) % n].map(x => x * d) }) })
    }
  }

  const tall = () => H / 2 * S.LENS // pixels for one unit at one unit away
  const rise = km => LIFT * (1 - span(Math.log(km), Math.log(14), Math.log(200))) // flat from afar
  function clouds(v, all = !!old) {
    const lift = rise(v.km), u = AHEAD / v.km, l = v.l, e = S.eye, h = globe.G.eye, inside = l.kind === "in" ? l.spot : null
    // From afar every photo is this large on the screen, however far that is
    const tiny = mix(15, 8, span(Math.log(v.km), Math.log(80), Math.log(7200))) * AHEAD / (4.1 * tall()), kc = v.km > NEAR * 1.0001 ? u / LOCAL : 1
    for (const s of spots) {
      const c = s.foot = at(s.dir, s.hill * lift), up = turn(s.dir), arriving = l.b?.spot === s, leaving = l.a?.spot === s
      const seen = s.seen = smooth((dot(s.dir, h) - h[3]) / (1 - h[3]) * 6) // those behind the earth don't show
      // How far this cloud has opened: a ball on the map from afar, photos all around you inside
      const deep = s.deep = inside === s || leaving && v.gone < .75 ? 1 : arriving && v.t > .5 ? smooth(1 - (v.rest - .35) / 2.3) : 0
      const here = leaving && v.gone < .75 ? 1 - smooth(v.gone / .7) : 1, back = leaving ? span(v.gone, .75, 2.4) : 1, ball = tiny * back
      // The others step back while one is open
      const aside = inside && inside !== s ? .3 : l.b?.spot && !arriving ? 1 - .7 * smooth(1 - (v.rest - .2) / 1.6) : 1
      // Its cloud stands on the ground there, which from the far end of a deep one is already a little round the earth
      const east = turn(s.east), south = turn(s.south), stand = v => up.map((u, a) => east[a] * v[0] + u * v[1] + south[a] * v[2])
      const f = s.up = stand(s.axis), r = stand([Math.cos(s.yaw), 0, -Math.sin(s.yaw)]), q = stand([-Math.sin(s.yaw) * Math.sin(LOW), Math.cos(LOW), -Math.cos(s.yaw) * Math.sin(LOW)]), b = s.ball * 4.1 * ball, over = b * 1.15
      s.top = c.map((x, a) => x + up[a] * over * 2.05)
      // One behind the earth or outside the window is left as it is
      const gone = !all && !deep && (!seen || globe.beside(s.dir, 1 + s.hill * lift / EARTH + over / globe.G.R, (b + 4.1 * ball) / globe.G.R))
      if (gone) { if (!s.gone) for (const p of s.list) alpha[p.i] = 0; s.gone = true; continue }
      s.gone = false
      for (const p of s.list) {
        const i = p.i, o = i * 3, m = deep >= 1 ? 1 : smooth(deep * 1.35 - hash(i, 33) * .35)
        for (let a = 0; a < 3; a++) {
          const X = c[a] + up[a] * over + p.ball[a] * b, Y = c[a] + (f[a] * p.over[2] + r[a] * p.over[0] + q[a] * p.over[1]) * kc
          pos[o + a] = m <= 0 ? X : m >= 1 ? Y : mix(X, Y, m)
        }
        size[i] = m <= 0 ? ball : m >= 1 ? kc : Math.exp(mix(Math.log(Math.max(1e-5, ball)), Math.log(kc), m))
        dim[i] = 0
        const d = deep ? Math.hypot(pos[o] - e[0], pos[o + 1] - e[1], pos[o + 2] - e[2]) : 0
        // Photos far down the cloud are still in the haze
        alpha[i] = seen * aside * here * (deep || back > .02 ? 1 : 0) * (deep ? 1 - .94 * smooth((d - 34) / 120) : 1)
      }
    }
    for (const p of lost) alpha[p.i] = 0 // not on the map
  }

  // Places the photos nobody can see as well, before they all go somewhere else
  const everyone = () => { if (state) clouds(state, true) }
  // Photos glide from where they were on the screen, even when the eye has moved elsewhere
  let old = null
  function remember(now, ms, dims = dim) {
    const { eye: e, r, u, f } = S, p = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { const d = [0, 1, 2].map(a => pos[i * 3 + a] - e[a]); p.set([dot(d, r), dot(d, u), dot(d, f)], i * 3) }
    old = { at: now, ms, p, size: size.slice(), alpha: alpha.slice(), dim: Float32Array.from(dims) }
  }
  function glide(now) {
    if (!old) return
    const t = (now - old.at) / old.ms, { eye: e, r, u, f } = S
    if (t >= 1) { old = null; return }
    for (let i = 0; i < N; i++) {
      const k = smooth(t * 1.4 - hash(i, 34) * .4), o = i * 3, [x, y, z] = old.p.subarray(o, o + 3)
      if (k >= 1) continue
      for (let a = 0; a < 3; a++) pos[o + a] = mix(e[a] + r[a] * x + u[a] * y + f[a] * z, pos[o + a], k)
      size[i] = Math.exp(mix(Math.log(Math.max(1e-5, old.size[i])), Math.log(Math.max(1e-5, size[i])), k))
      alpha[i] = mix(old.alpha[i], alpha[i], k); dim[i] = mix(old.dim[i], dim[i], k)
    }
  }

  // ---------- the route ----------

  let route = null, marks = []
  function road() {
    const pts = []
    marks = []
    spots.forEach((s, i) => {
      marks.push(pts.length)
      const n = spots[i + 1]
      if (!n) { pts.push([s.dir, 0, s.hill]); return }
      const D = away(s.dir, n.dir), high = Math.min(420, D * .05), m = D > 2000 ? 90 : 24
      for (let k = 0; k < m; k++) pts.push([slerp(s.dir, n.dir, k / m), Math.sin(k / m * Math.PI) * high, mix(s.hill, n.hill, k / m)])
    })
    route = globe.path(pts)
  }
  // How much of the line you've travelled
  function travelled({ l, x }) {
    if (l.kind === "in") return marks[l.spot.i]
    const a = l.a.spot, b = l.b.spot
    if (!a) return b && b.i ? marks[b.i] * x : 0
    if (!b) return a.i === spots.length - 1 ? route.n : marks[a.i] * (1 - x)
    return mix(marks[a.i], marks[b.i], x)
  }
  // A small ring on the ground marks each place
  const TURN = 28, circle = Array.from({ length: TURN + 1 }, (_, i) => [Math.cos(i / TURN * Math.PI * 2), Math.sin(i / TURN * Math.PI * 2)]), rings = new Float32Array(spots.length * TURN * 6)
  function ring(s, px, o) {
    const c = s.foot, e = S.eye, d = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]), r = px * d / tall(), up = turn(s.dir), a = norm([up[1], -up[0], 0]), b = [up[1] * a[2] - up[2] * a[1], up[2] * a[0] - up[0] * a[2], up[0] * a[1] - up[1] * a[0]]
    for (let k = 0; k < TURN; k++) for (const [m, n] of [circle[k], circle[k + 1]]) for (let x = 0; x < 3; x++) rings[o++] = c[x] + (a[x] * m + b[x] * n) * r + up[x] * .02
    return o
  }

  // ---------- the view ----------

  let world = null, ground = null, peaks = null, state = null, shown = 0
  const hand = { x: 0, y: 0, vx: 0, vy: 0, held: false } // how far you've dragged the view, in pixels, and how it coasts on
  const aim = [0, 0], sway = [0, 0] // the view leans a little towards the mouse, which shows how deep a cloud is
  const spinAt = km => span(Math.log(km), Math.log(700), Math.log(3000))
  function look(v) {
    state = v
    // Up on the globe, dragging turns the earth. Inside a cloud it turns your head, and doesn't move you. What you hold stays under your finger
    const u = AHEAD / v.km, spin = spinAt(v.km), up = len(v.point), px = 1 / tall(), top = Math.PI / 2 - 1e-4, pitch = Math.min(v.pitch, top)
    let p = norm(v.point)
    if (spin) {
      const lat = Math.asin(p[2]), k = px * v.km / EARTH * spin
      hand.y = clamp(hand.y, (-1.4 - lat) / k, (1.4 - lat) / k)
      const to = lat + hand.y * k
      p = unit(to / RAD, (Math.atan2(p[1], p[0]) - hand.x * k / Math.max(.3, Math.cos(to))) / RAD)
    }
    if (spin < 1) hand.y = clamp(hand.y, (pitch - top) / px / (1 - spin), (pitch + .4) / px / (1 - spin))
    globe.stand(p, EARTH * u)
    S.look(0, (up - 1) * EARTH * u, 0, v.yaw, pitch, AHEAD)
    const e = S.eye.map((x, a) => x + S.r[a] * sway[0] + S.u[a] * sway[1]), Y = v.yaw + hand.x * px * (1 - spin), Q = pitch - hand.y * px * (1 - spin), c = Math.cos(Q)
    S.look(e[0] - Math.sin(Y) * c * AHEAD, e[1] - Math.sin(Q) * AHEAD, e[2] - Math.cos(Y) * c * AHEAD, Y, Q, AHEAD)
    globe.watch()
    clouds(v)
  }
  // The point of the globe under the pointer, as the eye sees it: right, up, towards you
  function under(x, y) {
    const ray = [(x - W / 2) / tall(), (H / 2 - y) / tall(), -1], R = EARTH * AHEAD / state.km, from = [sway[0] / R, sway[1] / R, 1 + state.km / EARTH], n = dot(ray, ray), b = dot(ray, from), q = b * b - n * (dot(from, from) - 1)
    return q > 0 && spinAt(state.km) === 1 ? from.map((v, i) => v - ray[i] * (b + Math.sqrt(q)) / n) : null
  }
  let grip = null // the latitude and longitude you're holding
  function hold(x, y) {
    const v = under(x, y), p = globe.G.f0, lat = Math.asin(p[2]), c = Math.cos(lat), s = Math.sin(lat)
    Object.assign(hand, { held: true, vx: 0, vy: 0 })
    grip = v && [Math.asin(v[1] * c + v[2] * s), Math.atan2(p[1], p[0]) + Math.atan2(v[0], v[2] * c - v[1] * s)]
  }
  // still: it lay still when you let go
  const release = still => { hand.held = false; if (still) hand.vx = hand.vy = 0 }
  function drag(dx, dy, dt, x, y) {
    const was = [hand.x, hand.y], v = grip && under(x, y)
    if (v) {
      // Turns the globe, north still up, until the place you hold is under the pointer again
      const m = norm(state.point), k = state.km / EARTH / tall(), A = Math.cos(grip[0]), off = Math.asin(clamp(v[0] / A, -1, 1)), a = A * Math.cos(off), b = Math.sin(grip[0]), lat = clamp(Math.atan2(b * v[2] - a * v[1], a * v[2] + b * v[1]), -1.4, 1.4)
      let lon = Math.atan2(m[1], m[0]) - grip[1] + off
      lon = Math.atan2(Math.sin(lon), Math.cos(lon))
      hand.x = lon * Math.max(.3, Math.cos(lat)) / k; hand.y = (lat - Math.asin(m[2])) / k
    } else { grip = null; hand.x += dx; hand.y += dy }
    if (Math.abs(hand.x - was[0]) < 400) hand.vx = mix(hand.vx, (hand.x - was[0]) / dt, .4)
    hand.vy = mix(hand.vy, (hand.y - was[1]) / dt, .4)
    // All the way round is where you began
    const spin = spinAt(state.km), round = spin === 1 ? 2 * Math.PI * tall() * EARTH / state.km : spin ? 0 : 2 * Math.PI * tall()
    if (round && Math.abs(hand.x) > round / 2) hand.x -= Math.sign(hand.x) * round
  }
  function earth() {
    if (shown < .004) return
    const { km } = state, log = Math.log(km), far = km < 400 ? [120, 900] : [1e8, 1e9], lift = rise(km)
    // The detailed coast and the hills are only there around the places. They fade in as you come down, and out with distance
    const off = Math.min(...spots.map(s => away(s.dir, globe.G.f0))), near = 1 - span(log, Math.log(140), Math.log(570)), rim = (reach, k) => { const r = Math.max(1, reach - off); return [r * .5 / EARTH, r * .92 / EARTH].map(x => x * k) }
    const net = km > 2500 ? [15, .035, 5, .035 * (1 - span(log, Math.log(2500), Math.log(6000)))] : km > 500 ? [5, .035, 1, .03 * (1 - span(log, Math.log(500), Math.log(1250)))] : [1, .035, .2, .03 * (1 - span(log, Math.log(60), Math.log(200)))]
    globe.surface(true, SEA, 1, { edge: EDGE, grid: net, far })
    globe.land([world.land], LAND, { far, part: [2, -2 * near, ...rim(GROUND.reach, 1)] })
    globe.lines(world.edge, COAST, .16, 1, { far })
    globe.lines(world.land, COAST, .66, 1.15, { far, part: [2, -2 * near, ...rim(GROUND.reach, 1)] })
    if (near > .004) {
      const part = [0, 2 * near, ...rim(GROUND.reach, 1)]
      globe.land([ground.land, ground.lakes], LAND, { far, part })
      for (const [l, a] of [[ground.edge, .16], [ground.land, .66], [ground.lakes, .5]]) globe.lines(l, COAST, a, 1.15, { far, part })
      if (peaks) globe.mountains(peaks, { color: LAND, line: COAST, water: SEA, alpha: near, lift, far: [90, 620], part: [0, 1, ...rim(GROUND.high.reach, 1)] })
    }
    globe.lines(route, ACCENT, .3, 2, { far, limb: .12, lift })
    globe.lines({ ...route, n: Math.floor(travelled(state)) }, ACCENT, .95, 2.4, { far, limb: .12, lift })
    let n = 0
    for (const s of spots) if (s.seen > .5 && !globe.beside(s.dir, 1 + s.hill * lift / EARTH, state.km / EARTH * .1)) n = ring(s, 5.5, n)
    S.lines(rings.subarray(0, n), ACCENT, .95, 2.2)
    if (shown < 1) globe.veil(hex("#121113"), 1 - shown)
  }
  const ready = (async () => {
    const all = (l, k) => l.flatMap(c => globe.unpack(c[k]))
    world = { land: globe.layer(globe.unpack(WORLD.land), WORLD.q, true), edge: globe.layer(globe.unpack(WORLD.edge), WORLD.q, false) }
    ground = { land: globe.layer(all(GROUND.cells, 0), GROUND.q, true, GROUND.cut), lakes: globe.layer(all(GROUND.cells, 1), GROUND.q, true, GROUND.cut), edge: globe.layer(all(GROUND.cells, 2), GROUND.q, false) }
    road()
    if (GROUND.high) peaks = await globe.relief(GROUND.high, ground.land, ground.lakes)
  })()

  // ---------- words ----------

  const box = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild }
  const words = box(`<div class="atlas"><div class="names" aria-hidden="true">${spots.map(s => `<span>${esc(s.name)}</span>`).join("")}</div><div class="arrive" aria-hidden="true"><b></b><span></span></div>
<div class="here" aria-live="polite"></div><nav class="route" aria-label="Places on the map"><ol>${spots.map(s => `<li><button type="button" data-i="${s.i}" aria-label="${esc(s.name)}"><span>${esc(s.name)}</span></button></li>`).join("")}</ol></nav></div>`)
  const sign = $(".arrive", words), here = $(".here", words), list = $(".route", words), names = $(".names", words), labels = $$("span", names), stops = $$("button", list)
  let signed = null, told = "", closest = null, marked, boxes = [], faded = 0, bare = false

  // Names on the map: those of the largest clouds first, and only where there's room
  const busy = new Set()
  function label(v, now) {
    const next = v.l.spot ?? v.l.b.spot, inside = spots.some(s => s.deep > .35)
    boxes = []
    // None in a cloud, once the last of them has faded out
    const none = inside && !busy.size && now > faded
    if (none !== bare) names.style.visibility = (bare = none) ? "hidden" : ""
    if (none) return
    for (const s of [...spots].sort((a, b) => (b === next) - (a === next) || busy.has(b.i) - busy.has(a.i) || b.list.length - a.list.length)) {
      const e = labels[s.i]
      let [x, y, d] = S.project(...s.top)
      const there = x > 0 && x < W
      s.w ||= e.offsetWidth
      x = clamp(x, s.w / 2 + 10, W - s.w / 2 - 34) // all of the name stays in the window
      const a = [x - s.w / 2 - 8, y - 26, x + s.w / 2 + 8, y + 2, s]
      const fits = shown > .7 && !old && s.seen > .6 && d > 2 && !inside && there && y > 40 && y < H && !boxes.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) && !(v.l.a.spot === s && v.gone < 2)
      if (fits) { boxes.push(a); busy.add(s.i) } else if (busy.delete(s.i)) { s.until = now + 400; faded = Math.max(faded, s.until) }
      if (s.on !== fits) e.classList.toggle("on", s.on = fits)
      if (d > 0 && (fits || now < s.until)) e.style.transform = `translate(${x}px,${y - 12}px) translate(-50%,-50%)`
    }
  }
  // The name of the place you're coming to hangs in its cloud. You fly past it. Answers how far away it is, so photos closer than that go in front
  function title(v) {
    const s = v.l.spot ?? v.l.b.spot, u = AHEAD / v.km / LOCAL, off = SIGN * drawn, d = !s ? 0 : v.l.kind === "in" ? v.eye - (END + s.long + AHEAD - off) : AHEAD + (off - AHEAD) * u, k = d > 1 ? u * off / d : 0
    if (k) {
      const a = (END + s.long + AHEAD - off) * u, [x, y] = S.project(...s.foot.map((c, i) => c + s.up[i] * a))
      if (signed !== s) {
        signed = s
        sign.innerHTML = `<b>${s.name.split(" ").map(w => `<i>${esc(w)}</i>`).join(" ")}</b><span>${esc(s.when)}</span>`
        sign.style.setProperty("--n", Math.max(...(wide < 1 ? s.name.split(" ") : [s.name]).map(w => w.length)))
      }
      if (k > .2 && k < 3) sign.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${k})` // it's only seen between these
    }
    const a = v.l.kind === "go" && v.t < .5 ? 0 : smooth((k - .24) / .3) * (1 - smooth((k - 1.35) / 1.5)) * shown
    if (sign.a !== a) { sign.style.opacity = sign.a = a; sign.style.visibility = a > .01 ? "" : "hidden"; list.classList.toggle("signed", a > .1) }
    return k ? d : 0
  }
  // Which visit the photos around you are from, with a way to all of them
  function tell(v) {
    const s = v.l.kind === "in" ? v.l.spot : null, p = s?.list.reduce((a, b) => Math.abs(b.over[2] + 13 - v.eye) < Math.abs(a.over[2] + 13 - v.eye) ? b : a) ?? null
    if (p !== closest) {
      closest = p
      const text = p ? `<a href="${Pic.item(p).href}">${esc(Pic.where(p))}</a><span>${Pic.when(p).split(",")[0]}</span>` : ""
      if (text !== told) { told = text; if (text) here.innerHTML = text; here.classList.toggle("on", !!text) }
    }
    const at = v.l.spot ?? (v.t > .5 ? v.l.b.spot : v.l.a.spot)
    if (at?.i !== marked) { stops[marked]?.removeAttribute("aria-current"); stops[at?.i]?.setAttribute("aria-current", "true"); marked = at?.i; moved(at ?? null) }
  }

  // A click on the list flies there. A finger can slide along it, names and all, and goes where it lets go
  let slid = -1e9
  const slide = e => { const mid = b => { const r = b.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - e.clientY) }, to = stops.reduce((a, b) => mid(b) < mid(a) ? b : a); for (const b of stops) b.classList.toggle("on", b === to); return to }
  const lift = () => { list.classList.remove("slid"); for (const b of stops) b.classList.remove("on") }
  list.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; list.setPointerCapture(e.pointerId); list.classList.add("slid"); slide(e) })
  list.addEventListener("pointermove", e => { if (list.classList.contains("slid")) slide(e) })
  list.addEventListener("pointerup", e => { if (!list.classList.contains("slid")) return; slid = performance.now(); const to = slide(e); lift(); fly(spots[to.dataset.i]) })
  list.addEventListener("pointercancel", lift)
  list.addEventListener("click", e => { const b = e.target.closest("button"); if (b && performance.now() - slid > 600) fly(spots[b.dataset.i]) })

  // ---------- each frame ----------

  let px = 0, flight = null, last = "", steady = 0
  const run = $(".run"), goal = () => still ? steps[clamp(Math.round(scrollY / 300), 0, steps.length - 1)] : clamp(scrollY, 0, total)
  const scrollFor = x => still ? steps.reduce((b, s, i) => Math.abs(s - x) < Math.abs(steps[b] - x) ? i : b, 0) * 300 : x
  const put = (x, on = null) => { flight = on; px = x; scrollTo({ top: scrollFor(x), behavior: "instant" }); hand.x = hand.y = hand.vx = hand.vy = 0 }
  // As long as the way round, whatever else is on the page
  function lay() {
    const root = document.documentElement, long = Math.ceil(still ? (steps.length - 1) * 300 : total), tall = h => { run.style.height = `${h}px` }
    tall(long + innerHeight)
    const over = root.scrollHeight - root.clientHeight - long
    if (over > 0) tall(long + innerHeight - over)
  }
  function fit() {
    // Phones make the window a little taller when their address bar slides away. The way round stays as it was
    if (S.W === W && Math.abs(S.H - H) < planned * .25) { H = S.H; return lay() }
    const l = legs.find(l => px <= l.from + l.px) ?? legs.at(-1), i = legs.indexOf(l), t = (px - l.from) / l.px
    plan(); shape(); lay()
    for (const s of spots) s.w = 0
    put(legs[i].from + legs[i].px * t)
  }
  // Goes straight to a place instead of past all the others
  function fly(s, now = performance.now()) {
    const to = s ? legs[s.leg].from : 0
    if (still) return put(to)
    const v = state
    if (v.l.kind === "go" && v.gone > .75 || flight) { everyone(); remember(now, 900) }
    const l = cross({ point: v.point, km: v.km, yaw: v.yaw, spot: v.l.spot ?? (v.gone < .75 ? v.l.a.spot : null) }, start(s))
    put(to, { l, at: now, ms: clamp(l.hop.S * 330, 900, 3400), turn: { ...hand } })
  }
  // The place you're at, or on your way to
  const near = () => flight ? flight.l.b.spot : state?.l.spot ?? (state?.t > .5 ? state.l.b.spot : state?.l.a.spot) ?? null
  function step(d) {
    const end = !flight && state.l.kind === "go" && !state.l.b.spot && state.t > .5, i = end ? spots.length : near()?.i ?? -1
    if (i + d < spots.length) fly(spots[i + d] ?? null)
  }
  function frame(now, dt) {
    if (flight && now - flight.at >= flight.ms) flight = null
    const to = goal(), was = px
    if (!flight) px = still || Math.abs(to - px) < .3 ? to : px + (to - px) * (1 - Math.exp(-dt * FOLLOW))
    if (still && px !== was) words.parentElement?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" })
    if (!hand.held) for (const a of ["x", "y"]) { const s = `v${a}`; hand[a] += still ? 0 : hand[s] * dt; hand[s] = Math.abs(hand[s]) < 4 ? 0 : hand[s] * Math.exp(-dt * 4) }
    // What you turned by hand comes back as you go on
    const k = Math.exp(-Math.abs(px - was) / 260)
    for (const a in hand) if (a !== "held") hand[a] *= k
    if (!still) for (const a of [0, 1]) { const d = aim[a] - sway[a]; sway[a] = Math.abs(d) < .002 ? aim[a] : sway[a] + d * (1 - Math.exp(-dt * 3)) }
    let v
    if (flight) { const t = (now - flight.at) / flight.ms, k = 1 - smooth(t * 2); v = go(flight.l, t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2); hand.x = flight.turn.x * k; hand.y = flight.turn.y * k } else v = where(px)
    // Nothing to draw while nothing changes. On a flight everything does, all the time
    const sum = [px, hand.x, hand.y, ...sway, S.W, S.H, shown, flight ? now : 0, ACCENT].join()
    steady = sum === last && !old && !S.busy ? steady + 1 : 0
    last = sum
    if (steady > 3) return
    look(v); glide(now); label(v, now); tell(v)
    S.draw({ bg: hex("#121113"), fog: [1e8, 1e9], split: title(v), under: earth })
  }

  plan(); shape()
  return {
    spots, ready, words, aim, hold, drag, release, fit, fly, step, put, pxOf, frame, remember, everyone,
    begin(x = 0) { for (const s of spots) s.gone = false; fit(); put(x); last = "" },
    // Where you are, in a form that still holds when the window has another shape. And back from that, or from a place's name in the address
    get mark() { const i = legs.findIndex(l => px <= l.from + l.px), l = legs[i]; return [i, (px - l.from) / l.px, near()?.slug] },
    find(mark, slug) { const l = mark && legs[mark[0]], s = spots.find(s => s.slug === slug); return l && mark[2] === (slug ?? undefined) ? l.from + l.px * mark[1] : s ? legs[s.leg].from : 0 },
    // What's at this point on the screen: a photo close by, or a place further off
    pick(x, y) {
      const i = S.pick(x, y), p = P[i], s = spots[p?.s], r = p && S.rect(i)
      if (s?.deep > .5) return Math.max(r.w, r.h) > 44 ? { photo: p } : null
      const b = boxes.find(b => x > b[0] && x < b[2] && y > b[1] && y < b[3])?.[4] ?? s ?? spots.find(s => { const [a, b, d] = S.project(...s.foot); return s.seen > .5 && d > 1 && Math.hypot(a - x, b - y) < 16 })
      return b ? { spot: b } : null
    },
    get shown() { return shown }, set shown(v) { shown = v; words.style.opacity = v },
    get near() { return near() }, get px() { return px }, get total() { return total }, get state() { return state }, get legs() { return legs }, get flying() { return !!flight },
  }
}
