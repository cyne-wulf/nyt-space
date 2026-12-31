// Between the Timeline and the other two ways to look, the Universe and the Viewfinder, the photos move. Out of the Timeline, by its menu,
// there are three ways to do that (lift.js, pullback.js, alongline.js), and each time one of them is chosen at random (choose). From those
// two pages Timeline in the menu leads into the cloud the Timeline begins as for whoever is inside the site (fly.html, straight.js), and
// their photos become that cloud (into.js). This file is the ground all of them stand on, so a way only has to move things:
//
//   which links are such a move, and when it can't be one (free): in Edit mode, with less motion, in a browser that can't hand a page over
//   unseen, in a hidden tab, with a photo open, on the Universe's Map, in the cloud the Timeline begins as. Then the link is a link
//   what a way needs, fetched and drawn before anything moves (READY). If that isn't there right after the press, the page just changes
//   the clock: each frame a way is told how far along it is, and nothing else runs it
//   the change of pages itself, which nobody sees (cloud, layout.js), and Back, which finds everything as it was (undo)
//
// site.js asks for this file when somebody is about to go, and this one asks for the way: the one that's chosen, or the one into the cloud.
// A way out of the Timeline is { out }, and the one into the cloud { into }. Each of those is
//   needs         what of READY it wants, by name
//   can(G)        whether it can right now, if that's ever in doubt
//   set(G, to, got)   puts everything in place and moves nothing yet. got: what it needed, by name. Gives back
//     { long, at(z), begin(from), end(), told, href }   how many seconds it takes, where everything is z seconds in, what's given to the
//     browser beforehand (from: when it starts, on the page's own clock), what's left to do at the end, and what the next page should know
const BUILD = new URL(import.meta.url).search
export const WAYS = ["lift", "pullback", "alongline"]
// Which way it is this time: never the one you've just seen, and either of the other two as often as the other. before: the ones before,
// the last of them last
export const choose = (before = [], random = Math.random()) => {
  const of = WAYS.filter(w => w !== before.at(-1))
  return of[Math.max(0, Math.min(of.length - 1, Math.floor(random * of.length)))]
}
// How long after the press what's needed may take to be there, and everything to be in place. Later than that the page just changes. MOST:
// by when the other page is asked for at the latest. A way that set out late goes a little faster for that, so it's there within 1.6 seconds
export const WAIT = 300, SET = 150, MOST = 1200
// The page that is the way into the Timeline (FLY in build.mjs): the Timeline's own, beginning as a cloud
export const FLY = "fly"
const KINDS = ["timeline", "universe", "viewfinder"], SEEN = "figure:not(.large>:not(.on))" // of the frames of one moment only the one in front (moment.js)

// Read each visible piece of the Timeline once, whether a heading, a photo or a group without photos.
// Skip whole years and shoots outside the window. Some wrappers have no box of their own (display: contents).
function visible(main, high) {
  const list = []
  function visit(parent) {
    for (const e of parent.children) {
      if (e.matches("template,script")) continue
      const b = e.getBoundingClientRect()
      if (b.height && (b.bottom <= 0 || b.top >= high)) continue
      if (!e.matches("figure") && e.querySelector("figure")) visit(e)
      else if (b.height && b.bottom > 0 && b.top < high) list.push({ e, b })
    }
  }
  visit(main)
  return list
}

// The pose needs today's layout, including image dimensions, but none of the editor's unused
// templates or the actual gallery images. The visible cards use the shared sheet.
function trimPose(d) {
  for (const s of d.querySelectorAll("script:not([src])")) {
    if (/^window\.(?:curation|VIEW)=/.test(s.textContent)) s.remove()
    const turn = /^turn\((\d+),window\.previewTurn\)/.exec(s.textContent)
    if (turn) {
      let more = s.previousElementSibling
      for (let i = 0; i < Number(turn[1]); i++) more = more?.previousElementSibling
      if (more?.matches("template")) more.remove()
    }
  }
  for (const part of [d, ...Array.from(d.querySelectorAll("template"), t => t.content)]) {
    for (const img of part.querySelectorAll("img,source")) {
      img.removeAttribute("src"); img.removeAttribute("srcset"); img.removeAttribute("alt")
    }
  }
}

