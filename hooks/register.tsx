import { atom, read, update } from 'claude-code'
import type { Register, ThemeSetArgs } from 'claude-code'

import type { Worker } from '../types'
import { makeColors } from './make-colors.js'

const PANE = 'block-crew'
const NAMES = ['ORE', 'FLUX', 'BOLT', 'NOVA', 'GRIT']
const NEON = ['#22d3ee', '#e879f9', '#a3e635', '#fbbf24', '#818cf8']
const DONE_MS = 8000

const crew = atom(
  { plugin: 'block-crew', key: 'crew' } as const,
  NAMES.map(name => ({ name })),
  { shape: 'crew-1' },
)

// ---------- theme: neon voxel night ----------
const { theme, problems } = makeColors({
  label: 'Block Crew Neon',
  only: 'dark',
  roles: { accent: '#22d3ee', danger: '#f43f5e', success: '#a3e635', warning: '#fbbf24', pro: '#c084fc' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#070b16',
        'surface-1': '#0c1222',
        'surface-2': '#10182b',
        'surface-3': '#141d33',
        'text-primary': '#e6f6ff',
        'text-secondary': '#b4c8dc',
        'text-muted': '#8aa0b8',
      },
    },
  },
})

const cube = (x: number, y: number, s: number, c: string, cls: string) =>
  `<g class="${cls}"><polygon points="${x},${y} ${x + s},${y - s / 2} ${x + 2 * s},${y} ${x + s},${y + s / 2}" fill="${c}" opacity=".9"/>` +
  `<polygon points="${x},${y} ${x + s},${y + s / 2} ${x + s},${y + 1.5 * s} ${x},${y + s}" fill="${c}" opacity=".55"/>` +
  `<polygon points="${x + 2 * s},${y} ${x + s},${y + s / 2} ${x + s},${y + 1.5 * s} ${x + 2 * s},${y + s}" fill="${c}" opacity=".3"/></g>`

const gridLines = (() => {
  let out = ''
  for (let i = 0; i <= 24; i++) {
    const x = -800 + i * 133
    out += `<line x1="800" y1="620" x2="${x}" y2="1000"/>`
  }
  for (let i = 0; i < 12; i++) {
    out += `<line x1="0" y1="${630 + i * 32}" x2="1600" y2="${630 + i * 32}"/>`
  }
  return out
})()

const SCENE =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">` +
  `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04060d"/><stop offset=".62" stop-color="#0b1430"/><stop offset="1" stop-color="#05070f"/></linearGradient>` +
  `<radialGradient id="glow" cx=".5" cy=".62" r=".5"><stop offset="0" stop-color="#22d3ee" stop-opacity=".22"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>` +
  `<clipPath id="floor"><rect x="0" y="620" width="1600" height="380"/></clipPath></defs>` +
  `<style>.f1{animation:fl 14s ease-in-out infinite}.f2{animation:fl 18s ease-in-out infinite;animation-delay:-6s}.f3{animation:fl 22s ease-in-out infinite;animation-delay:-11s}` +
  `@keyframes fl{0%,100%{transform:translateY(0)}50%{transform:translateY(-26px)}}` +
  `.run{animation:run 8s linear infinite}@keyframes run{from{transform:translateY(0)}to{transform:translateY(32px)}}</style>` +
  `<rect width="1600" height="1000" fill="url(#sky)"/><rect width="1600" height="1000" fill="url(#glow)"/>` +
  `<line x1="0" y1="620" x2="1600" y2="620" stroke="#22d3ee" stroke-opacity=".5" stroke-width="2"/>` +
  `<g clip-path="url(#floor)" stroke="#22d3ee" stroke-opacity=".16" stroke-width="1.5"><g class="run">${gridLines}</g></g>` +
  cube(110, 180, 34, '#22d3ee', 'f1') +
  cube(1380, 140, 28, '#e879f9', 'f2') +
  cube(1450, 430, 18, '#a3e635', 'f3') +
  cube(60, 470, 16, '#818cf8', 'f2') +
  cube(1240, 300, 12, '#fbbf24', 'f1') +
  `</svg>`

const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'voxel-grid', glass: { blur: 0, tint: '#070b16', opacity: 0.35 } },
}

const block = { radius: 3, borderWidth: 1, padding: 12 } as const

