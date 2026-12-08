// Leest een (variabel) WOFF2-lettertype en geeft de omtrek van een letter als SVG-pad, op een gekozen gewicht.
// Zonder afhankelijkheden: Node's eigen brotli, de glyf-transformatie uit de WOFF2-specificatie, cmap 4/12,
// fvar/avar en gvar (met IUP). Gebruikt om de woordmerken van docs/logo/ in paden om te zetten.
// Geen kerning (GPOS): de spatiëring van een woordmerk zet je met de hand.
import fs from 'node:fs'
import zlib from 'node:zlib'

const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

class Lezer {
  constructor(buf, pos = 0) { this.b = buf; this.p = pos }
  u8() { return this.b[this.p++] }
  i8() { const v = this.b.readInt8(this.p); this.p += 1; return v }
  u16() { const v = this.b.readUInt16BE(this.p); this.p += 2; return v }
  i16() { const v = this.b.readInt16BE(this.p); this.p += 2; return v }
  u32() { const v = this.b.readUInt32BE(this.p); this.p += 4; return v }
  f2dot14() { return this.i16() / 16384 }
  fixed() { return this.b.readInt32BE((this.p += 4) - 4) / 65536 }
  base128() { let v = 0; for (let i = 0; i < 5; i++) { const x = this.u8(); v = (v * 128) + (x & 0x7f); if (!(x & 0x80)) return v } throw new Error('base128') }
  u255() { const c = this.u8(); if (c === 253) return this.u16(); if (c === 255) return this.u8() + 253; if (c === 254) return this.u8() + 506; return c }
}

function tabellen(buf) {
  const r = new Lezer(buf, 12)
  const n = r.u16()
  r.p = 48
  const dir = []
  for (let t = 0; t < n; t++) {
    const flags = r.u8()
    const tag = (flags & 63) === 63 ? buf.toString('latin1', r.p, (r.p += 4)) : TAGS[flags & 63]
    const tv = (flags >> 6) & 3
    const orig = r.base128()
    const getransformeerd = (tag === 'glyf' || tag === 'loca') ? tv === 0 : tv !== 0
    const lengte = getransformeerd ? r.base128() : orig
    dir.push({ tag, getransformeerd, lengte })
  }
  const data = zlib.brotliDecompressSync(buf.subarray(r.p))
  const uit = {}
  let o = 0
  for (const t of dir) { uit[t.tag] = { data: data.subarray(o, o + t.lengte), getransformeerd: t.getransformeerd }; o += t.lengte }
  return uit
}

/** Glyf-transformatie (versie 0) terug naar omtrekken: per glyph { contouren: [[{x,y,op}]] } of { delen: [...] }. */
function leesGlyf(data) {
  const r = new Lezer(data)
  r.u16(); const opties = r.u16(); const numGlyphs = r.u16(); r.u16()
  const maten = Array.from({ length: 7 }, () => r.u32())
  const begin = []
  let o = r.p
  for (const m of maten) { begin.push(o); o += m }
  const [nC, nP, fl, gl, co, bb] = begin.map((b) => new Lezer(data, b))
  const bitmapLen = 4 * Math.floor((numGlyphs + 31) / 32)
  bb.p += bitmapLen
  const glyphs = []
  for (let g = 0; g < numGlyphs; g++) {
    const n = nC.i16()
    if (n === 0) { glyphs.push({ contouren: [] }); continue }
    if (n < 0) {
      const delen = []
      let flags
      do {
        flags = co.u16()
        const glyph = co.u16()
        let dx, dy
        if (flags & 1) { dx = co.i16(); dy = co.i16() } else { dx = co.i8(); dy = co.i8() }
        let m = [1, 0, 0, 1]
        if (flags & 8) { const s = co.f2dot14(); m = [s, 0, 0, s] } else if (flags & 0x40) { m = [co.f2dot14(), 0, 0, co.f2dot14()] } else if (flags & 0x80) { m = [co.f2dot14(), co.f2dot14(), co.f2dot14(), co.f2dot14()] }
        delen.push({ glyph, dx, dy, m, punten: !(flags & 2) })
      } while (flags & 0x20)
      if (flags & 0x100) gl.u255() // instructielengte; de instructies zelf slaan we over
      bb.p += 8
      glyphs.push({ delen })
      continue
    }
    const perContour = Array.from({ length: n }, () => nP.u255())
    const contouren = []
    let x = 0, y = 0
    for (const np of perContour) {
      const c = []
      for (let i = 0; i < np; i++) {
        let f = fl.u8()
        const op = !(f >> 7)
        f &= 0x7f
        const nb = f < 84 ? 1 : f < 120 ? 2 : f < 124 ? 3 : 4
        const d = []
        for (let k = 0; k < nb; k++) d.push(gl.u8())
        const met = (fl2, v) => ((fl2 & 1) ? v : -v)
        let dx, dy
        if (f < 10) { dx = 0; dy = met(f, ((f & 14) << 7) + d[0]) }
        else if (f < 20) { dx = met(f, (((f - 10) & 14) << 7) + d[0]); dy = 0 }
        else if (f < 84) { const b0 = f - 20, b1 = d[0]; dx = met(f, 1 + (b0 & 0x30) + (b1 >> 4)); dy = met(f >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f)) }
        else if (f < 120) { const b0 = f - 84; dx = met(f, 1 + (Math.floor(b0 / 12) << 8) + d[0]); dy = met(f >> 1, 1 + (((b0 % 12) >> 2) << 8) + d[1]) }
        else if (f < 124) { const b2 = d[1]; dx = met(f, (d[0] << 4) + (b2 >> 4)); dy = met(f >> 1, ((b2 & 0x0f) << 8) + d[2]) }
        else { dx = met(f, (d[0] << 8) + d[1]); dy = met(f >> 1, (d[2] << 8) + d[3]) }
        x += dx; y += dy
        c.push({ x, y, op })
      }
      contouren.push(c)
    }
    gl.u255() // instructielengte
    glyphs.push({ contouren })
  }
  void opties
  return glyphs
}

