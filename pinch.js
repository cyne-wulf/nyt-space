// Getting closer to a photo: pinch, double-tap and drag with fingers; click, wheel and drag with a mouse.
// This keeps track of the view and where the fingers are. The page draws it, and says what taps and swipes do.
//   open()               whether a photo fills the stage now. Until then only taps, swipes and a pinch mean anything.
//   pinch(target)        two fingers came down while it wasn't open
//   box()                where the whole photo is on the stage: { w, h, x, y }, x and y from its middle
//   room()               the part of the stage it shows in, the same way, if that isn't all of it
//   most()               how many times larger it can get
//   draw(view, smooth)   show it s times as large, moved by x, y from the middle
//   tap({ x, y, touch, again, target })     again: the second of two quick taps in one place. Answers true if one tap means
//                        something else than two: then once() is called when no second one comes
//   swipe({ dx, dy, end, off, target })     one finger moving while the whole photo shows; off: called off
//   still()              the view has come to rest
//   loose                the stage has buttons of its own, so taps are left to them, and a mouse to the page until it's larger
//   area, skip           where fingers count, if that's more than the stage, and what they're left to there
export const WHOLE = { s: 1, x: 0, y: 0 }
export function closer(stage, on) {
  const fingers = new Map(), area = on.area ?? stage, skip = on.skip ?? "a,[data-own]"
  let view = WHOLE, one = null, two = null, last = null, rest, later
  const held = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), near = () => view.s > 1.01
  const middle = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } }
  const pair = () => { const [a, b] = fingers.values(); return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) } }
  const put = (v, smooth) => { view = v; on.draw(v, smooth) }
  // No further than the photo's own edges, and in its place where there's room around it
  function inside(v) {
    if (v.s <= 1) return WHOLE
    const b = on.box(), r = on.room?.() || { ...middle(), x: 0, y: 0 }
    const side = (at, size, off, room, mid) => { const over = Math.max(0, (size * v.s - room) / 2), c = mid - off * v.s; return held(at, Math.min(c - over, 0), Math.max(c + over, 0)) }
    return { s: v.s, x: side(v.x, b.w, b.x, r.w, r.x), y: side(v.y, b.h, b.y, r.h, r.y) }
  }
  // Another size, with the same spot of the photo staying where it is at x, y
  function around(v, s, x, y) { const m = middle(), k = s / v.s, cx = x - m.x, cy = y - m.y; return { s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k } }
  function to(s, x = middle().x, y = middle().y, smooth = true) { put(inside(around(view, held(s, 1, on.most()), x, y)), smooth); on.still() }
  // The stage gets another size. What you're looking at starts from where it was on the screen and as large as it was
  function stay(change) {
    const m = middle(), b = on.box(), { s, x, y } = view, close = near()
    change()
    const n = middle(), c = on.box(), k = s * b.w / c.w, was = { s: k, x: m.x + x + s * b.x - n.x - k * c.x, y: m.y + y + s * b.y - n.y - k * c.y }
    put(was); middle() // measured in between, or it would jump
    put(close ? inside({ ...was, s: held(k, 1, on.most()) }) : WHOLE, true); on.still()
  }
  // Smaller than the whole photo it only gives a little, and it goes back when you let go
  const give = s => s < 1 ? 1 - (1 - s) * .35 : s

  function up(e) {
    if (!fingers.delete(e.pointerId)) return
    if (two) {
      const at = two, [left] = fingers.values()
      two = null
      put(inside(around(view, held(view.s, 1, on.most()), at.x, at.y)), true)
      // The finger that stays drags it from here. With nothing to drag it does nothing: it isn't a swipe
      one = left && near() ? { e: left, view, touch: true, moved: true } : null
      return on.still()
    }
    const was = one
    one = null
    if (!was) return
    const target = was.e.target, dx = e.clientX - was.e.clientX, dy = e.clientY - was.e.clientY
    if (e.type !== "pointerup") return on.swipe({ off: true, target })
    if (was.moved) return near() ? on.still() : was.touch && on.swipe({ dx, dy, end: true, target })
    const again = !!last && e.timeStamp - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 45
    last = again ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY }
    if (on.tap({ x: e.clientX, y: e.clientY, touch: was.touch, again, target })) later = setTimeout(on.once, 330)
  }
  area.addEventListener("pointerdown", e => {
    if (e.button || fingers.size > 1 || e.target.closest(skip) || on.loose && !near() && e.pointerType === "mouse") return
    if (!on.loose || near()) stage.setPointerCapture(e.pointerId)
    clearTimeout(later)
    fingers.set(e.pointerId, e)
    if (fingers.size === 1) return one = { e, view, touch: e.pointerType !== "mouse", moved: false }
    if (one?.moved && !near()) on.swipe({ off: true, target: one.e.target })
    if (one && !on.open()) on.pinch(one.e.target)
    one = null
    if (on.open()) two = { ...pair(), view }
  })
  area.addEventListener("pointermove", e => {
    if (!fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, e)
    if (two) {
      const now = pair(), v = around(two.view, held(give(two.view.s * now.d / two.d), .5, on.most() * 1.2), two.x, two.y)
      return put({ s: v.s, x: v.x + now.x - two.x, y: v.y + now.y - two.y })
    }
    if (!one) return
    const dx = e.clientX - one.e.clientX, dy = e.clientY - one.e.clientY
    one.moved ||= Math.hypot(dx, dy) > (one.touch ? 9 : 4)
    if (!one.moved) return
    if (near()) put(inside({ s: view.s, x: one.view.x + dx, y: one.view.y + dy }))
    else if (one.touch) on.swipe({ dx, dy, target: one.e.target })
  })
  // A swipe is the page's own. Left to itself, Chrome would take a quick one for scrolling that goes on for a while, and the next press for
  // stopping it: the button below the photo wouldn't do anything
  area.addEventListener("touchmove", e => { if ((one?.moved || two) && e.cancelable) e.preventDefault() }, { passive: false })
  area.addEventListener("pointerup", up)
  area.addEventListener("pointercancel", up)
  stage.addEventListener("wheel", e => {
    if (!on.open()) return
    e.preventDefault()
    put(inside(around(view, held(view.s * Math.exp(e.deltaY * (e.ctrlKey ? -.01 : -.0018)), 1, on.most()), e.clientX, e.clientY)))
    clearTimeout(rest); rest = setTimeout(on.still, 160)
  }, { passive: false })

  return { to, put, stay, again: () => put(inside(view)), get view() { return view }, get near() { return near() }, get busy() { return fingers.size > 0 } }
}
