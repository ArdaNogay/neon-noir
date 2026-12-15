// NEON//NOIR backdrop: a rain-soaked megacity at 3 AM.
// Built once at load and kept as a string. Pure vector, slow motion only.

const W = 1600
const H = 900

// Small deterministic PRNG so the skyline is the same every load.
let seed = 2049
const rand = (): number => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff
  return seed / 0x7fffffff
}
const r1 = (n: number): string => String(Math.round(n))

type Building = { x: number; w: number; h: number }

// A skyline layer: an outline path plus window paths split by colour.
const skyline = (
  base: number,
  minH: number,
  maxH: number,
  minW: number,
  maxW: number,
  avoidCenter: boolean,
): Building[] => {
  const out: Building[] = []
  let x = -20
  while (x < W + 20) {
    const w = minW + rand() * (maxW - minW)
    const cx = x + w / 2
    // Near layer keeps the middle low so the words stay readable.
    const centerPull = avoidCenter && cx > 430 && cx < 1170 ? 0.38 : 1
    const h = (minH + rand() * (maxH - minH)) * centerPull
    out.push({ x, w, h })
    x += w + (rand() < 0.25 ? rand() * 14 : 0)
  }
  void base
  return out
}

const outline = (bs: Building[], base: number, antenna: boolean): string => {
  let d = `M-20 ${H}`
  for (const b of bs) {
    const top = base - b.h
    d += `L${r1(b.x)} ${H}L${r1(b.x)} ${r1(top)}`
    // Occasional stepped or spired roofs.
    if (antenna && b.w > 40 && rand() < 0.35) {
      const mid = b.x + b.w / 2
      d += `L${r1(mid - 4)} ${r1(top)}L${r1(mid - 1)} ${r1(top - 30 - rand() * 50)}L${r1(mid + 1)} ${r1(top - 30)}L${r1(mid + 4)} ${r1(top)}`
    } else if (b.w > 50 && rand() < 0.4) {
      const s = b.w * 0.2
      d += `L${r1(b.x + s)} ${r1(top)}L${r1(b.x + s)} ${r1(top - 14)}L${r1(b.x + b.w - s)} ${r1(top - 14)}L${r1(b.x + b.w - s)} ${r1(top)}`
    }
    d += `L${r1(b.x + b.w)} ${r1(top)}L${r1(b.x + b.w)} ${H}`
  }
  d += `L${W + 20} ${H}Z`
  return d
}

const windows = (bs: Building[], base: number, density: number, size: number): string[] => {
  // Four buckets: cyan, amber, magenta, and a slow-flicker bucket.
  const buckets = ['', '', '', '']
  for (const b of bs) {
    const top = base - b.h + 10
    const cols = Math.floor((b.w - 6) / (size * 2.2))
    const rows = Math.floor((base - top) / (size * 2.6))
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rand() > density) continue
        const wx = b.x + 4 + c * size * 2.2
        const wy = top + r * size * 2.6
        if (wy > H - 20) continue
        const k = rand()
        const i = k < 0.5 ? 0 : k < 0.8 ? 1 : k < 0.93 ? 2 : 3
        buckets[i] += `M${r1(wx)} ${r1(wy)}h${size}v${r1(size * 1.4)}h-${size}z`
      }
    }
  }
  return buckets
}

const far = skyline(0, 120, 330, 30, 80, false)
const mid = skyline(0, 160, 420, 40, 110, false)
const near = skyline(0, 260, 640, 60, 150, true)

const farD = outline(far, 760, true)
const midD = outline(mid, 800, true)
const nearD = outline(near, 900, false)
const midWin = windows(mid, 800, 0.2, 3)
const nearWin = windows(near, 900, 0.15, 4)

// Rain: one tile 0..H, drawn twice so a translate of H loops seamlessly.
const rain = (count: number, len: number): string => {
  let d = ''
  for (let i = 0; i < count; i++) {
    const x = rand() * (W + 200) - 100
    const y = rand() * H
    const l = len * (0.6 + rand() * 0.8)
    d += `M${r1(x)} ${r1(y)}l${r1(-l * 0.18)} ${r1(l)}M${r1(x + H * 0.18)} ${r1(y - H)}l${r1(-l * 0.18)} ${r1(l)}`
  }
  return d
}
const rainFar = rain(110, 22)
const rainNear = rain(45, 46)