function leesCmap(data) {
  const r = new Lezer(data)
  r.u16(); const n = r.u16()
  const subs = []
  for (let i = 0; i < n; i++) subs.push({ pf: r.u16(), enc: r.u16(), off: r.u32() })
  const kaart = new Map()
  for (const s of subs) {
    const t = new Lezer(data, s.off)
    const formaat = t.u16()
    if (formaat === 4) {
      t.u16(); t.u16(); const segX2 = t.u16(); t.p += 6
      const seg = segX2 / 2
      const eind = Array.from({ length: seg }, () => t.u16()); t.u16()
      const start = Array.from({ length: seg }, () => t.u16())
      const delta = Array.from({ length: seg }, () => t.i16())
      const roStart = t.p
      const ro = Array.from({ length: seg }, () => t.u16())
      for (let i = 0; i < seg; i++) for (let c = start[i]; c <= eind[i] && c !== 0xffff; c++) {
        let g
        if (!ro[i]) g = (c + delta[i]) & 0xffff
        else { const p = roStart + i * 2 + ro[i] + (c - start[i]) * 2; g = data.readUInt16BE(p); if (g) g = (g + delta[i]) & 0xffff }
        if (!kaart.has(c)) kaart.set(c, g)
      }
    } else if (formaat === 12) {
      t.u16(); t.u32(); t.u32(); const ng = t.u32()
      for (let i = 0; i < ng; i++) { const a = t.u32(), b = t.u32(), g0 = t.u32(); for (let c = a; c <= b; c++) if (!kaart.has(c)) kaart.set(c, g0 + c - a) }
    }
  }
  return kaart
}

function leesFvar(data) {
  const r = new Lezer(data)
  r.u16(); r.u16(); const asOff = r.u16(); r.u16(); const n = r.u16(); const maat = r.u16()
  const assen = []
  for (let i = 0; i < n; i++) {
    const t = new Lezer(data, asOff + i * maat)
    const tag = data.toString('latin1', t.p, t.p + 4); t.p += 4
    assen.push({ tag, min: t.fixed(), standaard: t.fixed(), max: t.fixed() })
  }
  return assen
}
function leesAvar(data, n) {
  if (!data) return null
  const r = new Lezer(data, 8)
  const kaarten = []
  for (let a = 0; a < n; a++) { const m = r.u16(); const k = []; for (let i = 0; i < m; i++) k.push([r.f2dot14(), r.f2dot14()]); kaarten.push(k) }
  return kaarten
}

function punten(r, totaal) {
  let n = r.u8()
  if (n & 0x80) n = ((n & 0x7f) << 8) | r.u8()
  if (n === 0) return null // alle punten
  const uit = []
  let laatste = 0
  while (uit.length < n) {
    const c = r.u8()
    const woorden = c & 0x80
    const run = (c & 0x7f) + 1
    for (let i = 0; i < run && uit.length < n; i++) { laatste += woorden ? r.u16() : r.u8(); uit.push(laatste) }
  }
  void totaal
  return uit
}
function deltas(r, n) {
  const uit = []
  while (uit.length < n) {
    const c = r.u8()
    const run = (c & 0x3f) + 1
    for (let i = 0; i < run && uit.length < n; i++) uit.push(c & 0x80 ? 0 : c & 0x40 ? r.i16() : r.i8())
  }
  return uit
}

