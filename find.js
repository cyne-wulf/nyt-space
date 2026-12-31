// What Find knows (the field itself is in wall.js). This only comes when Find is opened, and with it finds.js (app/finds.mjs), which has
// what a page doesn't say itself. finder(all) reads the rest from the page, and gives back what to ask: some text in, the photos that fit
// out, or null as long as the text doesn't say anything yet.
//
// Every word has to fit. What's in a photo is for the photo to say: "lake" finds photos with a lake in them, and not all of Castle
// Lake. A word can be started and not finished ("yose"), and a slip is forgiven if there's only one thing it can mean.
function finder(all) {
  const MONTHS = "january february march april may june july august september october november december".split(" "), DAYS = "sunday monday tuesday wednesday thursday friday saturday".split(" "), SEASONS = [["winter"], ["spring"], ["summer"], ["autumn", "fall"]]
  // The light is called what it's called on About (KIT), and these. Only for neon, what's in the photo says it better
  const LIGHT = { "Bright sun": "sun sunny sunlight sunshine", "Low sun": "sun golden-hour", "Blue hour": "dusk twilight", Night: "nighttime", "Indoor light": "indoors inside", Overcast: "cloudy" }, MAKES = { Galaxy: "samsung", DJI: "drone" }
  const SMALL = new Set("the a an of in at on by to and with from my our photo picture image pic shot".split(" "))
  // Real words that would pass for a slip of one it knows
  const REAL = new Set("breach block bride caste classic classy coach convert dessert diner drunk ferry flake gross grace grove gravy headband horde loving match moral paint poppy rover share shine sprint state status steam streak sting strong truck trick waiter widow".split(" "))

  // ---------- one spelling for everything ----------

  const one = w => /\d/.test(w) || w.length < 4 ? w : w.replace(/ies?$/, "y").replace(/(ch|sh|x|ss)es$/, "$1").replace(/([^su])s$/, "$1") // beaches, beach
  const short = w => w === "mt" ? "mount" : w.length > 2 && w.length < 5 && MONTHS.find(m => m.startsWith(w)) || w
  const split = text => text.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/ƒ/g, "f")
    .replace(/(\d)\s*mm\b/g, "$1mm").replace(/(\d)\s*s(?:ec|econds?)?\b/g, "$1s").replace(/(\d\/\d+)s\b/g, "$1").replace(/\bf\s*\/?\s*(?=\d)/g, "f").replace(/\biso\s+(?=\d)/g, "iso") // 35 mm, 1/200 s, f/1.8, ISO 100
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, "$1").replace(/\b(20\d\d)-(\d\d?)-(\d\d?)\b|\b(\d\d?)\/(\d\d?)\/(?:20)?(\d\d)\b/g, (_, y, m, d, M, D, Y) => `${+(d ?? D)} ${MONTHS[(m ?? M) - 1]} ${y ?? `20${Y}`}`) // October 8th, 2025-10-08, 10/8/25
    .replace(/[^\p{L}\p{N}]+/gu, (m, i, t) => /^[./-]$/.test(m) && /\d/.test(t[i - 1] ?? "") && /\d/.test(t[i + 1] ?? "") ? m : " ").trim().split(" ").filter(Boolean).map(w => one(short(w)))

  // ---------- what there is to find ----------

  // What's true of a photo by itself (facts), what the place and the shoot are called (names), the words in both (parts) and two of those
  // written as one (joined), and what you've said about just this photo (own). Each has the numbers of its photos
  const facts = new Map(), names = new Map(), parts = new Map(), joined = new Map(), own = new Map(), known = new Map()
  const words = text => { let w = known.get(text); if (!w) known.set(text, w = split(text)); return w }
  const put = (map, key, i) => { let l = map.get(key); if (!l) map.set(key, l = []); if (i !== undefined && l[l.length - 1] !== i) l.push(i) }
  const add = (map, text, i) => {
    const w = words(text)
    if (!w.length) return
    put(map, w.join(" "), i)
    if (w.length < 2) return
    if (w[0] === "the") put(map, w.slice(1).join(" "), i)
    w.forEach((x, k) => { put(parts, x, i); if (k) put(joined, w[k - 1] + x, i) }) // sanfrancisco, a7cii
  }
  const { words: seen = [], said = [], photos = {} } = window.FINDS ?? {}, called = seen.map(([name, also]) => [name, ...also.split(" ")].filter(Boolean).map(w => w.replace(/-/g, " ")))
  for (const w of called.flat()) add(facts, w) // also what no photo has: "horse" is a horse then, and not a slip of house

  all.forEach((f, i) => {
    const says = c => f.querySelector(`.${c}`)?.textContent ?? "", [things = [], more = [], mine = ""] = photos[f.id] ?? []
    for (const k of things) for (const w of called[k]) add(facts, w, i)
    for (const w of says("where").split(", ")) add(names, w, i)
    for (const k of more) add(names, said[k], i)
    for (const w of words(mine)) put(own, w, i)
    // The date only says as much as is known: nothing, just the month, or the day without the time
    const [, d, m, y, hour] = /^(?:(\d+) )?(\p{L}+) (\d{4})(?:, (\d\d))?/u.exec(says("when")) ?? [], k = MONTHS.indexOf(m?.toLowerCase()), day = d && new Date(Date.UTC(y, k, d)).getUTCDay()
    if (k >= 0) for (const w of [y, MONTHS[k], ...SEASONS[Math.floor((k + 1) % 12 / 3)], ...d ? [`${d} ${MONTHS[k]}`, `${MONTHS[k]} ${d}`, DAYS[day]] : [], ...d && day % 6 === 0 ? ["weekend"] : []]) add(facts, w, i)
    if (hour) for (const [w, from, to] of [["morning", 5, 12], ["afternoon", 12, 17], ["evening", 17, 22]]) if (hour >= from && hour < to) add(facts, w, i)
    // A lens has its widest opening in its name, but f/1.8 is for what the photo was taken with
    for (const w of says("cam").split(", ")) { const make = MAKES[w.split(" ")[0]]; add(facts, w.replace(/ f\/[\d.-]+$/, ""), i); if (make) add(facts, make, i) }
    for (const w of says("exp").split(/ {2,}/)) add(facts, w, i)
    for (const k of (f.dataset.kit ?? "").split(" ")) { const name = window.KIT?.[k]; if (name && !/\d|^Neon$/.test(name)) for (const w of [name, ...LIGHT[name]?.split(" ") ?? []]) add(facts, w.replace(/-/g, " "), i) }
  })

  // ---------- what a word can mean ----------

  const N = all.length, mark = (...lists) => { const m = new Uint8Array(N); for (const l of lists) for (const i of l ?? []) m[i] = 1; return m }
  const both = (a, b) => b ? a.map((v, i) => v & b[i]) : a, either = (a, b) => a.map((v, i) => v | b[i])
  const begun = w => { const l = []; for (const m of [facts, names, parts, joined, own]) for (const [k, v] of m) if (k.startsWith(w)) l.push(v); return mark(...l) }
  const letters = new Map() // sf
  for (const k of names.keys()) { const w = k.split(" ").filter(w => !SMALL.has(w)), s = w.map(x => x[0]).join(""); if (w.length > 1) letters.set(s, letters.has(s) ? null : k) }

  function exact(w) {
    const f = facts.get(w), n = names.get(w), p = parts.get(w), o = own.get(w), j = joined.get(w)
    return f?.length ? mark(f, n, o) : n || p || o || j ? mark(n, p, o, j) : f ? mark() : null
  }
  // One slip away: a letter left out, twice, or in its neighbour's place, the key beside the right one, or one that sounds like it. In a long
  // word any letter can be wrong
  const KEYS = new Map(["qwertyuiop", "asdfghjkl", "zxcvbnm"].flatMap((r, y) => [...r].map((c, x) => [c, [x + y / 2, y]]))), LIKE = ["aeiouy", "csz", "ck", "dt"]
  const close = (a, b) => { const [x, y] = KEYS.get(a) ?? [], [X, Y] = KEYS.get(b) ?? []; return a === b || Math.hypot(x - X, y - Y) < 1.2 || LIKE.some(l => l.includes(a) && l.includes(b)) }
  function slipped(w, k) {
    let i = 0
    while (i < w.length && w[i] === k[i]) i++
    const a = w.slice(i), b = k.slice(i), any = w.length > 7
    if (w.length < k.length) return a === b.slice(1)
    if (w.length > k.length) return a.slice(1) === b && (any || close(w[i - 1], w[i]) || i + 1 < w.length && close(w[i], w[i + 1]))
    return a.slice(1) === b.slice(1) ? any || close(a[0], b[0]) : a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2)
  }
  function slip(w) {
    if (w.length < 5 || /\d/.test(w) || REAL.has(w)) return null
    const l = new Set()
    for (const m of [facts, names, parts, own]) for (const k of m.keys()) if (k[0] === w[0] && k.length > 4 && !/\d/.test(k) && k.includes(" ") === w.includes(" ") && Math.abs(k.length - w.length) < 2 && slipped(w, k)) l.add(k)
    if (!l.size && !w.includes(" ")) for (const k of names.keys()) if (k.length > 4 && w.startsWith(k) && w.length - k.length < 4) l.add(k) // Japanese
    return l.size === 1 ? [...l][0] : null
  }
  function word(w, last) {
    if (/^\d\.\d+$/.test(w)) w = `f${w}`
    const e = exact(w)
    if (e) return last && /^\d{2,3}$/.test(w) ? either(e, begun(w)) : e // 20, and 2025
    const b = w.length > 1 && begun(w)
    if (b && b.includes(1)) return b
    const k = letters.get(w) ?? slip(w)
    return k ? exact(k) : mark()
  }

  // ---------- all of them together ----------

  // What the words from number i on find, or null if they don't ask for anything. Several words can be one thing ("golden gate", "8 october"):
  // the longest of those goes first
  function find(t, i = 0) {
    if (i >= t.length) return null
    const last = i === t.length - 1
    for (let n = t.length - i; n > 1; n--) {
      const some = t.slice(i, i + n), text = some.join(" "), key = facts.has(text) || names.has(text) ? text : some.every(w => exact(w)) ? null : slip(text), f = facts.get(key), m = names.get(key)
      if (!f && !m) continue
      // A name can be made of things: City Lights, and the lights of a city
      const each = f ? [] : some.map(w => facts.get(w)), as = mark(f, m)
      return both(!f && each.every(Boolean) ? either(as, each.map(l => mark(l)).reduce(both)) : as, find(t, i + n))
    }
    if (SMALL.has(t[i])) return find(t, i + 1)
    if (last && t[i].length < 2 && !(i && /\d/.test(t[i]))) return null // only just started
    const two = !last && exact(t[i] + t[i + 1]) // disney sea
    if (two) return both(two, find(t, i + 2))
    const r = both(word(t[i], last), find(t, i + 1))
    return last ? r : either(r, begun(t.slice(i).join(" "))) // blue ho
  }
  return text => { const m = find(split(text)); return m && all.filter((_, i) => m[i]) }
}