// Red aviation lights on the tallest far spires.
const beacons = far
  .filter(b => b.h > 260)
  .slice(0, 6)
  .map((b, i) => `<circle class="bc b${i % 3}" cx="${r1(b.x + b.w / 2)}" cy="${r1(760 - b.h - 6)}" r="2.2"/>`)
  .join('')

// Vertical neon signs hung on near buildings, at the edges only.
const sign = (x: number, y: number, h: number, color: string, cls: string): string => {
  let glyphs = ''
  const n = Math.floor(h / 34)
  for (let i = 0; i < n; i++) {
    const gy = y + 12 + i * 34
    // Abstract glyphs: two or three strokes per cell.
    const a = rand()
    glyphs +=
      a < 0.33
        ? `M${x + 6} ${gy}h16M${x + 14} ${gy}v20M${x + 6} ${gy + 20}h16`
        : a < 0.66
          ? `M${x + 6} ${gy}v20h16v-20M${x + 6} ${gy + 10}h16`
          : `M${x + 6} ${gy}l16 20M${x + 22} ${gy}l-16 20M${x + 14} ${gy - 2}v4`
  }
  return (
    `<g class="${cls}"><rect x="${x}" y="${y}" width="28" height="${h}" rx="3" fill="#0a0612" stroke="${color}" stroke-width="2" filter="url(#glow)"/>` +
    `<path d="${glyphs}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" filter="url(#glow)"/></g>`
  )
}

const signs =
  sign(70, 360, 210, '#ff2a6d', 'sg s1') +
  sign(250, 470, 170, '#00e5ff', 'sg s2') +
  sign(1360, 400, 240, '#d300c5', 'sg s3') +
  sign(1500, 520, 140, '#ffb800', 'sg s2')