// ---------- the crew drawing ----------
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function bot(i: number, w: Worker): string {
  const busy = w.task !== undefined
  const done = !busy && w.done !== undefined
  const mark = w.failed ? '#f43f5e' : '#a3e635'
  const c = done ? mark : NEON[i]
  const status = busy
    ? esc((w.task ?? '').slice(0, 13))
    : done
      ? w.failed
        ? '✗ FAILED'
        : '✓ DONE'
      : 'IDLE'
  const d = `animation-delay:-${(i * 0.7).toFixed(1)}s`
  const badge = done
    ? `<g class="badge"><rect x="17" y="-14" width="22" height="20" fill="${mark}"/>` +
      `<rect x="17" y="-14" width="22" height="4" fill="#fff" opacity=".35"/>` +
      (w.failed
        ? `<path d="M22 -9 L34 3 M34 -9 L22 3" stroke="#070b16" stroke-width="4"/>`
        : `<path d="M21 -4 L26 1 L35 -9" stroke="#070b16" stroke-width="4" fill="none"/>`) +
      `</g>`
    : ''
  return (
    `<g transform="translate(${14 + i * 96},14)">` +
    `<ellipse cx="28" cy="150" rx="26" ry="5" fill="${c}" opacity="${busy || done ? 0.6 : 0.3}" class="pad" style="${d}"/>` +
    badge +
    `<g class="${busy ? 'work' : done ? (w.failed ? 'bob' : 'hop') : 'bob'}" style="${done ? '' : d}">` +
    // antenna
    `<rect x="26" y="16" width="4" height="12" fill="#3a4560"/>` +
    `<rect x="23" y="8" width="10" height="10" fill="${c}" class="pulse" style="${d}"/>` +
    // head cube
    `<polygon points="10,36 18,28 54,28 46,36" fill="#7d8aa8"/>` +
    `<polygon points="46,36 54,28 54,64 46,72" fill="#3a4560"/>` +
    `<rect x="10" y="36" width="36" height="36" fill="#56637f"/>` +
    `<rect x="14" y="47" width="28" height="11" fill="#0b1020"/>` +
    `<rect x="16" y="49" width="10" height="7" fill="${c}" class="eye" style="${d}"/>` +
    `<rect x="30" y="49" width="10" height="7" fill="${c}" class="eye" style="${d}"/>` +
    // body
    `<rect x="12" y="74" width="32" height="40" fill="#46526e"/>` +
    `<rect x="38" y="74" width="6" height="40" fill="#000" opacity=".25"/>` +
    `<rect x="20" y="82" width="14" height="10" fill="#0b1020"/>` +
    `<rect x="22" y="84" width="${busy ? 10 : 4}" height="6" fill="${c}"/>` +
    `<rect x="12" y="104" width="32" height="4" fill="${c}" opacity=".5"/>` +
    // arms
    `<rect x="2" y="76" width="10" height="30" fill="#5d6a88"/>` +
    `<g class="${busy ? 'swing' : ''}">` +
    `<rect x="44" y="76" width="10" height="30" fill="#5d6a88"/>` +
    (busy
      ? `<rect x="51" y="70" width="4" height="40" fill="#8b6b3d"/><rect x="43" y="64" width="22" height="8" fill="${c}"/>`
      : '') +
    `</g>` +
    // legs
    `<rect x="15" y="114" width="11" height="24" fill="#323c55"/>` +
    `<rect x="30" y="114" width="11" height="24" fill="#323c55"/>` +
    `<rect x="13" y="136" width="14" height="6" fill="#1b2130"/>` +
    `<rect x="29" y="136" width="14" height="6" fill="#1b2130"/>` +
    `</g>` +
    `<text x="28" y="174" text-anchor="middle" fill="${c}" font-family="monospace" font-size="13" font-weight="bold">${w.name}</text>` +
    `<text x="28" y="190" text-anchor="middle" fill="${done ? mark : busy ? '#e6f6ff' : '#8aa0b8'}" font-family="monospace" font-size="10" font-weight="${done ? 'bold' : 'normal'}">${status}</text>` +
    (done
      ? `<text x="28" y="204" text-anchor="middle" fill="#8aa0b8" font-family="monospace" font-size="9">${esc((w.done ?? '').slice(0, 14))}</text>`
      : '') +
    `</g>`
  )
}