/** Interpoleer de deltas van niet-genoemde punten in één contour (IUP). */
function iup(orig, dx, dy, geraakt, van, tot) {
  const idx = []
  for (let i = van; i <= tot; i++) if (geraakt[i]) idx.push(i)
  if (!idx.length) return
  if (idx.length === 1) { for (let i = van; i <= tot; i++) if (!geraakt[i]) { dx[i] = dx[idx[0]]; dy[i] = dy[idx[0]] } return }
  for (let k = 0; k < idx.length; k++) {
    const p1 = idx[k], p2 = idx[(k + 1) % idx.length]
    let i = p1 + 1
    const volgende = (j) => (j > tot ? van : j)
    i = volgende(i)
    while (i !== p2) {
      for (const [as, d] of [['x', dx], ['y', dy]]) {
        const c1 = orig[p1][as], c2 = orig[p2][as], d1 = d[p1], d2 = d[p2], c = orig[i][as]
        if (c1 === c2) d[i] = d1 === d2 ? d1 : 0
        else {
          const [lo, hi, dlo, dhi] = c1 < c2 ? [c1, c2, d1, d2] : [c2, c1, d2, d1]
          d[i] = c <= lo ? dlo : c >= hi ? dhi : dlo + ((c - lo) * (dhi - dlo)) / (hi - lo)
        }
      }
      i = volgende(i + 1)
    }
  }
}