export const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#030208"/>
<stop offset="0.45" stop-color="#120626"/>
<stop offset="0.72" stop-color="#3a0b4a"/>
<stop offset="0.9" stop-color="#7a1550"/>
<stop offset="1" stop-color="#b8325a"/>
</linearGradient>
<radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#ff9a5a" stop-opacity="0.85"/>
<stop offset="0.55" stop-color="#ff2a6d" stop-opacity="0.5"/>
<stop offset="1" stop-color="#ff2a6d" stop-opacity="0"/>
</radialGradient>
<radialGradient id="holo" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#00e5ff" stop-opacity="0.35"/>
<stop offset="1" stop-color="#00e5ff" stop-opacity="0"/>
</radialGradient>
<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
<stop offset="0" stop-color="#9fe8ff" stop-opacity="0.16"/>
<stop offset="1" stop-color="#9fe8ff" stop-opacity="0"/>
</linearGradient>
<linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#2a0c3a" stop-opacity="0"/>
<stop offset="1" stop-color="#2a0c3a" stop-opacity="0.75"/>
</linearGradient>
<radialGradient id="vig" cx="0.5" cy="0.5" r="0.75">
<stop offset="0.55" stop-color="#000" stop-opacity="0"/>
<stop offset="1" stop-color="#000" stop-opacity="0.7"/>
</radialGradient>
<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse">
<rect width="4" height="1" fill="#000" fill-opacity="0.22"/>
</pattern>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
<feGaussianBlur stdDeviation="3" result="b"/>
<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
</defs>
<style>
.rn{animation:fall 1.6s linear infinite}
.rf{animation:fall 2.6s linear infinite}
@keyframes fall{from{transform:translate(0,0)}to{transform:translate(-${H * 0.18}px,${H}px)}}
.bm{transform-box:fill-box;transform-origin:50% 100%}
.bm1{animation:sweep 26s ease-in-out infinite alternate}
.bm2{animation:sweep 34s ease-in-out infinite alternate-reverse}
@keyframes sweep{from{transform:rotate(-22deg)}to{transform:rotate(18deg)}}
.car{animation:fly 48s linear infinite}
@keyframes fly{from{transform:translate(1800px,0)}to{transform:translate(-400px,-60px)}}
.car2{animation:fly2 70s linear infinite;animation-delay:-30s}
@keyframes fly2{from{transform:translate(-300px,0)}to{transform:translate(1900px,40px)}}
.bc{fill:#ff3344;opacity:0.9;animation:blink 3s ease-in-out infinite}
.b1{animation-delay:-1s}.b2{animation-delay:-2s}
@keyframes blink{0%,100%{opacity:0.9}50%{opacity:0.15}}
.wf{animation:breathe 9s ease-in-out infinite}
@keyframes breathe{0%,100%{opacity:0.85}50%{opacity:0.35}}
.s1{animation:buzz 11s linear infinite}
.s3{animation:buzz 13s linear infinite;animation-delay:-5s}
@keyframes buzz{0%,92%,100%{opacity:1}94%{opacity:0.55}96%{opacity:0.95}}
.ho{animation:holo 12s ease-in-out infinite}
@keyframes holo{0%,100%{opacity:0.75}50%{opacity:0.45}}
.fg{animation:drift 60s ease-in-out infinite alternate}
@keyframes drift{from{transform:translate(-80px,0)}to{transform:translate(80px,0)}}
</style>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="1180" cy="610" r="300" fill="url(#sun)"/>
<g fill="#07030f" opacity="0.55">
<rect x="860" y="560" width="640" height="6"/><rect x="860" y="590" width="640" height="9"/><rect x="860" y="624" width="640" height="12"/><rect x="860" y="662" width="640" height="16"/>
</g>
<path class="bm bm1" d="M330 760L300 60L380 60Z" fill="url(#beam)"/>
<path class="bm bm2" d="M1290 760L1250 40L1340 40Z" fill="url(#beam)"/>
<path d="${farD}" fill="#1a0b2c"/>
${beacons}
<g class="car2"><g transform="translate(0,170)"><rect x="0" y="0" width="34" height="7" rx="3" fill="#0a0612"/><circle cx="3" cy="4" r="2" fill="#ff2a6d"/><circle cx="31" cy="4" r="2" fill="#fff4d6"/></g></g>
<path d="${midD}" fill="#0e0719"/>
<g opacity="0.55"><path d="${midWin[0]}" fill="#4fd8ff"/><path d="${midWin[1]}" fill="#ffc46b"/><path d="${midWin[2]}" fill="#ff5fa2"/><path class="wf" d="${midWin[3]}" fill="#b6f3ff"/></g>
<g class="ho"><rect x="1010" y="300" width="220" height="150" fill="url(#holo)"/>
<g fill="none" stroke="#7ff3ff" stroke-width="1.6" opacity="0.7" filter="url(#glow)">
<ellipse cx="1120" cy="375" rx="62" ry="28"/><circle cx="1120" cy="375" r="18"/><circle cx="1120" cy="375" r="6" fill="#7ff3ff"/>
<path d="M1040 340h40M1160 410h40M1040 410h14M1186 340h14"/></g>
<rect x="1010" y="300" width="220" height="150" fill="url(#scan)"/></g>
<g class="car"><g transform="translate(0,250)">
<path d="M0 10L14 2H54L70 10L62 16H8Z" fill="#05030a" stroke="#00e5ff" stroke-width="1" stroke-opacity="0.6"/>
<circle cx="66" cy="11" r="2.4" fill="#fff4d6"/><circle cx="4" cy="11" r="2" fill="#ff2a6d"/>
<path d="M66 11L190 30L190 0Z" fill="#fff4d6" opacity="0.08"/></g></g>
<rect class="fg" x="-100" y="560" width="${W + 200}" height="340" fill="url(#fog)"/>
<path d="${nearD}" fill="#05030a"/>
<g opacity="0.7"><path d="${nearWin[0]}" fill="#36c9f0"/><path d="${nearWin[1]}" fill="#f2a94b"/><path d="${nearWin[2]}" fill="#ff4f93"/><path class="wf" d="${nearWin[3]}" fill="#c9f6ff"/></g>
${signs}
<rect x="0" y="840" width="${W}" height="60" fill="#05030a"/>
<g opacity="0.35" filter="url(#soft)"><rect x="66" y="850" width="36" height="50" fill="#ff2a6d"/><rect x="246" y="852" width="36" height="48" fill="#00e5ff"/><rect x="1356" y="850" width="36" height="50" fill="#d300c5"/><rect x="1496" y="852" width="36" height="48" fill="#ffb800"/><rect x="980" y="856" width="300" height="44" fill="#ff2a6d" opacity="0.4"/></g>
<g class="rf"><path d="${rainFar}" stroke="#a9b8ff" stroke-opacity="0.22" stroke-width="1" fill="none"/></g>
<g class="rn"><path d="${rainNear}" stroke="#c9d6ff" stroke-opacity="0.28" stroke-width="1.4" fill="none"/></g>
<rect width="${W}" height="${H}" fill="url(#scan)" opacity="0.5"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`
