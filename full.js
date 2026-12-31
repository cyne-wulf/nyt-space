// The photo and nothing else: everything around it goes, and the browser's own bars too, where they can.
//   change(on)   lay the page out that way, or the way it was
// Esc, or a phone's Back, ends the browser's full screen before it does anything else, so the photo stays open.
const root = document.documentElement, real = () => document.fullscreenElement ?? document.webkitFullscreenElement
// In Safari on an iPad, pinching or pulling down would end it, and those mean something else here. There its bar stays
const mobileSafari = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1
const ask = !mobileSafari && (root.requestFullscreen ?? root.webkitRequestFullscreen)
const end = () => { if (real()) Promise.resolve((document.exitFullscreen ?? document.webkitExitFullscreen).call(document)).catch(() => {}) }

export function alone(change, signal) {
  let on = false, timer
  // The mouse pointer goes too, once it has stopped moving
  const moved = () => { clearTimeout(timer); root.classList.remove("no-pointer"); if (on) timer = setTimeout(() => root.classList.add("no-pointer"), 1800) }
  function set(to) {
    if (to === on) return
    on = to; change(to); moved()
    if (!to) return end()
    if (ask && !real()) Promise.resolve(ask.call(root, { navigationUI: "hide" })).then(() => { if (!on) end() }, () => {})
  }
  for (const type of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(type, () => { if (on && !real()) set(false) }, { signal })
  addEventListener("pointermove", e => { if (on && e.pointerType === "mouse") moved() }, { signal })
  return { set, get on() { return on } }
}
