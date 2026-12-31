// Until a photo has come, its place shows it out of focus, in its own colors. Then it comes into focus, as when you turn a lens. For that
// a page has all of its photos once more, at 16 by 12 dots, side by side on sheets (app/soft.mjs). A copy made from those lies right
// under the photo, which is marked, so that it doesn't show yet (style.css). Without the two, everything is as if they had never been there.
// first: the sheet with the first ones, in the page itself. rest: those with the others, if there are many. They're files. Unless you're
// looking at one of their photos, they wait until the first photo has come, so they hold nothing up. The page calls this before its first
// photo
function soft(first, ...rest) {
  if (location.protocol === "file:" || self !== top) return // straight from a folder everything's there at once. Within another page it's only being got ready
  const W = 16, H = 12, FIRST = 16, EACH = 32, LONG = 340, SOON = 1000
  const still = document.documentElement.classList.contains("still"), sheets = [first, ...rest].map(src => ({ src }))
  const waits = new Map(), come = new WeakSet(), met = new WeakSet(), picture = f => f.querySelector(":scope>a>img")

  // Whether this browser has had a photo before (layout.js). If it doesn't let a page keep anything, it could be any of them. Most don't say
  // which of its sizes a photo comes in until it's coming in. So this works it out as they do: the first one that's wide enough. Some also
  // take the one before it, if that's nearly as good. How wide the window is gets asked once: on a phone Chrome lays the whole page out
  // anew when it's asked after a change
  let wide = 0
  addEventListener("resize", () => wide = 0)
  const known = img => {
    if (!had) return true
    const all = img.srcset.split(", ").map(s => s.split(" ")).map(([s, w]) => [parseInt(w), had(s)])
    if (!all.some(x => x[1])) return false
    const [, , n, px] = img.sizes.split(", ").map(s => /^(\(.+\) )?([\d.]+)(px)?/.exec(s)).find(m => m && (!m[1] || matchMedia(m[1]).matches)) ?? [], want = n * (px ? 1 : (wide ||= innerWidth) / 100) * devicePixelRatio
    const k = Math.max(0, all.findIndex(([w], i) => w >= want || i === all.length - 1))
    return all[k][1] || k > 0 && want ** 2 <= all[k - 1][0] * all[k][0] && all[k - 1][1]
  }

  let there = false // the first photo
  document.addEventListener("load", e => {
    const img = e.target
    if (img.tagName !== "IMG" || !img.currentSrc.includes("photos/")) return
    come.add(img)
    const w = waits.get(img.closest("figure"))
    if (w?.img === img) arrive(w)
    else if (img.dataset.soft === "") clear({ img, copy: img.parentNode.querySelector(":scope>canvas") }) // its place was made from one that waited
    if (!there) { there = true; for (const s of sheets) if (s.wanted) bring(s) }
    others()
  }, true)
  document.addEventListener("error", e => { come.add(e.target); const w = waits.get(e.target.closest("figure")); if (w?.img === e.target) { clear(leave(w)); others() } }, true)

  // It's there. If you've been looking at it out of focus, it comes into focus. That never takes longer than the wait did, and one that
  // comes at once is simply there. So is one that nobody sees just now. Those that come together have their turn together, with every
  // question before the first change: else the page would have to be worked out again for each of them
  let ready = []
  const clear = ({ copy, img }) => { copy?.remove(); delete img.dataset.soft }
  function arrive(w) {
    leave(w)
    if (!w.copy || document.hidden) return clear(w)
    // It mustn't be drawn a moment later than the copy goes: you'd see the plain color once more. decode() would do that too, but then
    // Chrome keeps it at its full size and draws it a little differently from then on
    w.img.decoding = "sync"; setTimeout(() => w.img.decoding = "async", 2000)
    if (ready.push([w, still || !w.seen ? 0 : Math.min(LONG, performance.now() - Math.max(w.seen, w.made))]) === 1) requestAnimationFrame(focus)
  }
  function focus() {
    const l = ready.map(([w, long]) => [w, long > 90 && w.copy.checkVisibility?.({ visibilityProperty: true }) !== false && long, w.wide / 25 / Math.min(1, w.r)]); ready = []
    for (const [w, long, r] of l) {
      if (!long) { clear(w); continue }
      w.img.dataset.soft = "in"
      const a = w.img.animate([{ opacity: 0, filter: `blur(${r}px)` }, { opacity: 1, filter: `blur(${r * .75}px)`, offset: .25 }, { opacity: 1, filter: "blur(0px)" }], { duration: long, easing: "cubic-bezier(.2,.6,.35,1)", fill: "forwards" })
      a.onfinish = () => { clear(w); a.cancel() }
    }
  }

  // Between the dots it's a smooth curve, so nobody can make them out. For each dot of a copy: which four it's made of (at), and how much of
  // each (of). K: how many there are for one of a sheet. In a small place two will do
  function curve(n, K) {
    const at = new Uint8Array(n * K * 4), of = new Float32Array(n * K * 4)
    for (let i = 0; i < n * K; i++) {
      const x = (i + .5) / K - .5, k = Math.floor(x), t = x - k;
      [(1 - t) ** 3, 3 * t ** 3 - 6 * t * t + 4, 1 + 3 * t + 3 * t * t - 3 * t ** 3, t ** 3].forEach((v, j) => { const q = k - 1 + j; at[i * 4 + j] = q < 0 ? -1 - q : q < n ? q : 2 * n - 1 - q; of[i * 4 + j] = v / 6 })
    }
    return [at, of]
  }
  const [small, large] = [2, 4].map(K => [W * K, H * K, new Float32Array(W * K * H), ...curve(W, K), ...curve(H, K)])
  // d: the dots of a sheet, w: how many are in a row of it. An upright photo lies on its side there. color: what it is on average, and
  // exactly that is what its copy gets
  function draw({ d, w }, i, up, color, [L, S, rows, ax, ox, ay, oy]) {
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), px = g.createImageData(c.width = up ? S : L, c.height = up ? L : S), out = px.data.fill(255), from = (Math.floor(i * W / w) * H * w + i * W % w) * 4
    for (let k = 0; k < 3; k++) {
      let n = 0
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) n += d[from + (y * w + x) * 4 + k]
      const more = (color >> 16 - 8 * k & 255) - n / W / H, right = (up ? S : 1) * 4, down = (up ? 1 : L) * 4
      for (let y = 0; y < H; y++) for (let x = 0, j = 0, l = from + y * w * 4 + k; x < L; x++, j += 4) rows[y * L + x] = d[l + ax[j] * 4] * ox[j] + d[l + ax[j + 1] * 4] * ox[j + 1] + d[l + ax[j + 2] * 4] * ox[j + 2] + d[l + ax[j + 3] * 4] * ox[j + 3] + more
      for (let y = 0, j = 0; y < S; y++, j += 4) for (let x = 0, o = y * down + k, [p, q, r, s] = [0, 1, 2, 3].map(m => ay[j + m] * L); x < L; x++, o += right) out[o] = rows[p + x] * oy[j] + rows[q + x] * oy[j + 1] + rows[r + x] * oy[j + 2] + rows[s + x] * oy[j + 3]
    }
    g.putImageData(px, 0, 0)
    return c
  }

  function bring(sheet) {
    if (sheet.img || sheet.off) return
    const img = sheet.img = new Image()
    // It doesn't come, or it can't be read. Then its photos come as they always did. If that's so with the first one, it is with all
    const off = img.onerror = () => { for (const s of sheet === sheets[0] ? sheets : [sheet]) s.off = true; for (const w of waits.values()) if (!w.copy && w.sheet.off) delete w.img.dataset.soft }
    if (sheet.wanted) img.fetchPriority = "high"
    img.onload = () => {
      const { width, height } = img, c = Object.assign(document.createElement("canvas"), { width, height: height + 1 }), g = c.getContext("2d", { willReadFrequently: true })
      g.fillStyle = "#4080c0"; g.fillRect(0, height, width, 1); g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, width, height + 1).data
      // A browser that hides what it is gives other colors than there are
      if ([64, 128, 192].some((v, k) => Math.abs(d[width * height * 4 + k] - v) > 3)) return off()
      Object.assign(sheet, { d, w: width })
      for (const w of waits.values()) if (w.near && w.sheet === sheet) soon(w)
    }
    img.src = sheet.src
  }
  bring(sheets[0])
  // Which sheet a photo is on, and where there. by: or the one so many further on
  const on = (f, by = 0) => { const i = parseInt(f.style.getPropertyValue("--i")) + by, k = rest.length ? i - FIRST : -1; return k < 0 ? [sheets[0], i] : [sheets[1 + Math.floor(k / EACH)], k % EACH] }
  // The address may say where on the page you're going. Or it's known from where you come from: a trip (layout.js) or the picture frame
  // (wall.js). Then what's needed there is on its way before you are
  let framed; try { framed = JSON.parse(sessionStorage.fromFrame ?? "null")?.id } catch { }
  const goal = rest.length && (location.hash.slice(1) || rose?.to || framed), scout = new MutationObserver(() => {
    const f = document.getElementById(goal), to = f?.matches("figure") ? f : f?.querySelector("figure")
    if (to) { scout.disconnect(); for (const by of [-8, 0, 24]) { const [sheet] = on(to, by); if (sheet) { sheet.wanted = true; bring(sheet) } } }
  })
  if (goal) { scout.observe(document, { childList: true, subtree: true }); addEventListener("load", () => scout.disconnect()) }
  // Once everything you see is there, all of them come. So wherever you go from here, the copies are too
  const others = () => { if (document.readyState === "complete" && ![...waits.values()].some(w => w.seen)) sheets.forEach(bring) }
  addEventListener("load", others)

  // A copy is made for what you see and for what's a little further. What you see first doesn't wait. The others are made a few at a time, so
  // the page moves as evenly as ever. While you fly past faster than it can follow, they keep their plain color
  const next = new Set()
  let turn = 0, y = 0, at = 0, fast = 0
  addEventListener("scroll", () => { const now = performance.now(), long = now - at, to = scrollY; fast = Math.max(0, Math.min(4, fast + (long > 28 && Math.abs(to - y) / innerHeight > long / 250 ? 1 : -1))); y = to; at = now }, { passive: true })
  const soon = w => { if (w.first || !w.sheet.d) show(w); else if (w.near) { next.add(w); turn ||= requestAnimationFrame(some) } }
  function some() {
    const now = performance.now(), end = now + (now > at + 100 ? 9 : 3)
    if (fast < 2 || now > at + 60) for (const w of [...next].sort((a, b) => !!b.seen - !!a.seen)) { if (performance.now() > end) break; next.delete(w); show(w) }
    turn = next.size && requestAnimationFrame(some)
  }
  const near = new IntersectionObserver(l => { for (const e of l) { const w = waits.get(e.target); if (!w) continue; w.wide = e.boundingClientRect.width; if (w.near = e.isIntersecting) { view.observe(w.f); soon(w) } else { view.unobserve(w.f); w.seen = 0 } } }, { rootMargin: "150% 100%", scrollMargin: "0px 100%" }) // beside it too: that's where a finger can swipe to
  // From when on you see its place
  const view = new IntersectionObserver(l => { for (const e of l) { const w = waits.get(e.target); if (!w) continue; w.wide = e.boundingClientRect.width; w.seen = e.isIntersecting ? e.time : 0; clearTimeout(w.timer); w.timer = 0; if (w.seen && !w.copy) soon(w) } })
  // Another picture takes its place, before this one has come. Then it's as if there had never been a copy. On All it can also turn out that
  // it's needed in another size
  const other = new MutationObserver(l => { for (const { attributeName: k, target } of l) { const w = waits.get(target.closest("figure")); if (!w) continue; if (k === "sizes") w.had = null; else if (k || picture(w.f) !== w.img) clear(leave(w)) } })
  function leave(w) { waits.delete(w.f); next.delete(w); near.unobserve(w.f); view.unobserve(w.f); clearTimeout(w.timer); return w }

  function show(w) {
    if (w.copy || !w.near || !waits.has(w.f)) return
    const { f, img, sheet, seen } = w
    if (img.complete && img.naturalWidth) return clear(leave(w)) // it's there, and only hasn't said so yet
    // One you've had before gets a copy only if it still isn't there after a moment
    if (w.had ??= known(img)) { if (seen) w.timer ||= setTimeout(() => { w.had = false; show(w) }, SOON); return }
    if (sheet.off || seen && img.naturalWidth && !("soft" in img.dataset)) return // you see it coming already
    img.dataset.soft = "" // now you don't. Else you'd see its first rows, and then the copy
    if (!sheet.d) { sheet.wanted = true; if (there || seen) bring(sheet); return }
    w.copy = draw(sheet, w.i, w.r < 1, parseInt(f.style.getPropertyValue("--c").trim().slice(1), 16), w.wide < 200 ? small : large); w.made = performance.now()
    img.before(w.copy)
    if (seen && !still) w.copy.animate([{ opacity: 0 }, { opacity: 1 }], 200) // you've seen the plain color
  }

  // The page is still coming in. Before each time it's drawn, the new places you see have their turn. Where those are can be asked now,
  // since the browser is about to work it out in any case. The others wait until these are drawn, and then it's a few at a time
  const figures = document.getElementsByTagName("figure")
  let n = 0
  function meet(f) {
    met.add(f)
    const img = picture(f), [sheet, i] = on(f)
    if (!img || !(i >= 0) || !sheet || come.has(img) || img.complete && img.naturalWidth) return
    const w = { f, img, sheet, i, r: +f.style.getPropertyValue("--r"), near: false, seen: 0 }
    waits.set(f, w); near.observe(f); other.observe(f, { subtree: true, childList: true, attributeFilter: ["src", "srcset", "sizes"] })
    return w
  }
  ;(function look() {
    const end = performance.now() + 4
    let more = document.readyState === "loading"
    if (!document.documentElement.classList.contains("hanging")) { // wall.js puts all of them up at once
      if (n !== figures.length) {
        const tall = innerHeight, here = []
        let below = 0
        n = figures.length
        for (const f of figures) if (!met.has(f)) {
          const { top, bottom, width } = f.getBoundingClientRect()
          if (width && top >= tall && ++below > 26) break // a block on All has that many at most, and they needn't be in order
          if (width && top < tall && bottom > 0) here.push([meet(f), width])
        }
        for (const [w, width] of here) if (w) { w.near = w.first = true; w.wide = width; view.observe(w.f); show(w) }
      }
      for (const f of figures) if (!met.has(f)) { if (performance.now() > end) { more = true; break } meet(f) }
    }
    if (more) requestAnimationFrame(look)
  })()
}
