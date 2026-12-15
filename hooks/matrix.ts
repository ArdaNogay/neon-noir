// A 4x4 dot matrix drawn in one line as two Braille characters.
// Each Braille cell is 2 columns x 4 rows of dots, so two of them make 4x4.

// Bit of each dot inside one Braille cell, by [column offset][row].
const DOT: readonly (readonly number[])[] = [
  [0x01, 0x02, 0x04, 0x40],
  [0x08, 0x10, 0x20, 0x80],
]

/** Draws 16 cells (row-major, index = row * 4 + col) as two Braille characters. */
export function draw(lit: readonly boolean[]): string {
  let left = 0
  let right = 0
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!lit[r * 4 + c]) continue
      const bit = DOT[c % 2]?.[r] ?? 0
      if (c < 2) left |= bit
      else right |= bit
    }
  }
  return cell(left) + cell(right)
}

// The blank Braille pattern (U+2800) draws as a "?" box in the app's status
// font. Frames always light the corners so a half is never empty; this is a
// guard only.
const BLANK = '\u2002'
function cell(dots: number): string {
  return dots === 0 ? BLANK : String.fromCharCode(0x2800 + dots)
}

const grid = (on: (r: number, c: number) => boolean): boolean[] => {
  const out: boolean[] = []
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out.push(on(r, c))
  return out
}

// Spiral walk of the 16 cells, outside in.
const SPIRAL = [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4, 5, 6, 10, 9]
const RAIN_PHASE = [0, 3, 1, 4]

export type Pattern = 'sweep-right' | 'sweep-left' | 'spiral' | 'paradox' | 'rain' | 'diagonal' | 'pulse'

export const WORK_PATTERNS: readonly Pattern[] = ['sweep-right', 'sweep-left', 'spiral', 'paradox', 'rain', 'diagonal']

// The four corners stay lit in every frame, like the bezel of a display.
// Each Braille half then always has a dot, so the matrix never changes width.
const CORNERS = new Set([0, 3, 12, 15])

/** The cells lit at frame `t` of a pattern, corners included. */
export function frame(pattern: Pattern, t: number): boolean[] {
  return rawFrame(pattern, t).map((on, i) => on || CORNERS.has(i))
}

function rawFrame(pattern: Pattern, t: number): boolean[] {
  switch (pattern) {
    case 'sweep-right': {
      const c = t % 4
      return grid((_, col) => col === c || col === c - 1)
    }
    case 'sweep-left': {
      const c = 3 - (t % 4)
      return grid((_, col) => col === c || col === c + 1)
    }
    case 'spiral': {
      const lit = new Array<boolean>(16).fill(false)
      for (let i = 0; i < 5; i++) {
        const at = SPIRAL[(((t - i) % 16) + 16) % 16]
        if (at !== undefined) lit[at] = true
      }
      return lit
    }
    case 'paradox': {
      // Scrambled but deterministic: each cell flips on its own rhythm.
      return grid((r, c) => {
        let h = Math.imul(r * 4 + c + 1, 0x9e3779b1) ^ Math.imul(t + 1, 0x85ebca6b)
        h ^= h >>> 13
        h = Math.imul(h, 0xc2b2ae35)
        h ^= h >>> 16
        return (h >>> 0) % 5 < 2
      })
    }
    case 'rain': {
      return grid((r, c) => {
        const head = (t + (RAIN_PHASE[c] ?? 0)) % 6
        return r === head || r === head - 1
      })
    }
    case 'diagonal': {
      const d = t % 8
      return grid((r, c) => r + c === d || r + c === d - 1)
    }
    case 'pulse': {
      // Waiting on the operator: the core and a few edge dots take turns.
      const core = t % 4 < 2
      return grid((r, c) => {
        const inner = r > 0 && r < 3 && c > 0 && c < 3
        const edgeMid = (r === 0 || r === 3) !== (c === 0 || c === 3) && (r === 1 || r === 2 || c === 1 || c === 2)
        // Never the full outline: the full outline means idle.
        return core ? inner : edgeMid && (r + c) % 2 === 1
      })
    }
  }
}

/** The resting matrix: an empty frame, the deck powered but idle. */
export const IDLE_MATRIX = draw(grid((r, c) => r === 0 || r === 3 || c === 0 || c === 3))