function crewSvg(list: Worker[]): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 232" width="500" height="232">` +
    `<style>` +
    `.bob{animation:bob 3s ease-in-out infinite}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}` +
    `.work{animation:wk .7s ease-in-out infinite}@keyframes wk{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}` +
    `.eye{animation:blink 5s infinite}@keyframes blink{0%,94%,100%{opacity:1}96%{opacity:.1}}` +
    `.pulse{animation:pl 2.4s ease-in-out infinite}@keyframes pl{0%,100%{opacity:1}50%{opacity:.45}}` +
    `.pad{animation:pl 3s ease-in-out infinite}` +
    `.hop{animation:hop .9s ease-out 3}@keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px)}}` +
    `.badge{animation:pop .5s ease-out 1,bb 1.6s ease-in-out .5s infinite}@keyframes pop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes bb{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}` +
    `.swing{transform-origin:49px 78px;animation:sw .7s ease-in-out infinite}@keyframes sw{0%,100%{transform:rotate(-35deg)}50%{transform:rotate(15deg)}}` +
    `</style>` +
    `<rect width="500" height="232" rx="4" fill="#070b16"/>` +
    `<g stroke="#22d3ee" stroke-opacity=".08">` +
    Array.from({ length: 13 }, (_, k) => `<line x1="${k * 40 + 10}" y1="0" x2="${k * 40 + 10}" y2="232"/>`).join('') +
    Array.from({ length: 6 }, (_, k) => `<line x1="0" y1="${k * 40 + 7}" x2="500" y2="${k * 40 + 7}"/>`).join('') +
    `</g>` +
    `<rect x="0" y="162" width="500" height="2" fill="#22d3ee" opacity=".35"/>` +
    list.map((w, i) => bot(i, w)).join('') +
    `</svg>`
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    try {
      await $.theme.set({
        ...LOOK,
        style: {
          Text: { lineHeight: 22 },
          Heading: { color: '#22d3ee', letterSpacing: 1 },
          UserMessage: { ...block, backgroundColor: '#1a1530', borderColor: '#e879f9', color: '#f4eaff' },
          AssistantMessage: { ...block, backgroundColor: '#0c1426', borderColor: '#1f6f86', color: '#e6f6ff' },
          ToolUse: { fontFamily: ['mono'], color: '#a5f3fc', backgroundColor: '#0b1220', radius: 2, paddingX: 8 },
        },
      })
    } catch (error) {
      $.ui.log(String(error))
      await $.theme.set(LOOK)
    }

    await $.command.register({ name: 'crew', description: 'Show the Block Crew pane' })
    // Fresh session: everyone starts idle.
    await update($, crew, list => list.map(w => ({ name: w.name })))
    void $.ui.open({ id: PANE, title: 'Block Crew' })

    return next(e)
  })

  on('command.run', { command: 'crew' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Block Crew' })
    return { text: 'Block Crew pane opened.' }
  })

  // When a subagent is launched, the first idle bot picks up the job.
  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    const jobId = e.tool_use_id
    const task = (e.description || 'task').toUpperCase()
    await update($, crew, list => {
      const idx = list.findIndex(w => w.task === undefined)
      return idx < 0 ? list : list.map((w, i) => (i === idx ? { ...w, task, jobId } : w))
    })
    let failed = true
    try {
      const ran = await next(e)
      failed = ran.deny !== undefined || ran.isError === true
      return ran
    } finally {
      // Show DONE (or FAILED) for a few seconds, then back to IDLE.
      await update($, crew, list =>
        list.map(w => (w.jobId === jobId ? { name: w.name, jobId, done: task, failed } : w)),
      )
      $.clock.after(DONE_MS, () => {
        void update($, crew, list =>
          list.map(w => (w.jobId === jobId && w.task === undefined ? { name: w.name } : w)),
        )
      })
    }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    return <Svg source={SCENE} alt="A neon grid horizon with floating voxel cubes" isInteractive />
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const list = await read($, crew)
    const idle = list.filter(w => w.task === undefined).length
    const header = `BLOCK CREW · ${list.length} UNITS · ${idle} IDLE`

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Text bold color="cyan">{header}</Text>
          {list.map(w => (
            <Text dimColor={w.task === undefined}>
              [■] {w.name.padEnd(5)} {w.task ?? (w.done !== undefined ? (w.failed ? '✗ failed: ' : '✓ done: ') + w.done : 'idle · awaiting task')}
            </Text>
          ))}
        </Box>
      )
    }

    const { Box, Text, Svg } = $.ui.resolve(e)
    const roster = list.map(w => `${w.name}: ${w.task ?? 'idle'}`).join(', ')
    return (
      <Box flexDirection="column" gap={1}>
        <Text bold color="#22d3ee">{header}</Text>
        <Svg source={crewSvg(list)} alt={`Five blocky worker bots. ${roster}`} isInteractive />
        <Text dimColor>
          {idle === list.length
            ? 'All units standing by. Ask me to run work in parallel and a bot picks up each job.'
            : 'Units at work. They return to idle when their job finishes.'}
        </Text>
      </Box>
    )
  })
}
