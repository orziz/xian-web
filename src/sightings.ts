import { type Role, type Data, list, save, stored, tr } from './model'
import { sampleHere } from './demo'

export type RecordRow = {
  id: string
  name: string
  zone: string
  place: string
  at: number
  threat: string
  stock?: number
  max?: number
  power?: number
  element?: string
  realm?: string
}
type Book = { scope: string; rows: RecordRow[]; stars: string[]; temporary: boolean }
const books = new WeakMap<Role, Book>()
const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const word = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '')
function observation(o: Data, zone: string, place: string, at: number): RecordRow {
  return {
    id: o.id,
    name: o.name,
    zone,
    place,
    at,
    stock: number(o.stock),
    max: number(o.max),
    threat: word(o.threat),
    power: number(o.power),
    realm: word(o.realm),
    element: tr(word(o.element)),
  }
}
export function current(r: Role) {
  const z = r.look.zone
  return list(r.look.here?.pools)
    .filter((o) => o.type === 'beast' && word(o.name) && word(o.id))
    .map((o) => observation(o, z.id, z.name || r.snap.zones[z.id]?.name || '未知地域', r.updated))
}
export function merge(newer: RecordRow[], older: RecordRow[]) {
  const keys = new Set<string>()
  return [...newer, ...older].filter((o) => {
    const key = o.zone + '|' + o.id
    if (keys.has(key)) return false
    keys.add(key)
    return true
  })
}
export function notebook(r: Role) {
  const scope = 'bestiary.' + JSON.stringify([r.snap.world_epoch || '', r.id])
  const saved = books.get(r)
  if (saved && saved.scope === scope) return saved
  const book: Book = { scope, rows: [], stars: [], temporary: false }
  if (r.demo) {
    for (const zone of ['spirit_valley', 'bamboo_mist_slope', 'snow_canyon', 'mist_grove']) {
      for (const o of sampleHere(zone).pools)
        if (o.type === 'beast') {
          book.rows.push(observation(o, zone, r.snap.zones[zone].name, 0))
        }
    }
  } else {
    try {
      const data = JSON.parse(stored(scope, '{}'))
      book.rows = list(data.rows)
        .filter((o) => word(o.id) && word(o.name) && word(o.zone) && word(o.place) && number(o.at))
        .map((o) => observation(o, o.zone, o.place, o.at))
      if (Array.isArray(data.stars)) book.stars = data.stars.filter((s: unknown) => word(s))
    } catch {
      book.temporary = true
    }
  }
  books.set(r, book)
  return book
}
export function persist(r: Role, book: Book) {
  if (!r.demo) book.temporary = !save(book.scope, JSON.stringify({ rows: book.rows, stars: book.stars }))
}

// Only the player's own here.pools response is a sighting. Do not infer local
// stock from the atlas, combat reports, public events or another character.
export function recordSightings(r: Role) {
  const rows = current(r)
  if (!rows.length) return
  const book = notebook(r)
  book.rows = merge(rows, book.rows)
  persist(r, book)
}
