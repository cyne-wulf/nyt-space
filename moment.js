// Choose once per page load for like shapes: side by side, or one after the other in the same place. Where the frame changes shape, they slide
// over each other, by themselves. Side by side is for comparing, so each of them has to be whole there. Where a row has no room for that, they play.
// On opening, the slideshow always has the frames of this moment together (site.js).
// In Edit mode the ribbon keeps all of them in the order you can change (order.js).
// SCRUB: moving the mouse across a group goes through its photos, and a line below it shows where you are. That's off for now. It's tiring, and somebody
// who's new here wouldn't know what to do. A finger can still move across them, and the arrow keys do once Tab has led there.
const SCRUB = false, HOVERS = SCRUB ? ["row", "skim", "alive"] : ["row", "alive"]
const hoverMode = HOVERS[Math.floor(Math.random() * HOVERS.length)]
// Compare the extremes, so changing the cover doesn't change the control. Resolution doesn't matter.
function differentShapes(frames) {
  const ratios = frames.map(shaped), narrow = Math.min(...ratios), wide = Math.max(...ratios)
  return narrow < 1 && wide > 1 || wide >= 1.25 * narrow
}
const edits = () => root.classList.contains("tools"), nativeSwipe = () => edits() && fingers()
let effectsFile
const effects = () => effectsFile ??= import(`./plays.js${BUILD}`).catch(() => null)
const STAY = 400, GONE = 250 // how long the mouse stays before they come up, and how long they wait once it has left, in milliseconds
const places = $$(".moment")
const slidingRows = new WeakMap()
const out = new IntersectionObserver(l => { if (!edits() && !Show.isOpen) for (const e of l) if (!e.isIntersecting) e.target.rest(true) })
let on = null // the one the mouse is on
places.forEach(shares)
// Sets one up. In the app there can be more of them while the page is open (app/ui/rehang.js)
function shares(box) {
  const [large, small] = box.children, img = f => $("img", f), calm = root.classList.contains("still")
  // In Edit mode they can get another order (order.js), so what's where is asked each time. A finger only has those that show
  const all = () => [...large.children], few = () => small ? $$("a", small) : [], shown = () => all().filter(f => f.offsetParent), of = a => document.getElementById(/([\w-]+)\.webp$/.exec(a.getAttribute("href"))[1])
  const eligible = () => all().filter(f => !f.matches(".also"))
  const left = f => f.offsetLeft - (shown()[0] ?? f).offsetLeft // where it is, with a finger
  let at = $(".on", large), want = at, goal = null, touched = false, rests = 0, wide = 0, soon = 0, x = 0, y = 0, slide = null

  // The page estimates sizes from the cover. Ask for enough detail for a wider frame before
  // decoding it, so a small copy doesn't have to be replaced in the middle of the slide.
  function eager(f) {
    const i = img(f)
    if (i.srcset && f.matches(".odd") && shaped(f) > shaped(box) && !nativeSwipe()) {
      const w = Math.ceil(Math.min((box.closest(".leg") || box.parentElement).clientWidth, large.clientHeight * shaped(f)))
      if (w && i.sizes !== `${w}px`) i.sizes = `${w}px`
    }
    i.loading = "eager"
    return i
  }
  const mark = f => { want = f; for (const a of few()) of(a) === f ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current") }
  function put(f, atOnce = false) {
    if (f === at && !(slide && atOnce)) return
    const frames = all(), native = nativeSwipe(), over = slide || slides || differentShapes(edits() ? frames : eligible())
    for (const o of frames) o.classList.remove("was")
    if (atOnce || native) slide?.end()
    if (!native && (!atOnce || f !== frames[0]) && over) {
      slide ??= slideOver(box, frames, at, () => slide = null)
      slide?.go(f, atOnce || calm)
    } else if (!atOnce && !calm && !native) at.classList.add("was") // the new one comes over it
    if (f === at) return
    at.classList.remove("on"); f.classList.add("on")
    at = f
    dispatchEvent(new CustomEvent("front", { detail: f }))
  }
  // While you go from one to another, it's the one you can make out
  const light = () => { small?.classList.add("swiping"); clearTimeout(rests); rests = setTimeout(() => small?.classList.remove("swiping"), 700) }
  // The small one is marked at once. The large one makes way as soon as the other is there and in focus, so what was sharp is never
  // followed by something that isn't. By then you may be at yet another. atOnce: when nobody sees it
  async function show(f, atOnce) {
    if (!f || nativeSwipe() && !f.offsetParent) return // on a phone's Timeline the first stands for the moment
    mark(f)
    const i = eager(f), native = nativeSwipe()
    if (native) goal = f
    if (!atOnce && f !== at) {
      if (native) light()
      await i.decode().catch(() => {})
      while (want === f && ("soft" in i.dataset || i.getAnimations?.().length)) await new Promise(requestAnimationFrame)
    }
    if (want !== f) return
    if (native) large.scrollTo({ left: left(f), behavior: atOnce || calm ? "instant" : "smooth" })
    if (atOnce || !native) put(f, atOnce)
  }
  box.front = (f, atOnce = true) => { clear(true); return show(f, atOnce) }
  large.addEventListener("animationend", e => { if (e.animationName === "come") for (const f of all()) f.classList.remove("was") })

  // ---------- in the gallery ----------

  // A hover starts with the one in front and its playable alternatives. A press, a scroll, a
  // change of mode or going elsewhere cancels the pending effect, even if a file is still on the way.
  // slides: whether they slide over each other this time.
  let visit = 0, play = null, hand = null, held = false, prepared = null, slides = false
  const cancel = () => { visit++; clearTimeout(soon) }
  function clear(now) {
    cancel(); prepared = null
    if (play) { play.stop(now); play = null }
    slides = false
    delete box.dataset.play
  }
  function display(f, fade) {
    const focus = large.contains(document.activeElement)
    mark(f); put(f, !fade)
    if (focus) $("a", f).focus({ preventScroll: true })
  }
  function wait(mode, delay = STAY) {
    cancel()
    const mine = visit, editing = edits(), l = eligible(), ready = l.length > 1 && (prepared ??= Promise.all([effects(), ...l.map(async f => {
      const m = eager(f)
      if (f !== at || !m.naturalWidth) await m.decode().catch(() => {})
      return m.naturalWidth ? f : null
    })]))
    const here = () => mine === visit && editing === edits() && !Show.isOpen && !document.hidden
    soon = setTimeout(async () => {
      if (!here() || !mode && (on !== box || !box.matches(":hover"))) return
      if (!mode && busy()) return box.again()
      if (editing) open()
      if (!ready) return
      const [module, ...frames] = await ready, can = frames.filter(Boolean)
      if (!here() || !module || can.length < 2 || !frames[0]) return
      const resize = differentShapes(l), full = !mode && hoverMode === "row" && !module.roomy(box, can), over = resize || SCRUB && full, kind = mode || (over || full ? SCRUB ? "skim" : "alive" : hoverMode)
      if (editing && (!SCRUB || !resize || !can.includes(at) || !large.matches(":hover"))) return
      if (hand) held = true
      if (kind === "row" && at !== can[0] || !can.includes(at)) display(can[0])
      box.dataset.play = kind; slides = over
      play = module.perform(kind, box, can, hand ? null : x, calm, display, over && (() => slideLayout(box, can).track))
      if (hand?.across) play.move(hand)
    }, delay)
  }

  // ---------- with a mouse or keyboard ----------

  const more = () => few().filter(a => a.offsetParent)
  const later = (fn, ms) => { clearTimeout(soon); soon = setTimeout(fn, ms) }
  // In Edit mode the stars make way for what comes up, and so do a small photo's other buttons. While you're at one of those it waits, or you'd
  // press what comes there instead. Once you leave it, the wait begins anew
  const busy = () => edits() && !!$("button:hover", large)
  large.addEventListener("pointerout", e => { if (on === box && edits() && e.pointerType !== "touch" && e.target.closest("button")) box.again() })
  // In Edit mode the ribbon stays underneath a trip photo. On the Timeline it comes up inside it.
  function open() {
    clearTimeout(soon)
    if (!edits() || box.matches(".shows") || more().length < 2 || getComputedStyle(small).position !== "absolute" || on === box && !box.matches(":hover")) return
    small.scrollLeft = 0; small.classList.remove("moved"); box.near = 5; box.classList.add("shows")
  }
  box.back = atOnce => {
    clear(true)
    const f = all()[0]; if (f && (at !== f || want !== f || atOnce && slide)) show(f, atOnce)
  }
  box.rest = (now = false) => {
    const rolls = play && box.dataset.play !== "row"
    clear(now)
    if (nativeSwipe() || Show.isOpen) return
    box.classList.remove("shows")
    if (!rolls || now) box.back(now)
  }
  box.again = () => {
    if (play || hand || Show.isOpen) return
    if (edits() && !(SCRUB && differentShapes(eligible()))) { if (!box.matches(".shows")) later(() => busy() ? box.again() : open(), STAY) }
    else wait()
  }
  box.addEventListener("pointerenter", e => {
    if (e.pointerType === "touch" || nativeSwipe()) return
    on = box; x = e.clientX; y = e.clientY; clearTimeout(soon)
    if (edits()) for (const f of more().map(of)) eager(f).decode().catch(() => {})
    box.again()
  })
  box.addEventListener("pointermove", e => {
    if (e.pointerType === "touch" || edits() && (!play || e.buttons || e.target.closest("button") || !e.target.closest(".large,.rings"))) return
    x = e.clientX; if (SCRUB) play?.move(e)
  })
  box.addEventListener("pointerleave", e => {
    if (on !== box || e.pointerType === "touch") return
    on = null; cancel()
    if (!tabs || !box.contains(document.activeElement)) later(box.rest, edits() ? GONE : 80)
  })
  box.addEventListener("focusin", e => {
    if (!tabs || nativeSwipe() || Show.isOpen) return
    if (!edits()) { if (!play) wait("skim"); return }
    open(); const a = e.target.closest(".small a"); if (a) show(of(a))
  })
  box.addEventListener("focusout", e => { if (!box.contains(e.relatedTarget) && on !== box) { cancel(); later(box.rest, GONE) } })
  box.addEventListener("keydown", e => {
    if (edits() || Show.isOpen || e.ctrlKey || e.metaKey || e.altKey) return
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], l = eligible(), f = d && l[l.indexOf(at) + d]
    if (!f) return
    e.preventDefault()
    if (play?.key) return play.key(f)
    clear(true)
    show(f, !differentShapes(l)).then(() => { if (at === f) $("a", f).focus({ preventScroll: true }) })
  })

  // A finger can move across them or hold for playback. Up and down still scroll the page.
  large.addEventListener("pointerdown", e => {
    held = false
    if (edits()) return
    cancel()
    if (e.pointerType !== "touch") { if (!e.button) play?.freeze?.(); return }
    if (!e.isPrimary || eligible().length < 2) return
    clear(true)
    hand = { id: e.pointerId, x: e.clientX, y: e.clientY, clientX: e.clientX, start: at }
    wait("alive", 350)
  })
  large.addEventListener("pointermove", e => {
    if (e.pointerId !== hand?.id) return
    const dx = Math.abs(e.clientX - hand.x), dy = Math.abs(e.clientY - hand.y)
    hand.clientX = e.clientX
    if (hand.across) return play?.move(e)
    if (dx < 9 && dy < 9) return
    if (dy > dx) { if (!held) cancel(); return }
    hand.across = true; held = true; clear(true); wait("skim", 0)
  })
  for (const type of ["pointerup", "pointercancel"]) large.addEventListener(type, e => {
    if (e.pointerId !== hand?.id) return
    const keep = hand.across && e.type === "pointerup", { start, x, clientX } = hand
    hand = null; clear(true)
    // A short flick can finish before the new frame has faded in. Finish on the one under the finger.
    if (keep) {
      const l = eligible(), r = large.getBoundingClientRect(), i = Math.max(0, Math.min(l.length - 1, Math.floor((clientX - r.left) * l.length / r.width)))
      const f = l[i] === start && Math.abs(clientX - x) > 36 ? l[i + Math.sign(x - clientX)] ?? start : l[i]
      if (f !== at) show(f)
    }
    if (!keep && held) box.back()
  })
  large.addEventListener("contextmenu", e => { if (hand) e.preventDefault() })
  large.addEventListener("click", e => {
    if (held && e.detail) { held = false; e.preventDefault(); e.stopPropagation() }
  }, true)
  // While a narrower one is in front, the photo beside it reaches in here, and a press there is for that one. A press while they slide is for the one that's there
  large.addEventListener("click", e => {
    const a = e.target === large && !edits() && document.elementsFromPoint(e.clientX, e.clientY).map(o => o.closest("figure>a")).find(Boolean)
    if (a) { e.stopPropagation(); a.click() }
  })
  out.observe(box)

  // The Edit ribbon and its touch controls
  const fetch = () => { if (nativeSwipe()) for (const f of shown()) img(f).loading = "eager" }, first = img(at)
  first.naturalWidth ? fetch() : first.addEventListener("load", fetch, { once: true })

  if (small) {
    // What comes up under the mouse, or gets another place there, isn't what you're pointing at. What you go to is. near: how far that is at
    // least. An arrow key puts them in another order too (order.js)
    small.addEventListener("pointermove", e => {
      if (!edits() || e.pointerType === "touch" || Math.hypot(e.clientX - x, e.clientY - y) < box.near || root.classList.contains("sliding")) return
      box.near = 0; x = e.clientX; y = e.clientY
      const a = e.target.closest("a"), f = a && of(a)
      if (f) { if (play) clear(true); small.classList.remove("moved") }
      if (f && f !== want) show(f)
    })
    for (const k of ["pointerover", "pointermove"]) large.addEventListener(k, e => { x = e.clientX; y = e.clientY })
    box.near = 0
    // A finger only chooses with it. With a mouse you have, by pointing, so a click opens the photo, and so does Enter
    small.addEventListener("click", e => {
      const a = e.target.closest("a")
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
      if (finger && e.detail) return void show(of(a))
      show(of(a), true)
      const to = $("a", of(a))
      to.focus({ preventScroll: true }); to.click()
    })
    ribbon(small)
  }

  // ---------- with a finger in Edit mode ----------

  let finger = false
  box.addEventListener("pointerdown", e => { finger = e.pointerType === "touch"; touched = true; if (large.contains(e.target)) goal = null })
  // Turn a phone round, and all of them get another width. It's still at the same one then
  new ResizeObserver(() => {
    if (wide && large.clientWidth !== wide && (play || slide)) {
      const focused = document.activeElement === $("a", at)
      if (Show.isOpen) box.front(at) // measure the landing place again for the flight back
      else box.rest(true)
      if (focused) $("a", at).focus({ preventScroll: true })
    }
    wide = large.clientWidth
    if (nativeSwipe() && at.offsetParent) large.scrollLeft = left(at)
  }).observe(large)
  large.addEventListener("scroll", () => {
    if (!nativeSwipe() || large.clientWidth !== wide) return
    const l = shown(), f = l[Math.max(0, Math.min(l.length - 1, Math.round(large.scrollLeft / (l[1] ? left(l[1]) : 1))))]
    if (goal === f) goal = null
    if (goal === null) { mark(f); put(f) } // one you've tapped is marked already, whatever else goes by
    if (touched) light()
  }, { passive: true })
}

