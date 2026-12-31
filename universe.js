// Every photo in one space. Choose what pulls them together, or choose a photo to see what it's related to.
(() => {
  const cv = $(".sky canvas"), names = $(".names"), web = $(".web"), tip = $(".tip"), trailBar = $(".trail"), path = $(".path"), P = SITE.photos, N = P.length, { esc } = Pic, { own, fit, likeness } = Opens.universe
  const still = Motion.still, toggle = $(".motion")
  if (Motion.asked) { toggle.hidden = false; toggle.onclick = () => Motion.set("on") }
  let S = null
  // Every photo is in it twice: in the cloud ahead of you, and in the same one again behind you
  try { S = Space(cv, $(".near"), { cast: [...P.keys(), ...P.keys()] }) } catch (e) { console.warn(e) }
  if (!S) { $("main").append(Object.assign(document.createElement("p"), { className: "sorry", textContent: "This page needs WebGL, which is switched off in this browser. The trips and All pages work without it." })); root.classList.add("flat"); return }

  const BASE = hex("#121113"), ar = p => p.w / p.h
  const lin = v => v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, cube = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116
  P.forEach((p, i) => {
    p.i = i; p.day = p.at.slice(0, 10); p.hour = +p.at.slice(11, 13) + p.at.slice(14, 16) / 60; p.time = Date.parse(p.at)
    const [r, g, b] = hex(p.c).map(lin), x = cube((.4124 * r + .3576 * g + .1805 * b) / .9505), y = cube(.2126 * r + .7152 * g + .0722 * b), z = cube((.0193 * r + .1192 * g + .9505 * b) / 1.089)
    p.L = 116 * y - 16; p.a = 500 * (x - y); p.b = 200 * (y - z)
  })

  // ---------- each pull is a function from a photo to a place ----------

  const { sphere, ball } = Opens.universe
  function cluster(key, reach) {
    const by = new Map(), pos = [], labels = []
    for (const p of P) by.has(p[key]) ? by.get(p[key]).push(p) : by.set(p[key], [p])
    const g = [...by].sort((a, b) => b[1].length - a[1].length), s = sphere(g.length)
    g.forEach(([k, l], j) => { const c = s[j].map(v => v * reach), r = 4 + Math.cbrt(l.length) * 3.1; ball([...l].sort((a, b) => a.pos[0] - b.pos[0]).map(p => p.i), c, r, pos); labels.push([k, [c[0], c[1] + r + 4, c[2]]]) })
    return { pos, labels }
  }
  const turn = h => h / 24 * Math.PI * 2 - Math.PI / 2
  const PULL = {
    Likeness: { make: () => likeness(P) },
    Color: {
      fixed: true,
      // Each photo sits at its own average color. Greys gather in the middle, light above and dark below.
      make: () => ({
        pos: P.map(p => { const c = Math.hypot(p.a, p.b) || 1, r = 5 + c ** .8 * 3.3, a = Math.atan2(p.b, p.a) + (hash(p.i, 1) - .5) * 1.1 / (1 + c * .3); return [Math.cos(a) * r + (hash(p.i, 4) - .5) * 14, (p.L - 34) * 1.35, Math.sin(a) * r + (hash(p.i, 5) - .5) * 14] }),
        labels: [["Light", [0, 62, 0]], ["Dark", [0, -47, 0]], ["Red", [55, 0, 8]], ["Yellow", [6, 0, 52]], ["Blue", [-10, 0, -52]], ["Green", [-46, 0, 14]]],
      }),
    },
    Feeling: { make: () => cluster("mood", 47) },
    Trip: { make: () => Opens.universe.trip(P) },
    Time: {
      fixed: true,
      // One turn is one day, midnight to midnight, with the newest days at the top. Read down one side to see the same hour on other days.
      make: () => {
        const days = [...new Set(P.map(p => p.day))].sort().reverse(), step = 100 / days.length, line = new Float32Array([0, 56, 0, 0, -56, 0]), labels = [], years = new Set()
        const pos = P.map(p => { const a = turn(p.hour), r = 40 + (hash(p.i, 2) - .5) * 17; return [Math.cos(a) * r, 50 - days.indexOf(p.day) * step - p.hour / 24 * step + (hash(p.i, 3) - .5) * 2.4, Math.sin(a) * r] })
        for (const [t, h] of [["Midnight", 0], ["06:00", 6], ["Noon", 12], ["18:00", 18]]) { const a = turn(h); labels.push([t, [Math.cos(a) * 56, 57, Math.sin(a) * 56]]) }
        // Years with few photos in them would lie on top of each other
        let low = 99
        days.forEach((d, k) => { const y = d.slice(0, 4); if (!years.has(y)) { years.add(y); low = Math.min(50 - k * step, low - 6); labels.push([y, [0, low, 0]]) } })
        return { pos, labels, line }
      },
    },
    Subject: { make: () => cluster("subject", 50) },
    Light: { make: () => cluster("light", 44) },
  }

  // ---------- state ----------

  const cur = new Float32Array(N * 3), lit = new Float32Array(N), { pos, size, dim, alpha } = S
  S.on = N // to begin with, only the cloud ahead of you is in view
  const pace = P.map((_, i) => 1.7 + hash(i, 7) * 2.4) // each drifts to its place at its own speed
  let pull = "Likeness", goal = null, since = 0, labels = [], line = null, lineAt = 0, above = 0
  // Straight out of the front page's cloud, this one is there already, and stands still for a moment (flight.js, layout.js). woke: when it
  // began to turn
  let woke = cloud ? Infinity : -1e4
  let { yaw, pitch } = Opens.universe, dist = still ? 128 : 30, vy = 0, vp = 0, hover = -1, focus = null, trail = [], bg = [...BASE], tint = [...BASE]
  // From how far away all of it fits: across a tall window, and in the height the bar at the top leaves free in a wide one
  const far = () => Opens.universe.far(S, above, pull)
  let reach = 1

  // Scroll down, and you back away from the cloud and into the same one again, which is this far behind you (gap). You back out
  // through its middle, and there everything is exactly as it is when you're as close as you can get to this one. So from there on
  // it's this one, and it never ends. Up close your steps are short, and halfway between the two they're the longest (half).
  // aim: where you're going, counted in steps
  const CLOSE = 12, NEAREST = Math.log(CLOSE)
  let gap = 240, half = 132, aim = Math.log(128), into = 0, first = -50, edge = -60
  const along = d => d < half ? Math.log(d) : 2 * Math.log(half) - Math.log(2 * half - d), away = s => s < Math.log(half) ? Math.exp(s) : 2 * half - half * half / Math.exp(s)
  // Up is as close as it gets, down never ends. But it's never more than half a round ahead of you
  const move = by => aim = clamp(aim + by, NEAREST, Math.max(NEAREST, along(dist) + 2.4))
  function space(to) {
    if (Math.abs(to - gap) < .01) return
    const d = away(aim), beyond = d > gap + CLOSE
    gap = to; half = gap / 2 + CLOSE
    if (!beyond) aim = along(Math.min(d, gap + CLOSE))
  }
  // The one behind you comes into view when you're half as far away again as where all of this one fits, whichever way you've turned it.
  // edge, first: how far from its middle you are when you see the first photo of it, and the third
  function behold() {
    const { r, u, f } = S, tall = 1 / S.LENS, wide = tall * S.W / S.H, seen = [0, 0, 0]
    for (let i = 0; i < N; i++) {
      const x = cur[i * 3], y = cur[i * 3 + 1], z = cur[i * 3 + 2], a = Math.abs(x * r[0] + y * r[1] + z * r[2]) - 2, b = Math.abs(x * u[0] + y * u[1] + z * u[2]) - 2
      const at = Math.max(2, a / wide, b / tall) + x * f[0] + y * f[1] + z * f[2]
      if (at < seen[2]) { seen[2] = at; seen.sort((p, q) => p - q) }
    }
    ;[edge, , first] = seen
    return start() * 1.5 - first
  }
  const start = () => reach * goal.near, off = [0, 0, 0], mid = [0, 0, 0], haze = () => Opens.universe.haze(mix(dist, CLOSE, into))
  let changed = false // to another pull, and the one behind you is still on its way to its new place
  function travel(dt) {
    for (let a = 0; a < 3; a++) mid[a] += (goal.mid[a] - mid[a]) * (still ? 1 : 1 - Math.exp(-dt * 3))
    // While you're in it, it stays where it is, unless the pull has changed
    if (S.on === N || changed) {
      const was = [edge, first], to = behold()
      space(changed ? mix(gap, to, still ? 1 : 1 - Math.exp(-dt * 3)) : to)
      if (Math.abs(gap - to) < .5) changed = false; else if (S.on > N) [edge, first] = was.map((v, i) => mix(v, [edge, first][i], .1))
    }
    const s = along(Math.min(dist, gap + CLOSE)), to = Math.max(NEAREST, aim - (focus ? .2 : 0))
    dist = away(s + (to - s) * (still ? 1 : 1 - Math.exp(-dt * 3.2)))
    while (dist > gap + CLOSE) { dist -= gap; aim -= 2 * (Math.log(half) - NEAREST); S.swap(); if (hover >= 0) hover = (hover + N) % (2 * N) }
    // How far you've got into it. The one ahead of you has gone into the haze by then
    into = smooth((dist - gap - first * .7) / (6 - first * .7))
    S.on = dist > gap + edge - 5 ? 2 * N : N
  }
  // Which of its two places a photo is seen at
  const seat = i => { const a = S.rect(i), b = S.rect(i + N); return S.on > N && b.d > 1.5 && b.d < a.d ? b : a }

  const press = (k, show) => $$("[data-pull]").forEach(b => { const on = b.dataset.pull === k; b.setAttribute("aria-pressed", on); if (on && show) b.scrollIntoView({ block: "nearest", inline: "center" }) })
  function set(k, save = true) {
    wish = k
    press(k, save)
    if (k === "Map") return visit()
    if (mapped) { leaving = k; return }
    pull = k; since = performance.now()
    goal = PULL[k].done ??= fit(PULL[k].make(), PULL[k].fixed)
    line = goal.line ?? line; lineAt = goal.line ? 1 : 0
    labels = Opens.universe.labels(names, goal)
    measure(); reach = far(); changed = true
    aim = along(Math.min(start(), gap + CLOSE))
    if (save) try { history.replaceState(history.state, "", k === "Likeness" ? location.pathname : `?by=${k.toLowerCase()}`) } catch { }
  }
  $$("[data-pull]").forEach(b => b.onclick = () => leave(() => set(b.dataset.pull)))
  function measure() { if (!focus) above = $(".bar").offsetHeight; for (const l of labels) l.w = l.e.offsetWidth }

  document.fonts?.ready.then(measure)
  function look() {
    const lift = Opens.universe.look(S, mid, above, yaw, pitch, dist)
    for (let a = 0; a < 3; a++) off[a] = gap * (S.f[a] + lift * S.u[a]) + mid[a]
  }

  // ---------- the Map ----------

  // It takes over the camera, and scrolling flies you round (map.js). Nothing of it loads until you choose it.
  const sky = $(".sky"), hint = $(".hint"), about = cv.getAttribute("aria-label")
  let A = null, scripts = null, mapped = false, wish = "", leaving = "", came = 0, settled = 0
  const script = f => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: `${f}.js${BUILD}`, onload: ok, onerror: () => no(new Error(`${f}.js didn't load`)) })))
  const unroll = () => scripts ??= Promise.all(["world", "ground", "globe", "map"].map(script)).then(() => { A = Atlas(S, P, { still, moved: note }); sky.append(A.words); return A.ready })
  // from: where on the way round to begin, when the page opens on the Map
  function visit(from) {
    if (mapped) { leaving = ""; return }
    return unroll().then(() => {
      if (wish !== "Map" || mapped) return
      const now = performance.now()
      // They go there from the cloud you're in. The other one is gone
      if (into > .5) { S.swap(); dist -= gap; look() }
      const [clear, thick] = haze()
      S.on = N; into = 0; alpha.fill(0, N)
      if (from || still) { A.shown = 1; sky.animate([{ opacity: 0 }, { opacity: 1 }], { duration: from ? 700 : 300, easing: "ease-out" }) }
      // Photos in the distance were hazy. They clear up on the way
      else { A.shown = 0; A.remember(now, 1500, dim.map((d, i) => 1 - (1 - d) * (1 - .92 * smooth((S.depth[i] - clear) / (thick - clear))))) }
      mapped = true; came = now; vy = vp = 0; hover = -1
      tip.classList.remove("on")
      root.classList.add("mapped")
      zooms(false)
      cv.setAttribute("aria-label", "The Map. Scroll to fly from one place to the next. Left and right arrow keys go straight to the place before or after, Enter opens the photo in the middle.")
      history.scrollRestoration = "manual"
      A.begin(from?.())
      note()
    }, e => { console.warn(e); scripts = null; set(pull) })
  }
  // Every photo stays where it is on the screen, and drifts from there to its place in the next view
  function depart() {
    A.everyone()
    const { eye, r, u, f } = S, axes = [r, u, f], seen = P.map((_, i) => { const d = [0, 1, 2].map(a => pos[i * 3 + a] - eye[a]); return axes.map(v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) }), to = leaving
    mapped = false; leaving = ""; settled = performance.now() + 2500
    root.classList.remove("mapped")
    zooms(true)
    cv.setAttribute("aria-label", about)
    history.scrollRestoration = "auto"
    $(".run").style.height = ""; hint.hidden = true; A.shown = 0
    scrollTo({ top: 0, behavior: "instant" })
    set(to)
    lit.set(alpha.subarray(0, N))
    dist = start(); aim = along(dist)
    mid.splice(0, 3, ...goal.mid)
    look()
    // Those half a world away come in from the edge of this space
    seen.forEach((c, i) => { const k = Math.min(1, 260 / (Math.hypot(...c) || 1)); size[i] *= k; for (let a = 0; a < 3; a++) cur[i * 3 + a] = eye[a] + axes.reduce((s, v, j) => s + v[a] * c[j], 0) * k })
  }
  // The address follows along, so reloading, Back or a link returns you to this spot
  let noting = 0
  function note() {
    clearTimeout(noting)
    noting = setTimeout(() => { if (!mapped || leaving || Show.isOpen) return; const s = A.near; try { history.replaceState({ ...history.state, map: A.mark }, "", `?by=map${s ? `&at=${s.slug}` : ""}`) } catch { } }, 250)
  }
  addEventListener("scroll", () => { if (mapped) { tip.classList.remove("on"); note() } }, { passive: true })
  function openOn(p) {
    const list = A.spots[p.s].list
    let k = list.indexOf(p), other = false
    // Closing it leaves you in front of the photo you saw last
    Show.open(list.map(Pic.item), k, { onstep: i => { k = i; other = true }, seat() { if (other) return null; const r = S.rect(p.i); return { x: r.x, y: r.y, width: r.w, height: r.h } }, back() { if (other && mapped) A.put(A.pxOf(list[k])); return cv } })
  }
  function choose(x, y) {
    const hit = A.pick(x, y)
    if (hit) tip.classList.remove("on")
    if (hit?.photo) openOn(hit.photo)
    else if (hit) A.fly(hit.spot)
  }
  // Up on the globe, at either end
  function hinting() {
    const at = leaving || A.flying || A.shown < .6 ? "" : A.px < 40 ? "Scroll" : A.px > A.total - 40 ? "Start again" : ""
    if (hint.hidden !== !at) hint.hidden = !at
    if (at && hint.textContent !== at) { hint.firstElementChild.textContent = at; hint.classList.toggle("again", at !== "Scroll") }
  }
  hint.onclick = () => A.px < 40 ? A.fly(A.spots[0]) : A.put(0)
  function tell(x, y, html) {
    tip.innerHTML = html
    tip.style.transform = `translate(${Math.min(x + 16, innerWidth - tip.offsetWidth - 8)}px,${Math.min(y + 18, S.H - tip.offsetHeight - 8)}px)`
  }

  // ---------- what relates one photo to another ----------

  // Skip near-copies taken minutes apart
  const spread = (list, n) => { const o = []; for (const p of list) { if (o.some(q => q === p || Math.abs(q.time - p.time) < 24e4)) continue; o.push(p); if (o.length === n) break } return o }
  function relations(p, n) {
    const seen = new Set([p, ...trail.map(t => t.p)])
    const take = l => { const r = spread(l.filter(x => !seen.has(x) && Math.abs(x.time - p.time) > 18e4), n); r.forEach(x => seen.add(x)); return r }
    const rank = new Map(p.near.map((i, k) => [i, k])), away = x => (rank.get(x.i) ?? 20) + Math.hypot(...x.pos.map((v, a) => v - p.pos[a])) * .4, tone = x => Math.hypot(x.a - p.a, x.b - p.b, (x.L - p.L) * .5)
    const near = P.map(x => [away(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), here = x => x.t === p.t && Pic.place(x) === Pic.place(p), clock = x => { const d = Math.abs(x.hour - p.hour); return Math.min(d, 24 - d) }
    return [
      ["Looks alike", "", take(p.near.map(i => P[i]))],
      ["Same place", Pic.place(p), take(near.filter(here))],
      ["Same hour", `around ${p.at.slice(11, 13)}:00`, p.guess || p.about || p.noon ? [] : take(P.filter(x => x.day !== p.day && !x.guess && !x.about && !x.noon).sort((a, b) => clock(a) - clock(b)))],
      ["Same color", "", take([...P].sort((a, b) => tone(a) - tone(b)))],
      ["Same feeling", p.mood.toLowerCase(), take(near.filter(x => x.mood === p.mood && !here(x)))],
      ["Same subject", p.subject.toLowerCase(), take(near.filter(x => x.subject === p.subject && !here(x)))],
      ["Same light", p.light.toLowerCase(), take(near.filter(x => x.light === p.light && !here(x)))],
    ].filter(r => r[2].length)
  }

  // ---------- one photo and its relations ----------

  const pic = (p, via, box) => `<button type="button" class="ph${via ? "" : " main"}" data-i="${p.i}" data-via="${via || ""}" aria-label="${esc(Pic.where(p))}, ${Pic.when(p)}${via ? `, ${via}` : ", open full size"}"${box ? ` style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px"` : ""}><img src="${Pic.src(p, via ? "s" : "m")}" alt="" draggable="false" style="aspect-ratio:${p.w}/${p.h};background:${p.c}"></button>`
  const words = p => `<b>${esc(Pic.where(p))}</b><span>${Pic.when(p)}</span><span>${esc(p.cam)}</span><span class="exp">${p.exp}</span>${Pic.size(p)}`
  const boxOf = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }
  const main = () => $(".ph.main", web)
  // It's one step further than all of them, so Back leads there and not away from this page, and Forward to it again. Not if a link to it has
  // brought you here. after: what comes next once you're back there
  let list = [], after = null
  const mark = (id, how) => { try { history[how]({ ...history.state, near: id }, "") } catch { } }
  addEventListener("popstate", () => {
    if (history.state?.show) return // Forward to Full size. Keep the selected photo and its path behind it.
    const i = P.findIndex(p => p.id === history.state?.near), then = after
    after = null
    if (i < 0) leave(); else if (P[i] !== focus) select(i)
    then?.()
  })

  function select(i, via, key) {
    const p = P[i], from = new Map($$(".ph", web).map(b => [+b.dataset.i, boxOf(b)])), inside = web.contains(document.activeElement)
    if (history.state?.near) mark(p.id, "replaceState"); else if (!focus && location.hash !== `#${p.id}`) mark(p.id, "pushState")
    focus = p; hover = -1; tip.classList.remove("on")
    const k = trail.findIndex(t => t.p === p)
    if (k >= 0) trail.length = k + 1
    else trail.push({ p, via })
    const W = web.clientWidth, H = web.clientHeight, small = W <= 800, R = relations(p, small ? 6 : W > 1700 ? 4 : 3)
    list = [p, ...R.flatMap(r => r[2])]
    tint = hex(p.c).map((v, a) => mix(v, .055, .84))
    root.classList.add("focus"); web.classList.remove("in")
    if (small) {
      const w = Math.min(W - 32, H * .5 * ar(p))
      web.innerHTML = `<div class="one" style="width:${w}px">${pic(p)}</div><p class="cap">${words(p)}</p>` + R.map(([t, s, l]) => `<div class="arm"><p>${t} <span>${esc(s)}</span></p><div>${l.map(x => pic(x, t.toLowerCase())).join("")}</div></div>`).join("")
      web.scrollTop = 0
      web.classList.add("in")
    } else {
      const cx = W / 2, cy = H / 2 - 14, A = Math.min(W * W / 9.5, H * H * .13), h0 = Math.sqrt(A / ar(p)), w0 = h0 * ar(p), lines = [], out = [], at = new Map([[p.i, { x: cx - w0 / 2, y: cy - h0 / 2, w: w0, h: h0 }]])
      out.push(pic(p, "", at.get(p.i)))
      let labs = ""
      // Arms leave the photo towards the edges of the window; each photo along an arm is a little further from the match
      const ang = R.length === 7 ? [-90, -34, 2, 38, 142, 178, 214] : R.map((_, j) => -90 + j * 360 / R.length)
      R.forEach(([t, s, l], j) => {
        const a = ang[j] * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), side = Math.sign(ux)
        if (ang[j] === -90) {
          const n = l.length, gap = Math.min(150, W * .1)
          labs += `<div class="tag" style="left:${cx}px;top:${cy - h0 / 2 - 24}px">${t}<span>${esc(s)}</span></div>`
          l.forEach((x, m) => { const h = 74, w = h * Math.min(1.6, ar(x)), X = cx + (m - (n - 1) / 2) * gap, Y = Math.max(108, cy - h0 / 2 - 88); at.set(x.i, { x: X - w / 2, y: Y - h / 2, w, h }); lines.push([cx, cy - h0 / 2 - 42, X, Y + h / 2]) })
        } else {
          const ex = cx + side * (W / 2 - 28), ey = clamp(cy + uy * H * .62, 130, H - 130), sx = cx + side * (w0 / 2 + 84), sy = cy + uy * (h0 / 2 + 64) * 1.05
          labs += `<div class="tag" style="left:${sx}px;top:${sy}px">${t}<span>${esc(s)}</span></div>`
          let px = sx + side * 66, py = sy, run = 0
          const X0 = px + side * 24, reach = Math.abs(ex - X0), hs = l.map((_, m) => 116 - m * 15), tot = l.reduce((q, x, m) => q + hs[m] * Math.min(1.6, ar(x)) + 16, 0), f = Math.min(1.25, reach / tot)
          l.forEach((x, m) => {
            const h = hs[m] * f, w = h * Math.min(1.6, ar(x)), X = X0 + side * (run + w / 2), Y = mix(sy, ey, (run + w / 2) / reach * .75)
            run += w + 16 * f
            at.set(x.i, { x: X - w / 2, y: Y - h / 2, w, h }); lines.push([px, py, X, Y]); px = X; py = Y
          })
        }
        l.forEach(x => out.push(pic(x, t.toLowerCase(), at.get(x.i))))
      })
      web.innerHTML = `<svg aria-hidden="true">${lines.map(l => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}"/>`).join("")}</svg>${out.join("")}${labs}<p class="cap" style="left:${cx}px;top:${cy + h0 / 2 + 12}px">${words(p)}</p>`
      if (!still) $$(".ph", web).forEach((b, m) => {
        const r = at.get(+b.dataset.i), f = from.get(+b.dataset.i) || seat(+b.dataset.i)
        if (f.d < 1) return
        b.animate([{ transform: `translate(${f.x - r.x}px,${f.y - r.y}px) scale(${f.w / r.w},${f.h / r.h})` }, { transform: "none" }], { duration: 760, delay: m ? 40 + m * 11 : 0, easing: "cubic-bezier(.2,.75,.2,1)", fill: "backwards" })
      })
      requestAnimationFrame(() => web.classList.add("in"))
    }
    path.innerHTML = trail.length < 2 ? "<span>Choose a related photo to start a path</span>" : trail.slice(-7).map((t, m) => `${m && t.via ? `<span>${t.via}</span>` : ""}<button type="button" data-i="${t.p.i}" aria-label="Back to ${esc(Pic.where(t.p))}"><img src="${Pic.src(t.p, "s")}" alt=""></button>`).join("")
    if (key || inside) main().focus({ preventScroll: true }) // not after a tap: the browser would put a frame around it, as for the keyboard
  }
  function leave(then) {
    if (!focus) return then?.()
    focus = null
    clearInterval(timer); timer = 0; $("[data-do=wander]").textContent = "Wander"
    root.classList.remove("focus"); web.classList.remove("in")
    tint = [...BASE]
    setTimeout(() => { if (!focus) web.innerHTML = "" }, 400)
    cv.focus({ preventScroll: true })
    if (history.state?.near) { after = then; history.back() } else then?.()
  }
  const full = p => {
    if (timer) wander()
    const inside = [web, trailBar].some(e => e.contains(document.activeElement)) // Safari leaves the focus where it was when you press a button
    Show.open(list.map(Pic.item), list.indexOf(p), { back: () => inside ? main() : null, seat: k => $(`.ph[data-i="${list[k].i}"] img`, web) })
  }
  web.addEventListener("click", e => {
    const b = e.target.closest(".ph")
    if (!b) { if (innerWidth > 800) leave(); return }
    P[b.dataset.i] === focus ? full(focus) : select(+b.dataset.i, b.dataset.via, true)
  })
  path.onclick = e => { const b = e.target.closest("[data-i]"); if (b) select(+b.dataset.i, "", true) }
  addEventListener("words", () => { const c = $(".cap", web); if (focus && c) c.innerHTML = words(focus) }) // edited, in the app
  let timer = 0
  function wander() {
    const b = $("[data-do=wander]")
    if (timer) { clearInterval(timer); timer = 0; b.textContent = "Wander"; return }
    b.textContent = "Stop"
    const hop = () => { if (Show.isOpen || document.hidden) return; const o = $$(".ph:not(.main)", web), x = o[Math.floor(Math.random() * o.length)]; if (x) select(+x.dataset.i, x.dataset.via) }
    hop()
    timer = setInterval(hop, 3400)
  }
  trailBar.addEventListener("click", e => ({ full: () => full(focus), back: leave, wander })[e.target.dataset.do]?.())

  // ---------- moving around ----------

  addEventListener("keydown", e => {
    if (Show.isOpen || root.classList.contains("menu-open")) return
    if (e.key === "Escape") return leave()
    if (focus || e.target !== cv && e.target !== document.body) return
    if (mapped) {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (d) A.step(d)
      if (e.key === "Enter") choose(S.W / 2, S.H / 2)
      if (d || e.key === "Enter") e.preventDefault()
      return
    }
    if (e.key === "ArrowLeft") vy = -1.4
    if (e.key === "ArrowRight") vy = 1.4
    if (e.key === "ArrowUp") move(-.16)
    if (e.key === "ArrowDown") move(.16)
    if (/^Arrow/.test(e.key)) e.preventDefault()
    if (e.key === "Enter") { e.preventDefault(); const i = S.pick(S.W / 2, S.H / 2); if (i >= 0) { trail = []; select(i % N, "", true) } }
  })
  // The frame around the whole window is for those who got here with Tab. After a finger, or a click and then a key, the browser would put it there too
  const tabbed = e => { if (e.type === "pointerdown" || e.key === "Tab") cv.classList.toggle("tabbed", e.key === "Tab") }
  addEventListener("keydown", tabbed, true); addEventListener("pointerdown", tabbed, true)
  let held = null
  const fingers = new Map()
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); held = { x: e.clientX, y: e.clientY, m: fingers.size > 1 ? 99 : 0, t: performance.now() }; cv.classList.add("drag"); if (mapped && fingers.size === 1) A.hold(e.clientX, e.clientY) })
  cv.addEventListener("pointermove", e => {
    if (held && fingers.has(e.pointerId)) {
      const old = fingers.get(e.pointerId)
      if (fingers.size === 2) {
        const o = [...fingers].find(([k]) => k !== e.pointerId)[1]
        move(Math.log(Math.max(1, Math.hypot(old[0] - o[0], old[1] - o[1])) / Math.max(1, Math.hypot(e.clientX - o[0], e.clientY - o[1])))); held.m = 99
      } else {
        const dx = e.clientX - held.x, dy = e.clientY - held.y
        held.m += Math.abs(dx) + Math.abs(dy)
        if (held.m > 6) tip.classList.remove("on") // what it's about moves away from under it
        const now = performance.now()
        if (mapped) A.drag(dx, dy, Math.max(8, now - held.t) / 1000, e.clientX, e.clientY)
        else { vy = -dx * .28; vp = dy * .22; yaw -= dx * .0045; pitch = clamp(pitch + dy * .0035, -1.35, 1.35) }
        held.x = e.clientX; held.y = e.clientY; held.t = now
      }
      fingers.set(e.pointerId, [e.clientX, e.clientY])
    } else if (e.pointerType === "mouse" && mapped) {
      const hit = A.pick(e.clientX, e.clientY), p = hit?.photo, s = hit?.spot
      A.aim[0] = (e.clientX / S.W - .5) * 1.3; A.aim[1] = (.5 - e.clientY / S.H) * .8
      cv.classList.toggle("on", !!hit)
      tip.classList.toggle("on", !!hit)
      if (hit) tell(e.clientX, e.clientY, p ? `<span class="where">${esc(Pic.where(p))}</span><span>${Pic.when(p)}</span>` : `<span class="where">${esc(s.name)}</span><span>${s.list.length} ${s.list.length === 1 ? "photo" : "photos"}, ${esc(s.when)}</span>`)
    } else if (e.pointerType === "mouse" && !focus) {
      hover = S.pick(e.clientX, e.clientY)
      cv.classList.toggle("on", hover >= 0)
      tip.classList.toggle("on", hover >= 0)
      if (hover >= 0) {
        const p = P[hover % N]
        tell(e.clientX, e.clientY, `<span class="where">${esc(Pic.where(p))}</span><span>${Pic.when(p)}</span>`)
      }
    }
  })
  cv.addEventListener("pointerup", e => {
    fingers.delete(e.pointerId)
    if (mapped) { const tap = held?.m < 6; A.release(performance.now() - (held?.t ?? 0) > 80); if (tap) choose(e.clientX, e.clientY) }
    else if (held && held.m < 6) { if (focus) leave(); else { const i = S.pick(e.clientX, e.clientY); if (i >= 0) { trail = []; select(i % N) } } }
    else if (held && performance.now() - held.t > 80) vy = vp = 0
    if (!fingers.size) { held = null; cv.classList.remove("drag") }
    else { const o = [...fingers.values()][0]; held = { x: o[0], y: o[1], m: 99, t: performance.now() } }
  })
  // After a tap a phone also sends a click to whatever is there by then, which would be the photo that just came forward
  cv.addEventListener("touchend", e => { if (e.cancelable) e.preventDefault() })
  cv.addEventListener("pointercancel", e => { fingers.delete(e.pointerId); if (!fingers.size) held = null; cv.classList.remove("drag"); if (mapped) A.release(true) })
  cv.addEventListener("pointerleave", () => { hover = -1; tip.classList.remove("on") })
  const zoom = e => { e.preventDefault(); if (focus) return; tip.classList.remove("on"); move(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -200, 200) * .0013) }
  // Not on the Map, where the page scrolls: the browser would have to ask here before every step
  const zooms = on => cv[on ? "addEventListener" : "removeEventListener"]("wheel", zoom, { passive: false })
  zooms(true)
  let width = innerWidth
  addEventListener("resize", () => {
    const far0 = reach, gap0 = gap, to = away(aim)
    S.resize(); measure(); reach = far(); space(behold())
    // Photos around you stay where they are. With all of the cloud in front of you, it stays as large as it was for the window, and the next one out of sight
    const at = d => S.on > N ? d + gap - gap0 : d * reach / far0
    if (to <= gap0 + CLOSE) aim = along(clamp(at(to), CLOSE, gap + CLOSE))
    dist = S.on > N ? at(dist) : Math.min(dist, gap + edge - 5)
    if (mapped) A.fit()
    if (innerWidth !== width) { width = innerWidth; if (focus && !Show.isOpen) select(focus.i) }
  })

  // ---------- each frame ----------

  let last = 0, trailOn = 0, lineOn = 0
  // A line in the cloud ahead of you, and the same one in the cloud behind you
  const both = (l, on, w) => [[l, ACCENT, on * (1 - into), w], ...S.on > N ? [[l, ACCENT, on, w, off]] : []]
  // On the way into the Timeline, into.js holds the cloud still and draws the photos itself.
  const Sky = window.Sky = {
    S, N, P, held: false,
    get free() { return !mapped && !focus && !leaving && !Show.isOpen }, get whole() { return S.on === N },
    get lined() { return lineAt && lineOn > .9 ? line : null }, get haze() { return haze() },
  }
  function frame(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000)
    last = now
    if (Sky.held) return requestAnimationFrame(frame)
    if (mapped) {
      if (leaving) A.shown = clamp(A.shown - dt / .28)
      else if (now - came > 250) A.shown = clamp(A.shown + dt)
      A.frame(now, dt)
      hinting()
      if (leaving && (still || !A.shown)) depart()
      return requestAnimationFrame(frame)
    }
    if (settled && now > settled) { settled = 0; lit.fill(1) }
    if (!held) {
      yaw += (vy + (still || hover >= 0 ? 0 : focus ? .015 : .045) * smooth((now - woke) / 1500)) * dt; pitch = clamp(pitch + vp * dt, -1.35, 1.35)
      vy *= Math.exp(-dt * 3); vp *= Math.exp(-dt * 4)
      if (Math.abs(vy) < .003) vy = 0
    }
    travel(dt)
    look()
    for (let i = 0; i < N; i++) {
      const g = goal.pos[i], k = still ? 1 : 1 - Math.exp(-dt * pace[i])
      for (let a = 0; a < 3; a++) pos[(i + N) * 3 + a] = (pos[i * 3 + a] = cur[i * 3 + a] += (g[a] - cur[i * 3 + a]) * k) + off[a]
      if (settled) lit[i] += (1 - lit[i]) * k
      alpha[i] = lit[i] * (1 - into); alpha[i + N] = lit[i]
      for (let j = i; j < 2 * N; j += N) {
        size[j] += (own(P[i]) + (j === hover ? .6 : 0) - size[j]) * (settled ? k : Math.min(1, dt * 12))
        dim[j] += ((focus ? .86 : 0) - dim[j]) * (still ? 1 : Math.min(1, dt * 6))
      }
    }
    for (let a = 0; a < 3; a++) bg[a] += (tint[a] - bg[a]) * (still ? 1 : dt * 3)
    lineOn += ((lineAt && !focus ? smooth((now - since - 500) / 900) : 0) - lineOn) * (still ? 1 : Math.min(1, dt * 5))
    trailOn += ((trail.length > 1 && !focus ? 1 : 0) - trailOn) * (still ? 1 : dt * 3)
    S.draw({
      bg, fog: haze(), sharpOff: !!focus,
      among: line ? both(line, lineOn, 3) : [],
      over: () => { const l = []; for (let k = 1; k < trail.length; k++) for (const t of [trail[k - 1], trail[k]]) l.push(...pos.subarray(t.p.i * 3, t.p.i * 3 + 3)); both(l, trailOn, 2).forEach(l => S.lines(...l)) },
    })
    if (!focus) {
      // Halfway into the cloud behind you, its names take over
      const next = into > .5, from = next ? Math.max(CLOSE, dist - gap) : dist, fade = (still ? 1 : clamp((now - since - 500) / 700)) * Math.abs(into * 2 - 1)
      Opens.universe.place(S, goal, labels, above, from, fade, still ? 1 : Math.min(1, dt * 7), next && off)
    }
    requestAnimationFrame(frame)
  }

  const wanted = p => "#" + p.id === location.hash || p.id === history.state?.near
  const query = new URLSearchParams(location.search), by = query.get("by") ?? cloud?.by, asked = P.findIndex(wanted), onMap = by === "map" && SITE.spots
  set(Object.keys(PULL).find(k => k.toLowerCase() === by) ?? "Likeness", false)
  if (onMap) { wish = "Map"; press("Map", true); unroll().catch(() => { }) }
  goal.pos.forEach((p, i) => p.forEach((v, a) => cur[i * 3 + a] = v * (still || cloud ? 1 : .05)))
  if (cloud) { dist = start(); P.forEach((p, i) => size[i] = size[i + N] = own(p)) }
  mid.splice(0, 3, ...goal.mid)
  if (cloud?.lined) {
    // The line and its names were already there. Measure the next cloud from this camera before
    // clamping the distance, or a tall phone starts closer and briefly sees both sets of photos.
    since = -1e4; lineOn = lineAt
    look(); space(behold()); aim = along(dist); changed = false
    Opens.universe.place(S, goal, labels, above, dist, 1, 1)
  }
  alpha.fill(0)
  // Nothing waits for the small copies of all photos. Until those are there, each has its own color (space.js)
  const t0 = performance.now(), here = still || cloud, rise = () => { const k = here ? 1 : clamp((performance.now() - t0) / 700); lit.fill(k); if (k < 1) requestAnimationFrame(rise) }
  if (onMap) visit(() => asked >= 0 && P[asked].s >= 0 ? A.pxOf(P[asked]) : A.find(history.state?.map, query.get("at")))
  else rise()
  S.load().then(() => {
    if (onMap) return
    // Until the closest photos are sharp as well
    if (woke > 0) { const seen = () => { woke = performance.now(); if (S.busy) requestAnimationFrame(seen); else there() }; requestAnimationFrame(() => requestAnimationFrame(seen)) }
    // You may have gone Back or chosen something else while the sheet was on its way.
    if (asked >= 0) setTimeout(() => { if (!focus && !mapped && wanted(P[asked])) select(asked) }, still ? 0 : 900)
  })
  requestAnimationFrame(frame)
})()
