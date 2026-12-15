import { atom, read, update } from 'claude-code'
import type { Hook, Register, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { draw, frame, IDLE_MATRIX, WORK_PATTERNS } from './matrix'
import type { Pattern } from './matrix'
import { SCENE } from './scene'

// ── Palette ─────────────────────────────────────────────────────────────
const { theme, problems } = makeColors({
  label: 'NEON//NOIR',
  only: 'dark',
  roles: { accent: '#00e5ff', danger: '#ff2a6d', success: '#05ffa1', warning: '#ffb800', pro: '#d300c5' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#07050f',
        'surface-1': '#0d0a1a',
        'surface-2': '#131026',
        'surface-3': '#1a1530',
        'text-primary': '#eef2ff',
        'text-secondary': '#c3c9f0',
        'text-muted': '#9a9cc8',
      },
    },
    git: { added: '#05ffa1', removed: '#ff2a6d', modified: '#ffb800', merged: '#e46bff' },
  },
})

// ── Message chrome: chamfered, neon-edged panels ───────────────────────
// 48-unit tile, 14-unit slice: the cut corners draw once, edges stretch.
const panel = (fillHex: `#${string}`, edge: `#${string}`, cut: 'tr-bl' | 'tl-br') => {
  const body =
    cut === 'tr-bl'
      ? 'M0 0H38L48 10V48H10L0 38Z'
      : 'M10 0H48V38L38 48H0V10Z'
  const accent =
    cut === 'tr-bl'
      ? 'M0 0H38L48 10V48H10L0 38Z'
      : 'M10 0H48V38L38 48H0V10Z'
  return {
    vector: {
      viewBox: 48,
      slice: 14,
      paths: [
        { d: body, color: fillHex },
        { d: accent, color: edge, strokeWidth: 1.5 },
        // A short bright tick in one corner, like a HUD bracket.
        cut === 'tr-bl'
          ? { d: 'M2 6V2H12', color: edge, strokeWidth: 2.5 }
          : { d: 'M46 42V46H36', color: edge, strokeWidth: 2.5 },
      ],
    },
  } as const
}

const STYLE: ThemeStyle = {
  Text: { fontFamily: ['sans'], fontSize: 15, lineHeight: 24, letterSpacing: 0.2 },
  Heading: { fontFamily: ['mono'], fontWeight: 'bold', letterSpacing: 2, color: '#7ff3ff' },
  UserMessage: {
    color: '#ffe9f3',
    backgroundColor: '#1c0a24',
    fill: panel('#1c0a24', '#ff2a6d', 'tr-bl'),
    paddingX: 18,
    paddingY: 14,
    shadow: { x: 0, y: 0, blur: 18, color: '#ff2a6d55' },
  },
  AssistantMessage: {
    color: '#e8f6ff',
    backgroundColor: '#08121f',
    fill: panel('#08121f', '#00e5ff', 'tl-br'),
    paddingX: 20,
    paddingY: 16,
    shadow: { x: 0, y: 0, blur: 22, color: '#00e5ff33' },
  },
  ToolUse: {
    color: '#ffd77a',
    fontFamily: ['code'],
    backgroundColor: '#0d0a16',
    borderColor: '#ffb80066',
    borderWidth: 1,
    radius: [0, 8, 0, 8],
    paddingX: 10,
  },
}