// ---------- slide over ----------

// The cover's place, the ribbon and the line stay put. Only the photos move. A landscape can
// borrow space from the next photo, and a portrait gives it back, whichever one was the cover.
// One of about the same shape (moments.mjs) takes just the cover's place, and nothing else moves.
function slideLayout(box, frames) {
  const large = box.firstElementChild, row = box.parentElement, hang = box.closest(".hang")
  const B = large.getBoundingClientRect(), R = (box.closest(".leg") || row).getBoundingClientRect()
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  const h = B.height - (box.matches(".shows") ? box.children[1].getBoundingClientRect().height + Math.min(5, gap) : 0)
  // On the Timeline two shoots may share a line. On a trip the previous item may be a row above.
  const beside = hang ? $$(".row > *", hang) : [box.previousElementSibling, box.nextElementSibling], cols = box.closest(".cols")
  const left = [], right = []
  let firm = false
  for (const item of beside) {
    if (!item || item === box) continue
    const r = item.getBoundingClientRect(), side = Math.abs(r.right + gap - B.left) < 2 ? left : Math.abs(r.left - gap - B.right) < 2 ? right : null
    if (!side) continue
    // Smaller ones below each other all make room for the large one beside them. That one doesn't for any of those
    if (cols?.contains(item) && r.top < B.bottom && r.bottom > B.top) { if (r.height < B.height + 2) side.push(item); else firm = true }
    else if (Math.abs(r.top - B.top) <= 2) side.push(item)
  }
  const a = left.length, b = right.length, most = firm && !a && !b ? B.width : R.width
  const panes = frames.map((f, i) => {
    const own = h * shaped(f), w = i && Math.abs(own / B.width - 1) > .04 ? Math.min(own, most) : B.width
    const x = a && !b ? B.width - w : b && !a ? 0 : (B.width - w) / 2
    return { f, w, x: Math.max(R.left - B.left, Math.min(R.right - B.left - w, x)) }
  })
  // Even with a wide cover the whole line belongs under the narrowest frame. Otherwise moving
  // onto the revealed portrait to open it can take you straight back to the landscape.
  const track = panes.reduce((a, b) => a.w <= b.w ? a : b)
  const moves = edge => panes.some(p => Math.abs(edge(p)) > .5)
  return { large, width: B.width, h, gap, left: moves(p => p.x) ? left : [], right: moves(p => B.width - p.x - p.w) ? right : [], panes, track }
}
// Separate shoots can share a line on the Timeline. Keep each heading with its shoot. Fade a
// date that runs out of room instead of cutting through it or wrapping it and moving the row.
function slideTitles(box, left, right) {
  const here = box.closest(".shoot")
  if (!here) return
  const other = item => { const s = item?.closest(".shoot"); return s !== here && s }
  const before = other(left), after = other(right)
  if (!before && !after) return
  function title(s) {
    const header = s && $("header", s)
    if (!header) return
    const edge = header.getBoundingClientRect().right
    const parts = [...header.children].map(e => [e, edge - e.getBoundingClientRect().right])
    return (start, end) => {
      header.style.translate = start ? `${start}px` : ""
      for (const [e, room] of parts) {
        const spare = room + end - start, fade = Math.min(room, 24)
        e.style.opacity = spare < fade ? Math.max(0, spare / Math.max(1, fade)) : ""
        e.style.visibility = spare < 0 && start > end ? "hidden" : ""
      }
    }
  }
  const first = title(before), main = title(here), last = title(after)
  return (a, b) => { first?.(0, a); main?.(before ? a : 0, after ? b : 0); last?.(b, 0) }
}
function slideOver(box, frames, current, done) {
  const line = box.closest(".hang") || box.parentElement
  slidingRows.get(line)?.back(true)
  const { large, width, h, gap, left, right, panes } = slideLayout(box, frames)
  if (!width || h <= 0) return
  function neighbor(item, side) {
    const f = item.matches(".moment") ? $(".large .on", item) : item, r = f.getBoundingClientRect()
    return (change, away) => {
      if (!change) { f.style.translate = f.style.scale = f.style.clipPath = f.style.opacity = ""; return }
      // Keep the outside edge fixed and pan towards the group. Leave the ribbon clear in Edit mode.
      const w = Math.max(0, r.width + change), z = Math.max(1, w / r.width) + .035 * Math.sin(Math.PI * away) ** 2
      const cut = r.width - w / z, l = cut * (side > 0 ? .72 : .28), y = r.height * (1 - 1 / z) / 2
      const under = Math.max(0, r.height - h) * Math.min(1, away * 4)
      f.style.translate = `${side * (w - r.width) / 2 + (cut / 2 - l) * z}px`
      f.style.scale = z
      f.style.clipPath = `inset(${y}px ${cut - l}px ${y + under / z}px ${l}px)`
      f.style.opacity = 1 - .15 * Math.min(1, Math.abs(change) / (r.width * .55))
    }
  }
  const all = (items, side) => { const l = items.map(item => neighbor(item, side)); return (change, away) => { for (const f of l) f(change, away) } }
  const before = all(left, 1), after = all(right, -1), titles = slideTitles(box, left[0], right[0])
  slidingRows.set(line, box)
  box.classList.add("widened")
  for (const p of panes) p.share = +(p.f === current)
  let moving = 0
  function release(f) {
    f.classList.remove("pane", "narrow")
    f.style.width = f.style.translate = f.style.clipPath = ""
    f.style.removeProperty("--zoom")
  }
  function end() {
    cancelAnimationFrame(moving)
    for (const { f } of panes) if (f.matches(".pane")) release(f)
    before(0); after(0); titles?.(0, 0)
    box.classList.remove("widened")
    large.style.removeProperty("--from"); large.style.removeProperty("--to")
    slidingRows.delete(line); done()
  }
  function go(to, now) {
    cancelAnimationFrame(moving)
    // Each frame keeps a share of its natural width. Start from the shares on screen, even if
    // the pointer reverses or skips to a third frame before the last slide has finished.
    const active = panes.filter(p => p.share || p.f === to || p.f.matches(".pane"))
    for (const p of active) {
      p.from = p.share
      p.f.classList.add("pane"); p.f.style.width = `${p.w}px`
    }
    const start = performance.now(), draw = time => {
      const t = now ? 1 : Math.min(1, Math.max(0, (time - start) / 720)), k = 1 - (1 - t) ** 4 * (1 + 4 * t)
      let x = 0
      for (const p of active) {
        p.share = p.from * (1 - k) + (p.f === to ? k : 0)
        x += p.x * p.share
      }
      const away = 1 - panes[0].share, startEdge = x
      before(startEdge, away)
      large.style.setProperty("--from", `${x - gap}px`)
      let remaining = 1
      for (const { f, w, share } of active) {
        if (!share && f !== to) { release(f); continue }
        const visible = w * share, cut = f === frames[0] ? 0 : (w - visible) * .34
        remaining -= share
        const space = Math.max(0, Math.min(gap, visible, remaining * w))
        f.classList.toggle("narrow", share < .95)
        f.style.translate = `${x - cut}px`
        f.style.clipPath = `inset(0 ${w - visible - cut + space}px 0 ${cut}px)`
        f.style.setProperty("--zoom", 1 + (f === frames[0] ? .16 : .22) * (1 - share))
        x += visible
      }
      large.style.setProperty("--to", `${width - x - gap}px`)
      after(width - x, away)
      titles?.(startEdge, x - width)
      if (t < 1) moving = requestAnimationFrame(draw)
      else if (to === frames[0]) end()
    }
    draw(start)
  }
  return { go, end }
}