let begun = false
export function between() {
  const root = document.documentElement, here = KINDS.find(k => root.classList.contains(k))
  if (begun || !here) return
  begun = true
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)]
  const el = (tag, name = "", into) => { const e = Object.assign(document.createElement(tag), { className: name }); into?.append(e); return e }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = t => (t = clamp(t), t * t * (3 - 2 * t))
  const frames = n => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f() })
  const kept = { get(k) { try { return JSON.parse(sessionStorage[k] ?? "null") } catch { return null } }, set(k, v) { try { if (v == null) delete sessionStorage[k]; else sessionStorage[k] = JSON.stringify(v) } catch { } } }
  const sheet = document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `between.css${BUILD}` }))
  const styled = new Promise(ok => { sheet.onload = sheet.onerror = ok })

  // ---------- which way ----------

  // To try one by itself, on a copy of the app: ?way=lift, ?way=pullback or ?way=alongline in the address of one of the three pages. That
  // tab keeps to it until ?way= says something else. Nothing on the site leads to such an address
  const asked = new URLSearchParams(location.search).get("way")
  if (asked !== null) kept.set("way", WAYS.includes(asked) ? asked : null)
  let picked = null
  const out = here === "timeline", pick = () => picked ??= !out ? "into" : kept.get("way") ?? choose(kept.get("ways") ?? [])
  const ways = {}, way = name => ways[name] ??= import(`./${name}.js${BUILD}`).catch(e => { delete ways[name]; throw e })

  // ---------- when it can be ----------

  const holds = "CSSViewTransitionRule" in window && location.protocol !== "file:" && !navigator.connection?.saveData
  const free = () => holds && !document.hidden && !root.matches(".tools,.still,.ahead") && !window.Show?.isOpen && !(window.visualViewport?.scale > 1.01)
    && (here === "timeline" || !!(here === "universe" ? window.Sky : window.Wall)?.free)

  // ---------- what a way may need ----------

  const got = new Map()
  function once(k, make) {
    if (!got.has(k)) {
      const p = Promise.resolve().then(make)
      got.set(k, p)
      p.catch(() => { if (got.get(k) === p) got.delete(k) })
    }
    return got.get(k)
  }
  const script = f => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: `${f}.js${BUILD}`, onload: ok, onerror: () => no(new Error(`${f}.js didn't load`)) })))
  // A page as it's written, taken apart. The app's controls come with the page itself. And what a page notes down while it's in here isn't
  // for the others: it finds what it's told instead
  const parsed = (html, told) => {
    const d = new DOMParser().parseFromString(html, "text/html")
    for (const e of d.querySelectorAll('script[src^="/"],.dock')) e.remove()
    trimPose(d)
    d.head.prepend(Object.assign(d.createElement("script"), { textContent: `Object.defineProperty(window,"sessionStorage",{value:${JSON.stringify(told).replaceAll("<", "\\u003c")}})` }))
    d.head.append(Object.assign(d.createElement("link"), { rel: "stylesheet", href: `between.css${BUILD}` }))
    return d
  }
  const inside = (d, name) => { const f = Object.assign(el("iframe", `nextpage ${name}`), { tabIndex: -1, inert: true, srcdoc: `<!doctype html>${d.documentElement.outerHTML}` }); f.setAttribute("aria-hidden", "true"); return f }

  // Don't keep a decoded sheet for the lifetime of a Timeline just because the menu was opened.
  function releaseTiles() {
    got.get("tiles")?.then(({ pixels }) => pixels.close?.(), () => { })
    got.delete("tiles")
  }
  const READY = {
    // The list of all photos, and what draws them in space
    tools: () => once("tools", () => Promise.all([window.SITE?.photos || script("photos"), window.Space || script("space")])),
    html: to => once(`html ${to}`, () => fetch(`${to}.html`).then(r => r.ok && !r.redirected ? r.text() : Promise.reject(new Error(r.status)))),
    // The wall and the cloud use the same sheet. On Android, passing an image element to WebGL can make the
    // browser convert all its pixels during the tap. Prepare the bitmap while the menu opens instead.
    tiles: () => once("tiles", async () => {
      await READY.tools()
      const src = SITE.sheet.src, im = new Image()
      im.src = src
      await im.decode()
      const bitmap = window.createImageBitmap && await createImageBitmap(im).catch(() => null)
      return { src, pixels: bitmap || im }
    }),
    // A canvas for the cloud, over the page or behind it. It's made when you're likely to go, since a phone has little room for such things
    stage: () => once("stage", async () => {
      await READY.tools()
      const box = el("div", "between"), canvas = el("canvas", "", box), near = el("div", "near", box)
      box.setAttribute("aria-hidden", "true")
      root.append(box)
      // If the graphics card takes it away, it's just not there any more (space.js would load the page again)
      const life = new AbortController()
      canvas.addEventListener("webglcontextlost", e => { e.stopImmediatePropagation(); box.remove(); if (!life.signal.aborted) got.delete("stage") })
      const S = Space(canvas, near, { signal: life.signal })
      if (!S) { box.remove(); throw new Error("no canvas") }
      await S.load(undefined, got.get("tiles"))
      return { box, canvas, near, S, dispose() { box.remove(); life.abort() } }
    }),
    // One random photo in focus on the Viewfinder. Start it alongside that page's text.
    middle: () => once("middle", async () => {
      await READY.tools()
      const mid = Math.floor(Math.random() * SITE.photos.length), photo = new Image()
      photo.alt = ""
      photo.src = Opens.sharp(SITE.photos[mid])
      await photo.decode()
      return { mid, photo }
    }),
    // The way into the Timeline itself, over this page and as good as out of sight: its cloud as it begins, drawn once, which says where
    // each of its photos is in that picture (is, straight.js). It's the page as the app wrote it, but for the lines that begin it: in here
    // it would hand over to the Timeline at once, so it's told to stand still instead (pose). As tall as the window gets once a phone's
    // address bar is gone, since that's how tall the cloud is drawn there
    cloud: () => once("cloud", async () => {
      const tiles = READY.tiles()
      const d = parsed(await READY.html(FLY), {}), first = [...d.body.querySelectorAll("script:not([src])")].find(s => /\bAHEAD\b/.test(s.textContent)), asks = /document\.write\('([^']*)'\)/.exec(first?.textContent ?? "")?.[1]
      if (!asks) throw new Error("no way into the Timeline on that page")
      d.documentElement.classList.add("ahead", "aloft", "familiar")
      first.textContent = "window.AHEAD={inside:true,pose:true}"
      first.insertAdjacentHTML("afterend", asks.replaceAll("<\\/", "</"))
      const frame = inside(d, "between-cloud"), wide = innerWidth, high = innerHeight
      frame.tiles = tiles
      const loaded = new Promise((ok, no) => { frame.onload = ok; frame.onerror = no })
      root.append(frame)
      await loaded
      const w = frame.contentWindow
      for (const until = performance.now() + 8000; !w.AHEAD?.is;) { if (performance.now() > until || !frame.isConnected || !w.AHEAD) { frame.remove(); throw new Error("the cloud took too long") } await new Promise(ok => setTimeout(ok, 30)) }
      delete frame.tiles
      await frames(2)
      return { frame, w, it: frame.contentDocument, wide, high, get is() { return w.AHEAD.is } }
    }),
  }
  // In a window of another size it's another cloud
  addEventListener("resize", () => { const c = got.get("cloud"); c?.then(p => { if (going || got.get("cloud") !== c || p.wide === innerWidth && Math.abs(p.high - innerHeight) < 120) return; got.delete("cloud"); p.frame.remove() }, () => { }) })

  // ---------- what the ways share ----------

  let index = null, undo = [], moving = false, going = false, rules = null
  const G = {
    here, root, $, $$, el, frames, kept, visible, SEEN, BUILD,
    land: t => 1 - (1 - smooth(t)) ** 2, // sets out gently, and comes to rest over a long while
    // Whatever a way changes on this page it takes back here, so that whoever comes Back finds everything as it was
    undo: f => { undo.push(f) },
    // The photos of a page that are in the window, each with its number in the list of all of them (i) and where it is (b)
    seats(doc = document) {
      index ??= new Map(SITE.photos.map((p, i) => [p.id, i]))
      return visible($("main", doc), innerHeight).filter(({ e, b }) => e.matches(SEEN) && b.width > 1 && b.height > 1 && b.right > 0 && b.left < innerWidth)
        .map(({ e: f, b }) => ({ f, b, m: $("img", f), i: index.get(f.id) })).filter(({ i, m }) => i !== undefined && m)
    },
    // The Viewfinder's wall, in a new order around its chosen photo. It either comes with the tiles
    // along the line or is held separately as the Timeline pulls away.
    wall(wall, fw, fh, mid, photo) {
      const { photos: P, sheet: SHEET } = SITE, N = P.length, W = innerWidth, H = innerHeight, mod = (a, n) => ((a % n) + n) % n
      const deal = P.map((_, i) => i)
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deal[i], deal[j]] = [deal[j], deal[i]] }
      const [ROWS, COLS] = Opens.grid(N), who = (c, r) => deal[(mod(c, COLS) * ROWS + mod(r, ROWS)) % N], k = deal.indexOf(mid), c0 = Math.floor(k / ROWS), r0 = k % ROWS
      const field = el("div", "between-field", root), places = [], nx = Math.ceil(W / wall.CW / 2) + 2, ny = Math.ceil(H / wall.CH / 2) + 2
      undo.push(() => field.remove())
      for (let x = -nx; x <= nx; x++) for (let y = -ny; y <= ny; y++) {
        const i = who(c0 + x, r0 + y), [w, h] = wall.tile(P[i]), [X, Y, s, o] = wall.at(x, y, wall.full(h), fw, fh), t = 82 / SHEET.tile
        if ((!x && !y && !photo) || X < -160 || X > W + 160 || Y < -160 || Y > H + 160) continue
        const e = el("div", x || y ? "t far" : "t", field), thumb = el("div", "", e)
        e.style.opacity = o.toFixed(3)
        thumb.style.width = w + "px"; thumb.style.height = h + "px"
        if (!x && !y) { wall.real(photo, w, h); thumb.append(photo) }
        else thumb.style.background = `${P[i].c} url(${SHEET.src}) ${-(i % SHEET.cols) * 82}px ${-Math.floor(i / SHEET.cols) * 82}px/${SHEET.w * t}px ${SHEET.h * t}px`
        if (photo) places.push({ e, X, Y, s })
        else wall.move(e, X, Y, s)
      }
      return { field, deal, places }
    },
    // What the other two pages have over their photos, to lie over this one (as in flight.js). Their scripts come too, so those pages
    // don't have to wait for them
    borrow(html, kind, parts, into = root) {
      const e = el("div", `${kind} drawer space over between-words`), d = new DOMParser().parseFromString(html, "text/html")
      const loaded = new Set([...document.scripts].map(s => s.src))
      for (const s of d.querySelectorAll("script[src]:not([src^='/'])")) {
        const src = new URL(s.getAttribute("src"), document.baseURI).href
        if (!loaded.has(src)) fetch(src, { priority: "low" }).catch(() => { })
      }
      e.inert = true
      e.append(...d.querySelectorAll(parts))
      into.append(e)
      undo.push(() => e.remove())
      return e
    },
    // How far along it is, in seconds. A way that's told by somebody else when to draw asks for it there
    z: () => 0,
  }

  // ---------- from the press to the other page ----------

  // Nothing you do on the way is for this page any more
  for (const on of ["keydown", "wheel", "pointerdown", "touchstart", "touchmove", "click"]) addEventListener(on, e => { if (moving) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault() } }, { capture: true, passive: false })
  // Back here, everything is as it was
  function restore(leaving = false) {
    if (!leaving && rules) { rules.remove(); rules = null }
    for (const f of undo.splice(0).reverse()) try { f() } catch (e) { console.warn(e) }
    got.delete("middle")
    releaseTiles()
    if (got.has("stage")) { got.get("stage").then(p => p.dispose(), () => { }); got.delete("stage") }
    if (got.has("cloud")) { got.get("cloud").then(p => p?.frame.remove(), () => { }); got.delete("cloud") }
    root.classList.remove("crossing")
    moving = going = false; picked = null; G.z = () => 0
  }
  addEventListener("pagehide", releaseTiles)
  addEventListener("pageshow", e => { if (e.persisted) restore() })
  addEventListener("menuclose", () => { if (!going) restore() })
  window.navigation?.addEventListener("navigateerror", () => { if (moving || rules) restore() }) // that page can't be had

  // It's there before you press: when the menu opens or the pointer is on its way
  const targets = out ? ["universe", "viewfinder"] : [FLY], halves = w => out ? w.out : w.into
  async function needed(move, to) {
    const needs = typeof move.needs === "function" ? move.needs(G, to) : move.needs
    const [, ...l] = await Promise.all([styled, ...needs.map(n => READY[n](to))])
    if (!out) releaseTiles() // both canvases have the sheet now
    return Object.fromEntries(needs.map((n, i) => [n, l[i]]))
  }
  const link = k => `.foot a[href="${k}.html"]`
  function warm(event) {
    if (going || !free()) return
    const to = out ? targets.find(k => event ? event.target.closest?.(link(k)) : $(`${link(k)}:hover,${link(k)}:focus`)) : FLY
    if (event && event.type !== "menu" && !to) return
    if (to) READY.html(to).catch(() => { })
    way(pick()).then(w => {
      const move = halves(w)
      if (!picked || going || !free() || move.can?.(G) === false) return
      // Opening the drawer only prepares what both links share. Fetch the destination only for its own link.
      if (to) needed(move, to).catch(() => { })
      else (move.needs.includes?.("stage") ? READY.stage() : READY.tiles()).catch(() => { })
    }, () => { })
  }

  async function go(to, href) {
    going = true
    const pressed = performance.now(), plain = () => { restore(true); location.href = href }
    try {
      const name = pick(), late = ms => new Promise(ok => setTimeout(ok, Math.max(0, pressed + ms - performance.now()), null))
      const w = await Promise.race([way(name), late(WAIT)]), move = w && halves(w)
      if (!move || move.can?.(G) === false) return plain()
      // Prepare the real page during the flight so its cloud can start turning immediately. On a quick press the
      // ordinary link can use the head start too. Browsers with little memory or without prerendering just navigate.
      if (to === FLY && HTMLScriptElement.supports?.("speculationrules")) {
        rules = document.createElement("script")
        rules.type = "speculationrules"
        rules.textContent = JSON.stringify({ prerender: [{ source: "list", urls: [href], eagerness: "immediate" }] })
        document.head.append(rules)
      }
      const had = await Promise.race([needed(move, to), late(WAIT)])
      if (!had || !free()) return plain()
      moving = true
      // For the browser's own way back, which may not know how far down this page was any more (layout.js)
      if (out) try { history.replaceState({ ...history.state, between: Math.round(scrollY) }, "") } catch { }
      root.classList.add("crossing")
      const m = await move.set(G, to, had)
      if (!m || performance.now() - pressed > WAIT + SET || document.hidden) return plain()
      if (out && !kept.get("way")) kept.set("ways", [...kept.get("ways") ?? [], name].slice(-2))
      // It's all drawn once where it is, which takes the browser a moment, and only then sets out. On a computer that can't draw it evenly
      // even then, the page just changes
      const even = await new Promise(ok => { let n = 0, calm = 0, last = 0; const f = now => { const dt = now - last; last = now; calm = dt > 3 && dt < 30 ? calm + 1 : 0; if (calm > 3 || ++n > 14) ok(calm > 3); else requestAnimationFrame(f) }; requestAnimationFrame(f) })
      if (!even || performance.now() - pressed > WAIT + SET + 300) return plain()
      const from = document.timeline.currentTime + 34 // two frames from now, so what's given to the browser beforehand sets out with everything else
      const rate = Math.min(1.5, Math.max(1, m.long * 1000 / Math.max(1, MOST - 34 - (performance.now() - pressed))))
      G.z = () => clamp((document.timeline.currentTime - from) / 1000 * rate, 0, m.long)
      m.begin?.(from, rate)
      // If it stands still right as it sets out, for longer than anybody would take for a move, that's it as well
      let stuck = false, last = 0
      await new Promise(done => { const f = now => { const z = G.z(); if (last && now - last > 300 && z < m.long * .4) stuck = true; last = now; if (!stuck) m.at(z); z < m.long && !document.hidden && !stuck ? requestAnimationFrame(f) : done() }; requestAnimationFrame(f) })
      // A tab that's been put away on the way has the other page when you're back, as from any link
      if (document.hidden || stuck) return plain()
      await m.end?.()
      // The way into the Timeline is the Timeline's own page, and says so (layout.js)
      kept.set("cloud", { to: to === FLY ? "timeline" : to, at: Date.now(), wide: innerWidth, high: innerHeight, ...m.told })
      setTimeout(() => { if (moving) restore() }, 9000) // it never came
      location.href = m.href ?? href
    } catch (e) { console.warn(e); plain() }
  }

  addEventListener("click", e => {
    const a = e.target.closest?.("a[href]"), to = a && targets.find(k => a.getAttribute("href") === `${k}.html`)
    if (!to || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return
    if (going) return e.preventDefault()
    if (!free()) return
    e.preventDefault()
    go(to, a.href)
  })

  addEventListener("menu", warm)
  for (const on of ["pointerover", "focusin", "touchstart"]) addEventListener(on, e => { if (e.target.closest?.(targets.map(link).join())) warm(e) }, { passive: true })
  warm() // somebody was about to go, or this wouldn't have been asked for
}