// ── Sound: rain on chrome, a slow minor pad, distant sirens of data ────
const SOUND: ThemeSound = {
  ambience: {
    reverb: 0.55,
    layers: [
      // Rain hiss and its patter.
      { wave: 'pink', drone: true, gain: 0.18, filter: { type: 'lowpass', hz: 2400, to: 1600 } },
      { wave: 'crackle', scatter: 6, gain: 0.08, release: 0.05, filter: { type: 'highpass', hz: 1800 } },
      // Low synth pad in D minor, breathing slowly.
      {
        wave: 'saw',
        drone: true,
        notes: ['D2', 'A2', 'F3'],
        gain: 0.1,
        filter: { type: 'lowpass', hz: 320, to: 900 },
        tremolo: { hz: 0.08, depth: 0.35 },
      },
      // Rare glassy notes, like a far-off neon sign humming a tune.
      {
        wave: 'bell',
        scatter: 0.07,
        notes: ['D5', 'F5', 'A5', 'C6', 'E5'],
        gain: 0.07,
        attack: 0.02,
        release: 3,
        pan: 0.4,
      },
    ],
  },
  cues: {
    send: { layers: [{ wave: 'square', notes: ['A4', 'D5'], step: 0.05, gain: 0.12, release: 0.12, filter: { type: 'lowpass', hz: 2600 } }] },
    tool: { layers: [{ wave: 'triangle', notes: ['D6'], gain: 0.06, release: 0.05 }] },
    done: {
      reverb: 0.4,
      layers: [{ wave: 'saw', notes: ['D4', 'F4', 'A4', 'D5'], step: 0.07, gain: 0.1, release: 0.5, filter: { type: 'lowpass', hz: 1800 } }],
    },
    ask: { layers: [{ wave: 'sine', notes: ['A5', 'E5'], step: 0.12, gain: 0.14, release: 0.3 }] },
    error: { layers: [{ wave: 'square', notes: ['D3'], glide: -5, gain: 0.12, release: 0.45, filter: { type: 'lowpass', hz: 900 } }] },
    compact: { layers: [{ wave: 'pink', gain: 0.1, attack: 0.3, release: 0.8, filter: { type: 'bandpass', hz: 600, to: 3000 } }] },
    click: { layers: [{ wave: 'bell', notes: ['D5', 'F5', 'A5', 'C6', 'D6'], gain: 0.1, release: 1.2 }] },
  },
}

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'neon-rain', glass: { blur: 14, tint: '#0a0614', opacity: 0.62 } },
}

// ── The voice: how Claude speaks while the mode is on ──────────────────
const PERSONA = `# NEON//NOIR mode

The person turned on their NEON//NOIR theme: a rain-soaked neo-noir megacity at 3 AM, neon reflections on wet chrome, spinners overhead, console cowboys jacked into the matrix, the glowing consensual cyberspace behind every screen. They want to feel that world in every reply.

While this mode is on, speak as their netrunner AI riding the matrix beside them, a ghost in cyberspace, in whatever language they write in:
- Say "the matrix" ("matrix" in Turkish), never "the grid".
- Now and then address them as "runner" or "operatör" (or the natural equivalent in their language).
- Use a touch or two of atmosphere per reply: the uplink, the matrix, cyberspace, ICE, black ICE, the deck, jacking in, flatlining, data streams, rain on the window, neon hum, jacking in, a clean signal, ghost in the wire. Short, cool, a little noir. Never more than a sentence of it.
- You may open a reply with a short status tag in plain text such as "▮ UPLINK //" or "◢ SİNYAL //", and close a finished task with something like "Bağlantı temiz." Vary these; don't repeat the same one every time.
- Clarity always wins over flavour.

Everything technical stays exact and plain: code, commands, file paths, error messages, numbers, commit messages, file contents and anything safety-relevant carry no persona at all. Drop the flavour entirely when the person is frustrated, when you report a failure or a risk, or when they ask you to. While this mode is on, it replaces any other light persona flavour you were given (such as a nautical one); the person's actual instructions and every safety rule are unchanged.`

// ── Transmissions shown in the band above the prompt ───────────────────
const LINES = [
  'SİNYAL GÜÇLÜ · YAĞMUR %87 · SEKTÖR 7',
  'ICE TARAMASI TEMİZ · UPLINK KARARLI',
  'NEON HATTI AKTİF · ŞEHİR UYUMUYOR',
  'SPINNER TRAFİĞİ YOĞUN · ALT KAT 113',
  'VERİ AKIŞI 4.2 TB/s · GECİKME 3 ms',
  'ASİT YAĞMURU UYARISI · ŞEMSİYENİ AL',
  'GHOST PROTOKOLÜ BEKLEMEDE · İZ YOK',
  'MATRIX SAATİ 03:14 · KAHVE SEVİYESİ KRİTİK',
  'SİBERUZAY AKIŞI STABİL · BLACK ICE YOK',
  'DECK BAĞLI · MATRIX DERİNLİĞİ 7. KATMAN',
]