// ---------- the row of small ones ----------

// In Edit mode, a drag puts the frames in order (order.js). The wheel scrolls a long ribbon.
function ribbon(row) {
  const most = () => row.scrollWidth - row.clientWidth, calm = root.classList.contains("still")
  let goal = 0, last = 0
  row.tabIndex = -1 // or some browsers stop at the row itself, before its photos
  row.addEventListener("dragstart", e => e.preventDefault())
  // A turn of the wheel belongs to where it began. So the page goes on when a row like this comes by under the mouse, and at the row's end the
  // rest of the turn doesn't scroll the page
  row.addEventListener("wheel", e => {
    const d = e.deltaY * (e.deltaMode ? 33 : 1), from = e.timeStamp - last < 400 ? goal : row.scrollLeft
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !d) return
    if (turned.on === undefined) turned.on = (d < 0 ? row.scrollLeft > 1 : row.scrollLeft < most() - 1) ? row : null
    if (turned.on !== row) return
    e.preventDefault(); row.classList.add("moved")
    last = e.timeStamp; goal = Math.max(0, Math.min(most(), from + d))
    row.scrollTo({ left: goal, behavior: Math.abs(d) > 50 && !calm ? "smooth" : "instant" })
  }, { passive: false })
}
// tabs: whether the last key was Tab. on: the row a turn of the wheel began on, or null if it was the page. A pause ends it
let tabs = false
addEventListener("keydown", e => tabs = e.key === "Tab", true); addEventListener("pointerdown", () => tabs = false, true)
const turned = { at: -1e4, on: null }
addEventListener("wheel", e => { if (e.timeStamp - turned.at > 180) turned.on = e.target.closest?.(".small") ? undefined : null; turned.at = e.timeStamp }, { passive: true, capture: true })
addEventListener("scroll", () => on?.again(), { passive: true })

// ---------- with an open photo ----------

// Bring the frame you open to the front for the flight back, then let the stand-out take its place.
addEventListener("showing", e => {
  const f = document.getElementById(e.detail), m = f?.closest(".moment")
  for (const b of places) if (b !== m) b.back(true)
  m?.front(f)
})
$(".show").addEventListener("close", () => {
  setTimeout(() => {
    if (Show.isOpen) return
    for (const b of places) {
      if (b.dataset.play) continue
      // A companion never keeps the cover's place, even after closing with the keyboard in Edit mode.
      const companion = b.querySelector(".on.companion")
      if (companion) {
        const focus = companion.contains(document.activeElement)
        b.back(focus)
        if (focus) $(".on a", b).focus({ preventScroll: true })
      } else if (!edits() && (!b.matches(":hover:focus-within") || b.querySelector(".on.also"))) b.back()
    }
  }, 320)
  addEventListener("pointermove", e => { for (const b of places) if (!b.contains(e.target)) b.rest() }, { once: true })
})
document.addEventListener("visibilitychange", () => { if (document.hidden && !edits() && !Show.isOpen) for (const b of places) b.rest(true) })
if (Show.isOpen) dispatchEvent(new CustomEvent("showing", { detail: location.hash.slice(1) }))
