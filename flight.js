// The way you choose on the front page comes out of its cloud: the photos fly to the very places they have on the next page. That page has
// been open behind all this since you got to the three ways in. When they've landed you see just what it looks like, so the change to it
// can't be seen (layout.js). Until then splash.js says where everything is, and this only adds to it.
//
// Where they land comes from the page itself. The Timeline's is all there, only without what's further down. Of the Universe and the
// Viewfinder, which draw the same photos as the front page, it's what lies over them, and Opens (space.js), which those pages go by too.
//
// A press can come while the three previews are still forming. Keep drawing them until the chosen page has its places, then start its
// flight at frame zero. Browsers without native page transitions can still land in the same arrangement.
window.Flight = (S, { P, own, D, M, roads, put, sx, sy, drawn, hunted }) => {
  const { card, pos, size, dim, alpha, gray } = S, N = P.length, num = parseFloat
  const land = t => 1 - (1 - smooth(t)) ** 2 // sets out gently, and comes to rest over a long while
  const bar = $(".bar"), marks = [$(".site", bar), $(".menu", bar), $(".motion")]
  const native = "CSSViewTransitionRule" in window
  let holds = location.protocol !== "file:" && !navigator.connection?.saveData
  const forget = () => { try { delete sessionStorage.cloud } catch { holds = false } }
  forget()

  // The site's name and Menu go to where they are on the page. What isn't there fades
  let moves = []
  const box = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const glide = (...to) => moves = marks.map((e, i) => { const a = box(e), b = to[i] && box(to[i]), is = !!b?.width; return { e, is, x: is && b.x - a.x, y: is && b.y - a.y } })
  // The rest of the cloud falls away behind those that come forward
  function fall(i, z) {
    const f = z / (.55 + hash(i, 14) * .4)
    for (let a = 0; a < 3; a++) pos[i * 3 + a] -= S.f[a] * D * 5 * f * f
    alpha[i] *= 1 - smooth(f)
  }
  // On its way from where a photo is to x, y, d, and to that size
  function near(i, t, [x, y, d], s) { const o = i * 3; pos[o] = mix(pos[o], x, t); pos[o + 1] = mix(pos[o + 1], y, t); pos[o + 2] = mix(pos[o + 2], d, t); size[i] *= (s / size[i]) ** t }

  // Its style attribute stays as it is: some of the page's rules go by that, and would have hundreds of others looked at again each time
  const fade = e => { const a = e.animate({ opacity: [0, 1] }, { duration: 1, fill: "both" }); a.pause(); return a }

  const Timeline = (() => {
    const LONG = 1, NEXT = .045, SPREAD = .2 // how long each photo flies, how much later the next one sets out, and the last one at the most
    const SEEN = "figure:not(.large>:not(.on))" // of the frames of one moment only the one in front (moment.js)
    let page = null, cut = false, doc = null, gutter = 0, seats = [], words = [], grounds = [], bend = null, shown = 0
    return {
      to: "timeline", lifts: true, thick: 3,
      open(html) {
        const d = new DOMParser().parseFromString(html, "text/html"), shut = (sessionStorage.folded ?? "").split(" "), most = 9 + innerWidth * innerHeight / 1e5
        // Only what fills the window. All the rows and maps further down would take a moment to find their places
        const many = l => l.querySelectorAll(SEEN).length || l.querySelector("template")?.content.querySelectorAll(SEEN).length || 0
        let n = 0
        cut = false
        for (const y of d.querySelectorAll(".year")) if (n > most) { y.remove(); cut = true } else if (!shut.includes(y.id)) for (const l of y.querySelectorAll(".leg")) if (n > most) { l.remove(); cut = true } else n += many(l)
        // Nor the stops of those trips in the menu, where they're folded away
        const has = new Set([...d.querySelectorAll(".leg")].map(l => l.dataset.k))
        for (const t of d.querySelectorAll(".trip")) if (!has.has(t.dataset.k)) t.querySelector("ol")?.remove()
        // Of the pictures only those you'll see (fresh). The browser would fetch many of the ones below as well
        for (const l of [d, ...[...d.querySelectorAll("template")].map(t => t.content)]) for (const m of l.querySelectorAll("figure img,img[loading=lazy]")) for (const a of ["src", "srcset"]) { m.dataset[a] = m.getAttribute(a) ?? ""; m.removeAttribute(a) }
        // The app's controls come with the page itself. And what this one notes down while it's in here isn't for the others
        for (const e of d.querySelectorAll('script[src^="/"],.dock')) e.remove()
        d.head.prepend(Object.assign(d.createElement("script"), { textContent: `Object.defineProperty(window,"sessionStorage",{value:{folded:${JSON.stringify(shut.join(" "))}}})` }))
        page?.remove()
        page = Object.assign(document.createElement("iframe"), { className: "nextpage", tabIndex: -1, inert: true, srcdoc: `<!doctype html>${d.documentElement.outerHTML}` })
        page.setAttribute("aria-hidden", "true")
        page.onload = () => this.fresh()
        document.body.append(page)
      },
      // Fetches what's in the window by now. Where a larger copy of a photo has come in since, for the cloud, the browser shows that one on
      // the page. So here, too
      fresh() {
        for (const m of page?.contentDocument?.images ?? []) {
          const { width, top } = m.getBoundingClientRect(), { src, srcset } = m.dataset
          if (!width || top > innerHeight) continue
          if (!src) { if (m.srcset) m.sizes = m.sizes; continue }
          delete m.dataset.src; m.loading = "eager"; m.fetchPriority = "high"; if (srcset) m.srcset = srcset
          m.src = src; m.decoding = "sync"; m.decode().catch(() => { })
        }
      },
      set() {
        const it = page?.contentDocument
        if (it?.readyState !== "complete" || it.URL === "about:blank" || it.fonts.status !== "loaded") return false
        const root = it.documentElement, $d = s => it.querySelector(s), css = (e, part) => it.defaultView.getComputedStyle(e, part), { roof, line } = drawn()
        const seen = [...it.querySelectorAll(SEEN)].map(f => ({ f, b: f.getBoundingClientRect(), m: f.querySelector("img"), i: SITE.photos.findIndex(p => p.id === f.id) })).filter(({ b }) => b.width && b.bottom > 0 && b.top < innerHeight)
        if (seen.some(s => s.i < 0) || cut && $d("main").getBoundingClientRect().bottom < innerHeight) return false
        if (seen.some(s => s.m.dataset?.src)) this.fresh()
        doc = it; gutter = innerWidth - root.clientWidth
        seats = seen.map(({ f, b, i, m }) => {
          // One that has rolled away comes back in at the top
          const a = S.rect(i)
          if (alpha[i] < .02 && a.y > roof - a.h) a.y = roof - a.h
          return { f, a, b, i, m, came: m.complete && m.naturalWidth ? 0 : null, on: alpha[i], dark: dim[i] }
        })
        // The last one sets out first. So they open up like a fan, and hardly ever lie over each other
        seats.forEach((s, j) => s.wait = (seats.length - 1 - j) * Math.min(NEXT, SPREAD / (seats.length - 1 || 1)))
        // Everything that isn't one of those photos or around one comes into view when they're almost there. grounds: what's around them,
        // and would hide the cloud
        words = []; grounds = []; shown = -1
        const sort = e => { for (const c of e.children) if (!seats.some(s => c.contains(s.f))) words.push(fade(c)); else if (!seats.some(s => c === s.f)) { const color = css(c).backgroundColor; if (color !== "rgba(0, 0, 0, 0)") grounds.push([c, color]); sort(c) } }
        sort(it.body)
        // The front page's line turns into the one of the page: down through the menu, or across the top of a phone
        const way = $d(".way"), at = way.firstElementChild.getBoundingClientRect(), wide = at.width > 0
        if (wide) {
          const p = $d(".way path"), low = way.getBoundingClientRect().bottom - num(css(way.firstElementChild).paddingBottom) * .75 - at.top
          let n = p.getTotalLength()
          while (n > 9 && p.getPointAtLength(n).y > low) n -= 4
          const path = Array.from({ length: M + 1 }, (_, j) => { const q = p.getPointAtLength(n * j / M); return [q.x + at.left, q.y + at.top] })
          bend = (X, Y, j, t) => [mix(X, path[j][0], t), mix(Y, path[j][1], t)]
          this.thick = num(css(p).strokeWidth)
        } else {
          const a = $d(".strip a"), over = css(a, "::before"), across = a.getBoundingClientRect().top + num(over.top) + num(over.height) / 2
          // Up, round the corner, and on to the right
          bend = (X, Y, j, t, z) => {
            const k = smooth(z / .35), y = mix(roof, across, k), q = 18 * k + .01, up = line - y - q, arc = q * Math.PI / 2, s = 1 - j / M, u = mix(s * (line - y), up + arc + s * (S.W - X - q), t)
            return u < up ? [X, line - u] : u < up + arc ? [X + q * (1 - Math.cos((u - up) / q)), y + q * (1 - Math.sin((u - up) / q))] : [X + q + u - up - arc, y]
          }
          this.thick = num(over.height)
        }
        glide($d(wide ? ".rail .site" : ".bar .site"), $d(".bar .menu"))
        this.begin()
        page.classList.add("on")
        return true
      },
      // Its scroll bar comes with the page itself, but has its room already
      begin() { doc.documentElement.classList.add("landing"); doc.documentElement.style.scrollbarGutter = gutter ? "stable" : "" },
      line: (X, Y, j, z) => bend(X, Y, j, land(z / LONG), z),
      covered: z => z >= .2 && seats.every(s => s.came != null && z >= s.came + .12),
      move(z) {
        const here = smooth(z / .2)
        for (let i = 0; i < N; i++) fall(i, z)
        for (const s of seats) {
          const { f, i, a, b, on, dark, wait } = s, t = land((z - wait) / LONG), w = a.w * (b.width / a.w) ** t, h = w * b.height / b.width, x = mix(a.x, b.x, t), y = mix(a.y, b.y, t)
          // The small copy flies in the cloud, right under the photo itself, which takes its place on the way
          put(pos, i * 3, sx(x + w / 2) / 2, sy(y + h / 2) / 2, D / 2)
          size[i] = Math.max(1, h - t) / card[i * 2 + 1] * (sy(0) - sy(1)) / 2; dim[i] = dark * (1 - here); alpha[i] = mix(on, 1, here)
          // Its place is known before its pixels arrive. Let the moving copy keep showing underneath until then.
          if (s.came == null && s.m.complete && s.m.naturalWidth) s.came = z
          f.style.opacity = s.came == null ? 0 : Math.min(here, smooth((z - s.came) / .12))
          // Closer than you can see, it goes onto the very pixels the page has for it
          s.there = Math.abs(x - b.x) + Math.abs(y - b.y) + Math.abs(w - b.width) < .4
          f.style.transform = s.there ? "none" : `translate(${x - b.x}px,${y - b.y}px) scale(${w / b.width})`
        }
        const w = smooth((z - .56) / .42)
        if (w !== shown) for (const a of words) a.currentTime = w
        shown = w
        for (const [e, color] of grounds) e.style.backgroundColor = `color-mix(in srgb,${color} ${w * 100}%,transparent)`
        return z >= .98 && seats.every(s => s.there) && (this.covered(z) || z >= MOST)
      },
      end() {
        doc.documentElement.classList.remove("landing"); doc.documentElement.style.scrollbarGutter = ""
        for (const { f } of seats) f.style.transform = f.style.opacity = ""
        for (const a of words) a.cancel()
        shown = -1
        for (const [e] of grounds) e.style.backgroundColor = ""
      },
      back() { if (doc) this.end(); page?.classList.remove("on"); doc = null },
    }
  })()

  // What the other two have over their photos. Their scripts come as well, so those pages don't have to wait for them
  const borrow = (html, kind, parts) => {
    const e = Object.assign(document.createElement("div"), { className: `${kind} over`, inert: true }), d = new DOMParser().parseFromString(html, "text/html")
    for (const s of d.querySelectorAll("script[src]")) fetch(s.getAttribute("src"), { priority: "low" }).catch(() => { })
    e.append(...d.querySelectorAll(parts))
    document.body.append(e)
    return e
  }
  const show = (words, z) => words.style.setProperty("--words", smooth((z - .6) / .42)), clear = words => { words?.classList.remove("on", "set"); words?.removeAttribute("style") }

  const Universe = (() => {
    const LONG = .95, SPREAD = .25, U = Opens.universe, hid = new Uint8Array(N)
    let words = null, cloud = null, above = 0
    const dist = () => U.far(S, above) * cloud.near
    return {
      to: "universe",
      open(html) { words?.remove(); words = borrow(html, "universe", ".bar"); $$("[data-pull]", words).forEach((b, i) => b.setAttribute("aria-pressed", !i)); cloud = U.fit(U.likeness(SITE.photos)) },
      set() {
        if (!words) return false
        for (let i = 0; i < N; i++) hid[i] = alpha[i] < .02
        words.classList.add("on")
        above = $(".bar", words).offsetHeight
        glide($(".site", words), $(".menu", words))
        return true
      },
      begin() { words.classList.remove("set") },
      // The camera comes round to where it is on that page, and the haze with it
      look(z) { U.look(S, cloud.mid, above, U.yaw - .35 * (1 - land(z / (LONG + SPREAD))), U.pitch, dist()) },
      fog: (from, z) => U.haze(dist()).map((v, k) => mix(from[k], v, smooth(z / .5))),
      move(z) {
        for (let i = 0; i < N; i++) {
          const t = land((z - hash(i, 15) * SPREAD) / LONG), c = cloud.pos[i % own], to = U.own(P[i])
          // One you couldn't see comes in from further out. With so few photos that each is there more than once, one of each stays
          if (hid[i]) { const k = 1.6 + hash(i, 16); for (let a = 0; a < 3; a++) pos[i * 3 + a] = c[a] * k; size[i] = to; alpha[i] = 0 }
          near(i, t, c, to)
          dim[i] *= 1 - t; alpha[i] = i < own ? mix(alpha[i], 1, t) : alpha[i] * (1 - t)
        }
        show(words, z)
        return z >= LONG + SPREAD
      },
      end() { words.classList.add("set") },
      back() { clear(words) },
    }
  })()

  const Viewfinder = (() => {
    const LONG = 1, V = [0, 0, 0], seats = new Map()
    let words = null, tile = null, wall = null, mid = -1, note = null, ends = [], tw = 0, now = 0, came = 0
    return {
      to: "viewfinder", lifts: true, thick: 3, sure: false,
      open(html) { words?.remove(); words = borrow(html, "viewfinder", ".bar,.reticle,.at,.hud"); words.append(tile = document.createElement("div")); tile.className = "t"; tile.append(document.createElement("div")) },
      // The small wall opens up into the large one of that page, around the photo the frame is on or on its way to
      set() {
        const { at, x: tx, y: ty, side } = hunted()
        mid = at(tx, ty) ?? -1
        if (!words || mid < 0) return false
        const [rows, cols] = Opens.grid(own), c = cols - 1 >> 1, r = Math.min(rows, own) >> 1, mod = (a, n) => ((a % n) + n) % n
        // The order they have there. Those around it stay where they are, and all others come around them at random
        const order = Array(own).fill(-1), rest = new Set(SITE.photos.keys()), cell = (x, y) => (mod(c + x, cols) * rows + mod(r + y, rows)) % own, A = Math.min(side, cols) - 1 >> 1, B = Math.min(side, rows) - 1 >> 1
        const keep = (x, y) => { const i = at(tx + x, ty + y); if (i !== undefined && order[cell(x, y)] < 0 && rest.delete(i % own)) order[cell(x, y)] = i % own }
        keep(0, 0)
        for (let x = -A; x <= A; x++) for (let y = -B; y <= B; y++) keep(x, y)
        const others = [...rest].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0])
        for (let k = 0; k < own; k++) if (order[k] < 0) order[k] = others.pop()[1]
        note = { mid: mid % own, order }
        const p = P[mid], ring = $(".reticle", words), im = new Image()
        Opens.tell(p, words); Opens.name(p, $(".at", words))
        const years = Opens.scale($(".hud", words), P); years.fit(); years.put(years.of(p))
        // That page's own copy of it flies along in front of the cloud's, as soon as it's here
        now = 0; came = Infinity; im.src = Opens.sharp(p); tile.style.opacity = 0; tile.firstChild.replaceChildren(im)
        im.decode().then(() => { if (tile.contains(im)) came = now }, () => { })
        words.classList.add("on")
        this.sure = false
        this.lay = () => {
          // Where each of them is there, and how large. With few photos, one is on that wall more than once, and here as well
          const { W, H } = S, [a, b] = (wall = Opens.viewfinder(W, H)).tile(p), large = wall.CW / 100 * wall.full(b), w = a * large, h = b * large, nx = Math.max(A, Math.ceil((W / 2 + 160) / wall.CW)), ny = Math.max(B, Math.ceil((H / 2 + 160) / wall.CH)), free = new Set(P.keys()), cells = []
          const sit = (i, x, y) => { const tall = wall.tile(P[i])[1], [X, Y, s, on] = wall.at(x, y, wall.full(tall), w, h); free.delete(i); seats.set(i, [X, Y, s * tall, 1 - on]) }
          seats.clear(); sit(mid, 0, 0)
          for (let x = -nx; x <= nx; x++) for (let y = -ny; y <= ny; y++) { const i = Math.abs(x) <= A && Math.abs(y) <= B ? at(tx + x, ty + y) : -1; if (free.has(i) && order[cell(x, y)] === i % own) sit(i, x, y); else if (x || y) cells.push([x, y]) }
          for (const [x, y] of cells) for (let i = order[cell(x, y)]; i < N; i += own) if (free.has(i)) { sit(i, x, y); break }
          tw = a; tile.firstChild.style.cssText = `width:${a}px;height:${b}px`; wall.real(im, a, b)
          // The front page's frame turns into the brackets around it. ends: each one's three points, the corner in the middle
          wall.frame(ring, w, h)
          this.thick = num(getComputedStyle(ring.children[0]).borderTopWidth)
          ends = [0, 1, 3, 2].map(n => { const b = ring.children[n].getBoundingClientRect(), m = this.thick / 2, l = n % 2 ? -1 : 1, u = n > 1 ? -1 : 1, X = l > 0 ? b.left + m : b.right - m, Y = u > 0 ? b.top + m : b.bottom - m; return [[X, Y + u * (b.height - m)], [X, Y], [X + l * (b.width - m), Y]] })
        }
        this.lay()
        glide($(".site", words), $(".menu", words))
        return true
      },
      begin() { words.classList.remove("set") },
      // Each quarter of the line is a corner: down one side to it, and along the other
      line(X, Y, j, z) {
        const n = M / 4, c = ends[Math.min(3, Math.floor(j / n))], k = j % n, [a, b, s] = k < n / 2 ? [c[0], c[1], k / (n / 2)] : [c[1], c[2], (k - n / 2) / (n / 2 - 1)], t = land(z / LONG)
        return [mix(X, mix(a[0], b[0], s), t), mix(Y, mix(a[1], b[1], s), t)]
      },
      move(z) {
        const t = land(z / LONG), px = sy(0) - sy(1)
        for (let i = 0; i < N; i++) {
          const q = seats.get(i)
          if (!q) { fall(i, z); continue }
          // The one in focus comes a little closer than the others, so it's never behind them
          const n = i === mid ? .98 : 1
          put(V, 0, sx(q[0]) * n, sy(q[1]) * n, D * n)
          near(i, t, V, q[2] * px / card[i * 2 + 1] * n)
          dim[i] = mix(dim[i], q[3], t); alpha[i] = mix(alpha[i], 1, t); gray[i] = i === mid ? 0 : t
        }
        const r = S.rect(mid), on = smooth((z - came) / .2)
        now = z; tile.style.opacity = on; wall.move(tile, r.x + r.w / 2, r.y + r.h / 2, r.w / tw)
        if (on === 1) alpha[mid] = 0
        this.sure = z > LONG * .84
        show(words, z)
        return z >= LONG + .03
      },
      note: () => note,
      // What has faded in keeps the smoother letters it had meanwhile. On an opaque strip they're not those of the page, so it's a new one
      end() { const e = $(".hud", words); e.replaceWith(e.cloneNode(true)); words.classList.add("set") },
      back() { clear(words); gray.fill(0) },
    }
  })()

  // ---------- from the press to the change ----------

  const TO = [Timeline, Universe, Viewfinder], MOST = 1.3, read = k => fetch(roads[k].href, { priority: "high" }).then(r => r.ok && !r.redirected ? r.text() : Promise.reject(new Error(r.status)))
  // k: the way you've chosen. gone: how long ago, in seconds. left: when it went to that page. back: everything returns to where it was
  // stale: the window has another size since the last was drawn
  let k = -1, way = null, gone = 0, left = 0, back = false, stale = false, wide = 0, coming = [], looked = 0, until = 0
  // One request and one preparation per page, shared by scrolling and clicking. An old request can't replace a page after Back.
  function prepare(n, open = true) {
    const job = coming[n] ??= { html: read(n) }
    if (!open) { job.html.catch(() => { }); return }
    if (job.started) return
    job.started = true
    job.html.then(html => {
      if (coming[n] !== job) return
      TO[n].open(html); job.open = true
    }).catch(() => { job.failed = true })
  }
  const tell = () => sessionStorage.cloud = JSON.stringify({ to: way.to, home: true, at: Date.now(), wide: innerWidth, high: innerHeight, ...way.note?.() })
  function leave() { left = performance.now(); location.href = roads[k].href }
  const ground = () => { way?.back(); way = null; bar.removeAttribute("style"); for (const { e } of moves.splice(0)) e.style.transform = e.style.opacity = ""; forget() }
  function reset() { ground(); k = -1; gone = left = until = 0; back = window.leaving = false }
  function turn() {
    if (k < 0 || back) return
    back = true
    if (left) { left = 0; way?.begin(); bar.style.visibility = ""; forget() }
  }
  addEventListener("keydown", e => { if (e.key === "Escape") { if (left) stop(); turn() } })
  window.navigation?.addEventListener("navigateerror", () => { if (left) turn() }) // stopped, or that page can't be had
  // On a phone that's turned on the way, everything has another place. Once it's all there, or when only the address bar comes or goes, the
  // page will have that size, too
  addEventListener("resize", () => {
    if (!way) return
    if (!left && innerWidth !== wide) { if (back) return reset(); ground(); return leave() }
    way.lay?.(); stale = true
    if (left) tell()
  })
  // Back here, everything is as it was. Those pages may not be, by then
  addEventListener("pageshow", e => { if (e.persisted) { reset(); coming = [] } })

  return {
    get waiting() { return !!until }, get flies() { return !!way }, get gone() { return gone }, get lifts() { return (until || !!way?.lifts) && !back }, get sure() { return !!way?.sure },
    // Whether the line of the one you've chosen goes along
    get lined() { return !way || !!way.line && !left },
    // The page's own photos have taken over from the sharp ones of the cloud
    get covered() { return way === Timeline && Timeline.covered(gone) },
    // From then on it only waits for the page, and there's nothing new to draw
    get rests() { return !!left && !!way && (way === Timeline || !S.busy && !stale) },
    // Fetch the long page first. Open the three while the previews form, before they're clickable.
    ready(forming) {
      if (!holds || !native || k >= 0) return
      if (!forming) { if (!coming[0]) prepare(0, false); return }
      if (!coming[0]?.started || !coming[1] || !coming[2]) TO.forEach((_, n) => prepare(n))
      const now = performance.now()
      if (coming[0].open && now - looked > 1000) { looked = now; Timeline.fresh() }
    },
    choose(n) {
      if (k >= 0) return
      k = n; gone = 0; window.leaving = true
      if (holds && !(window.visualViewport?.scale > 1.01)) { prepare(n); until = performance.now() + 1800 }
      // The photo the frame is on, for the Viewfinder: it opens on that one also when the page just changes (viewfinder.js)
      if (TO[n].to === "viewfinder") try { const { at, x, y } = hunted(), i = at(x, y); if (i !== undefined) sessionStorage.focus = JSON.stringify({ id: P[i].id, at: Date.now() }) } catch { }
      if (!until) leave()
    },
    // Each frame. The way you've chosen, or -1
    tick(dt, formed) {
      if (k < 0) return k
      if (until) {
        if (back) { reset(); return k }
        const job = coming[k]
        if (formed && job.open) try {
          if (TO[k].set()) { way = TO[k]; wide = innerWidth; until = 0; return k }
        } catch (e) { console.warn(e); TO[k].back(); job.failed = true }
        // A missing file or a slow connection must never trap someone here. Follow the link without throwing the previews offscreen.
        if (job.failed || performance.now() >= until) { until = 0; leave() }
        return k
      }
      if (!left) gone = Math.min(MOST, gone + (back ? -1.6 * dt : dt))
      if (gone <= 0 && back) reset()
      else if (left && performance.now() - left > 9000) turn()
      return k
    },
    look() { if (way?.look) way.look(gone); return !!way?.look },
    fog: v => way?.fog ? way.fog(v, gone) : v,
    line: (X, Y, j) => way.line ? way.line(X, Y, j, gone) : [X, Y],
    thick: w => way?.thick ? mix(w, way.thick, land(gone)) : w,
    // Where everything is by now. When it's all there, so is the page
    move() {
      if (!way) return
      const t = land(gone), done = way.move(gone)
      stale = false
      bar.style.setProperty("--words", smooth((gone - .6) / .42))
      for (const { e, x, y, is } of moves) if (is) e.style.transform = `translate(${x * t}px,${y * t}px)`; else e.style.opacity = 1 - smooth(gone / .25)
      if (!done || left || back) return
      way.end(); bar.style.visibility = "hidden"
      tell(); leave()
    },
  }
}