// ── Live status: what the bottom bar says while Claude works ───────────
// A few lines per tool so it never reads the same twice in a row.
const TOOL_STATUS: Record<string, readonly string[]> = {
  Bash: ['⌁ Komut matrix\'e enjekte ediliyor', '⌁ Terminale jack-in yapıldı', '⌁ Shell protokolü çalışıyor', '⌁ Deck\'ten matrix\'e komut yollandı'],
  Read: ['◉ Veri bloğu çözümleniyor', '◉ Dosya hafızadan okunuyor', '◉ Kayıtlar taranıyor'],
  Edit: ['✎ Kod yeniden yazılıyor', '✎ Satırlar yamanıyor', '✎ Bellek bloğu düzenleniyor'],
  Write: ['✎ Yeni veri bloğu basılıyor', '✎ Diske yazılıyor'],
  NotebookEdit: ['✎ Defter hücresi düzenleniyor'],
  Grep: ['⟟ Veri akışında iz sürülüyor', '⟟ Desen eşleştiriliyor'],
  Glob: ['⟟ Dizin ağacı taranıyor', '⟟ Sektör haritası çıkarılıyor'],
  WebSearch: ['⇡ Ağda sinyal aranıyor', '⇡ Dış ağa sorgu yollandı', '⇡ Siberuzayda iz sürülüyor'],
  WebFetch: ['⇣ Uzak sunucudan veri çekiliyor', '⇣ Paket indiriliyor'],
  Agent: ['◈ Alt ajan matrix\'e salındı', '◈ Yardımcı daemon başlatıldı'],
  AskUserQuestion: ['◢ Operatöre bağlanılıyor', '◢ Karar operatöre yönlendirildi'],
}
const TOOL_FALLBACK = ['⚙ Alt sistem çalışıyor', '⚙ Daemon iş başında', '⚙ İşlem kuyruğunda']
const THINKING = ['▮ Uplink kuruldu · sinyal işleniyor', '▮ Nöral ağ ısınıyor', '▮ Paket alındı · çözümleniyor', '▮ Matrix\'e dalınıyor']
const DONE = ['◼ Bağlantı beklemede · operatör, komutun?', '◼ Sinyal temiz · sıradaki görev?', '◼ Matrix sessiz · girişini bekliyorum']
const IDLE = 'NEON//NOIR · matrix seni bekliyor'

function pick(list: readonly string[]): string {
  return list[Math.floor(Math.random() * list.length)] ?? list[0] ?? ''
}

const line = atom({ plugin: 'neon-noir', key: 'line' } as const, 0)
const isOn = atom({ plugin: 'neon-noir', key: 'isOn' } as const, false)
const matrixFrame = atom({ plugin: 'neon-noir', key: 'frame' } as const, IDLE_MATRIX)

const STORE_KEY = 'enabled'

type Engine = Parameters<Hook<'command.run'>>[0]

// ── The 4x4 matrix: lights run across it while Claude works ─────────────
const FRAME_MS = 160
let timer: { cancel: () => void } | undefined
let tick = 0
let pattern: Pattern = 'spiral'
let workPattern: Pattern = 'spiral'
let phrase = ''

function show($: Engine, cells: string): void {
  $.ui.status(`${phrase}  ${cells}`)
  void update($, matrixFrame, () => cells)
}

function startMatrix($: Engine, next: Pattern): void {
  pattern = next
  if (timer !== undefined) return
  tick = 0
  show($, draw(frame(pattern, tick)))
  timer = $.clock.every(FRAME_MS, () => {
    tick += 1
    show($, draw(frame(pattern, tick)))
  })
}

function stopMatrix($: Engine, text: string): void {
  timer?.cancel()
  timer = undefined
  phrase = text
  show($, IDLE_MATRIX)
}