export function laadLettertype(pad) {
  const t = tabellen(fs.readFileSync(pad))
  const head = new Lezer(t.head.data, 18)
  const upm = head.u16()
  const hhea = new Lezer(t.hhea.data, 4)
  const ascender = hhea.i16(), descender = hhea.i16()
  const nHm = t.hhea.data.readUInt16BE(34)
  const glyphs = leesGlyf(t.glyf.data)
  const adv = (g) => t.hmtx.data.readUInt16BE(4 * Math.min(g, nHm - 1))
  const cmap = leesCmap(t.cmap.data)
  const assen = t.fvar ? leesFvar(t.fvar.data) : []
  const avar = t.avar ? leesAvar(t.avar.data, assen.length) : null
  const gvar = t.gvar ? t.gvar.data : null

  function normaal(waarden) {
    return assen.map((a, i) => {
      const v = Math.min(a.max, Math.max(a.min, waarden[a.tag] ?? a.standaard))
      let n = v < a.standaard ? (v - a.standaard) / (a.standaard - a.min) : v > a.standaard ? (v - a.standaard) / (a.max - a.standaard) : 0
      const k = avar && avar[i]
      if (k && k.length) {
        for (let j = 1; j < k.length; j++) if (n <= k[j][0]) { const [a0, b0] = k[j - 1], [a1, b1] = k[j]; n = a1 === a0 ? b0 : b0 + ((n - a0) * (b1 - b0)) / (a1 - a0); break }
      }
      return n
    })
  }

  function variatie(g, contouren, coords) {
    const plat = contouren.flat()
    const np = plat.length
    const dx = new Float64Array(np + 4), dy = new Float64Array(np + 4)
    if (!gvar || !coords.some((c) => c)) return { dx, dy }
    const r = new Lezer(gvar, 4)
    const asN = r.u16(); const nShared = r.u16(); const sharedOff = r.u32(); r.u16(); const flags = r.u16(); const arrOff = r.u32()
    const off = (i) => (flags & 1 ? gvar.readUInt32BE(20 + 4 * i) : 2 * gvar.readUInt16BE(20 + 2 * i))
    const start = arrOff + off(g), eind = arrOff + off(g + 1)
    if (eind <= start) return { dx, dy }
    const gedeeld = (i) => Array.from({ length: asN }, (_, a) => gvar.readInt16BE(sharedOff + (i * asN + a) * 2) / 16384)
    void nShared
    const h = new Lezer(gvar, start)
    const tel = h.u16(); const dataOff = h.u16()
    const d = new Lezer(gvar, start + dataOff)
    const n = tel & 0x0fff
    let gedeeldePunten = null
    if (tel & 0x8000) gedeeldePunten = punten(d, np + 4)
    // contourgrenzen voor IUP
    const grenzen = []
    let o = 0
    for (const c of contouren) { grenzen.push([o, o + c.length - 1]); o += c.length }
    for (let k = 0; k < n; k++) {
      const grootte = h.u16(); const ti = h.u16()
      const piek = ti & 0x8000 ? Array.from({ length: asN }, () => h.f2dot14()) : gedeeld(ti & 0x0fff)
      let van = null, tot = null
      if (ti & 0x4000) { van = Array.from({ length: asN }, () => h.f2dot14()); tot = Array.from({ length: asN }, () => h.f2dot14()) }
      const volgendeData = d.p + grootte
      let schaal = 1
      for (let a = 0; a < asN; a++) {
        const p = piek[a], v = coords[a]
        if (p === 0) continue
        if (v === 0) { schaal = 0; break }
        if (van) {
          if (v < van[a] || v > tot[a]) { schaal = 0; break }
          schaal *= v < p ? (v - van[a]) / (p - van[a]) : v > p ? (tot[a] - v) / (tot[a] - p) : 1
        } else {
          if (v < Math.min(0, p) || v > Math.max(0, p)) { schaal = 0; break }
          schaal *= v / p
        }
      }
      if (schaal === 0) { d.p = volgendeData; continue }
      const pts = ti & 0x2000 ? punten(d, np + 4) : gedeeldePunten
      const aantal = pts ? pts.length : np + 4
      const ddx = deltas(d, aantal), ddy = deltas(d, aantal)
      d.p = volgendeData
      const tx = new Float64Array(np + 4), ty = new Float64Array(np + 4)
      const geraakt = new Uint8Array(np + 4)
      for (let i = 0; i < aantal; i++) { const p = pts ? pts[i] : i; if (p < np + 4) { tx[p] = ddx[i]; ty[p] = ddy[i]; geraakt[p] = 1 } }
      if (pts) for (const [a, b] of grenzen) iup(plat, tx, ty, geraakt, a, b)
      for (let i = 0; i < np + 4; i++) { dx[i] += tx[i] * schaal; dy[i] += ty[i] * schaal }
    }
    return { dx, dy }
  }

  /** Omtrek van glyph g op deze asinstellingen: contouren met x, y (letter-eenheden, y omhoog) en de breedte. */
  function omtrek(g, waarden = {}) {
    const coords = normaal(waarden)
    const gl = glyphs[g]
    if (gl.delen) {
      const uit = []
      for (const deel of gl.delen) {
        const sub = omtrek(deel.glyph, waarden)
        for (const c of sub.contouren) uit.push(c.map((p) => ({ x: deel.m[0] * p.x + deel.m[2] * p.y + deel.dx, y: deel.m[1] * p.x + deel.m[3] * p.y + deel.dy, op: p.op })))
      }
      return { contouren: uit, breedte: adv(g) }
    }
    const { dx, dy } = variatie(g, gl.contouren, coords)
    let i = 0
    const contouren = gl.contouren.map((c) => c.map((p) => ({ x: p.x + dx[i], y: p.y + dy[i++], op: p.op })))
    const np = i
    return { contouren, breedte: adv(g) + (dx[np + 1] - dx[np]) }
  }

  /** SVG-pad (y omlaag, basislijn op y = 0) en breedte van één teken. */
  function teken(ch, waarden = {}, schaal = 1, x0 = 0, y0 = 0) {
    const g = cmap.get(ch.codePointAt(0)) ?? 0
    const { contouren, breedte } = omtrek(g, waarden)
    const P = (p) => `${(x0 + p.x * schaal).toFixed(2)} ${(y0 - p.y * schaal).toFixed(2)}`
    let d = ''
    for (const c of contouren) {
      if (!c.length) continue
      let s = c.findIndex((p) => p.op)
      let pts
      if (s < 0) { const m = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2, op: true }; pts = [m, ...c.slice(1), c[0]]; s = 0 } else pts = [...c.slice(s), ...c.slice(0, s)]
      d += `M${P(pts[0])}`
      for (let k = 1; k <= pts.length; k++) {
        const p = pts[k % pts.length]
        if (p.op) { d += `L${P(p)}`; continue }
        const q = pts[(k + 1) % pts.length]
        if (q.op) { d += `Q${P(p)} ${P(q)}`; k++ } else { const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; d += `Q${P(p)} ${P(m)}` }
      }
      d += 'Z'
    }
    return { d, breedte: breedte * schaal }
  }

  return { upm, ascender, descender, assen, teken, glyphVoor: (ch) => cmap.get(ch.codePointAt(0)) }
}