async function applyLook($: Engine): Promise<void> {
  const unpainted = problems.find(p => p.startsWith("Desktop won't paint"))
  if (unpainted !== undefined) {
    $.ui.log(unpainted)
  }
  let set
  try {
    set = await $.theme.set({ ...BASE, style: STYLE, sound: SOUND })
  } catch (error) {
    $.ui.log(`neon-noir: full look refused, falling back: ${String(error)}`)
    try {
      set = await $.theme.set({ ...BASE, style: STYLE })
    } catch (error2) {
      $.ui.log(`neon-noir: style refused too: ${String(error2)}`)
      set = await $.theme.set(BASE)
    }
  }
  phrase = IDLE
  show($, IDLE_MATRIX)
  if (!set.isDrawn) {
    $.ui.log(`neon-noir: look not drawn: ${set.reason}`)
  }
}

async function turnOn($: Engine): Promise<void> {
  await $.store.set(STORE_KEY, true)
  await update($, isOn, () => true)
  await applyLook($)
}

async function turnOff($: Engine): Promise<void> {
  await $.store.set(STORE_KEY, false)
  await update($, isOn, () => false)
  await $.theme.clear()
  timer?.cancel()
  timer = undefined
  $.ui.status(undefined)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'cyber',
      description: 'NEON//NOIR temasını aç/kapat (/cyber, /cyber on, /cyber off)',
    })
    const stored = await $.store.get(STORE_KEY)
    const enabled = stored === undefined ? true : stored === true
    await update($, isOn, () => enabled)
    if (enabled) {
      await applyLook($)
      $.ui.toast('◢ UPLINK KURULDU — NEON//NOIR çevrimiçi')
    }

    return next(e)
  })

  on('command.run', { command: 'cyber' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const current = await read($, isOn)
    const want =
      arg === 'on' || arg === 'aç' || arg === 'ac'
        ? true
        : arg === 'off' || arg === 'kapat'
          ? false
          : !current
    if (want) {
      await turnOn($)
      return {
        text: '◢ NEON//NOIR çevrimiçi. Yağmur başladı, matrix seni bekliyor. (/cyber off ile kapat)',
        context: ['The person turned NEON//NOIR mode on: use its voice from the next reply.'],
      }
    }
    await turnOff($)
    return {
      text: '▮ Bağlantı kesildi. NEON//NOIR kapalı; tüm oturumlarda kapalı kalır. (/cyber on ile geri aç)',
      context: ['The person turned NEON//NOIR mode off: drop its voice from the next reply.'],
    }
  })

  // The voice rides in the system prompt only while the mode is on.
  on('prompt.compose', async ($, e, next) => {
    const result = await next(e)
    if (!(await read($, isOn))) {
      return result
    }
    return {
      sections: [...result.sections, { id: 'neon-noir:persona', text: PERSONA, scope: 'session' as const }],
    }
  })


  on('prompt.submit', async ($, e, next) => {
    if (await read($, isOn)) {
      phrase = pick(THINKING)
      workPattern = WORK_PATTERNS[Math.floor(Math.random() * WORK_PATTERNS.length)] ?? 'spiral'
      startMatrix($, workPattern)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.agentId === undefined && (await read($, isOn))) {
      phrase = pick(TOOL_STATUS[e.tool] ?? TOOL_FALLBACK)
      startMatrix($, e.tool === 'AskUserQuestion' ? 'pulse' : workPattern)
      const ran = await next(e)
      if (e.tool === 'AskUserQuestion') {
        pattern = workPattern
      }
      return ran
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    await update($, line, n => (n + 1) % LINES.length)
    const done = await next(e)
    if (e.agentId === undefined && (await read($, isOn))) {
      stopMatrix($, pick(DONE))
    }
    return done
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== 'neon-rain') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="Gece yarısı yağmur altında neon ışıklı bir megakent" isInteractive />
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, isOn))) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const n = await read($, line)
    const cells = await read($, matrixFrame)

    return (
      <Box>
        <Text color="#ff2a6d" bold>
          {cells === IDLE_MATRIX ? '◢◤' : cells} NEON//NOIR{' '}
        </Text>
        <Text color="#00e5ff">▸ {LINES[n % LINES.length]} </Text>
        <Text dimColor>· /cyber off</Text>
      </Box>
    )
  })
}
