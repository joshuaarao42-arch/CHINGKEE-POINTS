/**
 * Original vintage-botanical illustrations, drawn procedurally as SVG.
 * Inspired by pressed-flower / herbarium plates — not traced from any source.
 */
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../lib/utils';

const INK = '#6b5a45';
const SAGE = '#8c9a7c';
const SAGE_DARK = '#4b6158';
const LEAF = '#5c766b';
const LAV = '#937f99';
const LAV_DARK = '#6a5671';
const PETAL = '#fbf6ea';
const PETAL_EDGE = '#b49e7c';
const OCHRE = '#c49a45';
const ROSE = '#c99191';
const ROSE_DARK = '#a8696b';

type IllProps = { className?: string; style?: CSSProperties };

/** Leaf pointing up from (0,0), length l, width w. */
const leafPath = (l: number, w: number) =>
  `M0 0 C${w / 2} ${-l * 0.28} ${w / 2} ${-l * 0.72} 0 ${-l} C${-w / 2} ${-l * 0.72} ${-w / 2} ${-l * 0.28} 0 0Z`;

const quad = (t: number, p0: number[], p1: number[], p2: number[]) => {
  const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0];
  const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1];
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 = pointing up
  return { x, y, angle };
};

function Leaf({
  x,
  y,
  angle,
  l,
  w,
  fill = SAGE,
  stroke = SAGE_DARK,
  vein = true,
}: {
  x: number;
  y: number;
  angle: number;
  l: number;
  w: number;
  fill?: string;
  stroke?: string;
  vein?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={leafPath(l, w)} fill={fill} stroke={stroke} strokeWidth={0.8} strokeLinejoin="round" />
      {vein && <path d={`M0 -1 L0 ${-l * 0.9}`} stroke={stroke} strokeWidth={0.6} opacity={0.7} />}
    </g>
  );
}

/* ───────── Fern frond ───────── */
export function Fern({ className, style }: IllProps) {
  const p0 = [62, 238];
  const p1 = [36, 120];
  const p2 = [74, 10];
  const n = 15;
  const leaflets = Array.from({ length: n }, (_, i) => {
    const t = 0.08 + (i / n) * 0.9;
    const { x, y, angle } = quad(t, p0, p1, p2);
    const l = 38 * (1 - t * 0.78);
    return { x, y, angle, l };
  });
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      <path d={`M${p0} Q${p1} ${p2}`} fill="none" stroke={SAGE_DARK} strokeWidth={1.6} strokeLinecap="round" />
      {leaflets.map((f, i) => (
        <g key={i}>
          <Leaf x={f.x} y={f.y} angle={f.angle - 68} l={f.l} w={f.l * 0.34} fill={i % 2 ? SAGE : '#7f8e70'} />
          <Leaf x={f.x} y={f.y} angle={f.angle + 68} l={f.l} w={f.l * 0.34} fill={i % 2 ? '#7f8e70' : SAGE} />
        </g>
      ))}
      <Leaf x={p2[0]} y={p2[1] + 4} angle={10} l={10} w={4} />
    </svg>
  );
}

/* ───────── Lavender ───────── */
export function Lavender({ className, style }: IllProps) {
  const stems = [
    { base: [60, 240], tip: [48, 30], ctrl: [58, 140] },
    { base: [62, 240], tip: [72, 44], ctrl: [64, 140] },
    { base: [64, 240], tip: [96, 70], ctrl: [74, 150] },
  ];
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      {stems.map((s, si) => {
        const buds = Array.from({ length: 13 }, (_, i) => {
          const t = 0.62 + (i / 13) * 0.38;
          return { ...quad(t, s.base, s.ctrl, s.tip), i };
        });
        return (
          <g key={si}>
            <path d={`M${s.base} Q${s.ctrl} ${s.tip}`} fill="none" stroke={SAGE_DARK} strokeWidth={1.2} />
            {buds.map((b) => (
              <g key={b.i} transform={`translate(${b.x} ${b.y}) rotate(${b.angle + (b.i % 2 ? 28 : -28)})`}>
                <ellipse cx={0} cy={-4} rx={2.6} ry={5} fill={b.i % 3 ? LAV : LAV_DARK} opacity={0.92} />
              </g>
            ))}
          </g>
        );
      })}
      <Leaf x={61} y={214} angle={-32} l={46} w={6} fill="#97a487" />
      <Leaf x={63} y={206} angle={30} l={40} w={6} fill="#97a487" />
    </svg>
  );
}

/* ───────── Chamomile ───────── */
function Blossom({ x, y, r, petals = 14 }: { x: number; y: number; r: number; petals?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse
          key={i}
          cx={0}
          cy={-r * 0.95}
          rx={r * 0.24}
          ry={r * 0.62}
          fill={PETAL}
          stroke={PETAL_EDGE}
          strokeWidth={0.6}
          transform={`rotate(${(360 / petals) * i})`}
        />
      ))}
      <circle r={r * 0.42} fill={OCHRE} stroke="#8a6a2a" strokeWidth={0.6} />
      <circle r={r * 0.2} cx={-r * 0.1} cy={-r * 0.1} fill="#dcb460" opacity={0.7} />
    </g>
  );
}

export function Chamomile({ className, style }: IllProps) {
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      <g fill="none" stroke={SAGE_DARK} strokeWidth={1.2} strokeLinecap="round">
        <path d="M64 242 Q60 160 42 58" />
        <path d="M64 242 Q70 150 92 86" />
        <path d="M63 200 Q50 170 30 128" />
      </g>
      {[
        [52, 180, -40],
        [70, 160, 36],
        [58, 120, -30],
        [80, 128, 40],
        [48, 92, -36],
      ].map(([x, y, a], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          {[0, 1, 2].map((k) => (
            <Leaf key={k} x={0} y={-k * 6} angle={k % 2 ? 30 : -30} l={10} w={3} vein={false} fill="#97a487" />
          ))}
        </g>
      ))}
      <Blossom x={42} y={52} r={15} />
      <Blossom x={92} y={82} r={12} />
      <Blossom x={30} y={124} r={9} petals={12} />
    </svg>
  );
}

/* ───────── Tea sprig (Camellia sinensis) ───────── */
export function TeaSprig({ className, style }: IllProps) {
  const p0 = [24, 236];
  const p1 = [78, 150];
  const p2 = [64, 18];
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const t = 0.16 + i * 0.12;
    const q = quad(t, p0, p1, p2);
    const side = i % 2 ? 1 : -1;
    return { ...q, a: q.angle + side * 52, l: 44 - i * 3.4 };
  });
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      <path d={`M${p0} Q${p1} ${p2}`} fill="none" stroke="#5b4a38" strokeWidth={2} strokeLinecap="round" />
      {leaves.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.a})`}>
          <path d={leafPath(l.l, l.l * 0.42)} fill={i % 2 ? LEAF : '#6e877a'} stroke={SAGE_DARK} strokeWidth={0.9} />
          <path d={`M0 -1 L0 ${-l.l * 0.92}`} stroke="#dce5de" strokeWidth={0.7} opacity={0.7} />
          {[0.3, 0.5, 0.7].map((v) => (
            <g key={v} stroke="#dce5de" strokeWidth={0.5} opacity={0.55}>
              <path d={`M0 ${-l.l * v} l${l.l * 0.13} ${-l.l * 0.1}`} />
              <path d={`M0 ${-l.l * v} l${-l.l * 0.13} ${-l.l * 0.1}`} />
            </g>
          ))}
        </g>
      ))}
      {/* Bud + flower */}
      <g transform="translate(64 18)">
        <path d={leafPath(18, 8)} fill="#7f957f" stroke={SAGE_DARK} strokeWidth={0.8} transform="rotate(8)" />
      </g>
      <g transform="translate(78 150)">
        {Array.from({ length: 5 }, (_, i) => (
          <circle key={i} cx={0} cy={-7} r={6.5} fill={PETAL} stroke={PETAL_EDGE} strokeWidth={0.7} transform={`rotate(${i * 72})`} />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <circle key={i} cx={Math.cos(i) * 3} cy={Math.sin(i * 1.7) * 3} r={1} fill={OCHRE} />
        ))}
      </g>
    </svg>
  );
}

/* ───────── Queen Anne's lace ───────── */
export function Lace({ className, style }: IllProps) {
  const hub = [64, 92];
  const rays = Array.from({ length: 11 }, (_, i) => {
    const a = (-150 + (i * 120) / 10) * (Math.PI / 180);
    return [hub[0] + Math.cos(a) * 46, hub[1] + Math.sin(a) * 40];
  });
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      <path d={`M64 242 Q60 170 ${hub}`} fill="none" stroke={SAGE_DARK} strokeWidth={1.3} />
      {rays.map(([x, y], i) => (
        <g key={i}>
          <path d={`M${hub} L${x} ${y}`} stroke={SAGE_DARK} strokeWidth={0.7} />
          {Array.from({ length: 9 }, (_, k) => {
            const a = (k / 9) * Math.PI * 2;
            return <circle key={k} cx={x + Math.cos(a) * 5} cy={y + Math.sin(a) * 4 - 2} r={1.6} fill={PETAL} stroke={PETAL_EDGE} strokeWidth={0.4} />;
          })}
        </g>
      ))}
      {[150, 180, 205].map((y, i) => (
        <g key={y} transform={`translate(${62 + (i % 2 ? 2 : -2)} ${y}) rotate(${i % 2 ? 50 : -50})`}>
          {[0, 1, 2, 3].map((k) => (
            <Leaf key={k} x={0} y={-k * 7} angle={k % 2 ? 35 : -35} l={12 - k * 2} w={4} vein={false} fill="#97a487" />
          ))}
        </g>
      ))}
    </svg>
  );
}

/* ───────── Rose bud ───────── */
export function RoseBud({ className, style }: IllProps) {
  return (
    <svg viewBox="0 0 130 245" className={className} style={style} aria-hidden>
      <path d="M66 242 Q70 150 62 62" fill="none" stroke={SAGE_DARK} strokeWidth={1.8} />
      <Leaf x={68} y={176} angle={58} l={40} w={22} fill="#7f8e70" />
      <Leaf x={67} y={130} angle={-55} l={36} w={20} fill={SAGE} />
      <g transform="translate(62 58)">
        <path d="M-15 4 C-18 -14 -6 -30 0 -32 C6 -30 18 -14 15 4 C8 12 -8 12 -15 4Z" fill={ROSE} stroke={ROSE_DARK} strokeWidth={0.9} />
        <path d="M-8 -2 C-10 -16 -2 -24 2 -26 C6 -20 10 -12 6 -2" fill="none" stroke={ROSE_DARK} strokeWidth={0.8} />
        <path d="M-15 4 C-10 -4 -4 -2 0 6 C4 -2 10 -4 15 4" fill="#9aa889" stroke={SAGE_DARK} strokeWidth={0.8} />
      </g>
    </svg>
  );
}

/* ───────── Postmark ───────── */
export function Postmark({ className, label = 'CHINGKEETEA · TEA ROOM ·' }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <path id="pm-circle" d="M60 60 m-42 0 a42 42 0 1 1 84 0 a42 42 0 1 1 -84 0" />
      </defs>
      <g fill="none" stroke={INK} opacity={0.55}>
        <circle cx={60} cy={60} r={52} strokeWidth={2} />
        <circle cx={60} cy={60} r={33} strokeWidth={1.2} />
      </g>
      <text fill={INK} opacity={0.6} fontSize={10.5} fontFamily="Courier Prime, monospace" fontWeight={700} letterSpacing={2}>
        <textPath href="#pm-circle">{label}</textPath>
      </text>
      <path d="M48 52 c6-10 18-10 24 0 -4 10-14 14-24 0z" fill={LEAF} opacity={0.55} />
      <text x={60} y={78} textAnchor="middle" fill={INK} opacity={0.6} fontSize={9} fontFamily="Courier Prime, monospace">
        EST.
      </text>
    </svg>
  );
}

/* ───────── Small vine divider ───────── */
export function VineDivider({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 24" className={cn('text-sepia', className)} aria-hidden>
      <path d="M8 12 H96 M144 12 H232" stroke="currentColor" strokeOpacity={0.35} strokeWidth={1} />
      <g transform="translate(120 12)">
        <Leaf x={0} y={2} angle={-60} l={14} w={6} fill={SAGE} vein={false} />
        <Leaf x={0} y={2} angle={60} l={14} w={6} fill={SAGE} vein={false} />
        <circle r={3} fill={OCHRE} />
      </g>
    </svg>
  );
}

export const ILLUSTRATIONS = { Fern, Lavender, Chamomile, TeaSprig, Lace, RoseBud } as const;
export type IllustrationName = keyof typeof ILLUSTRATIONS;

/* ───────── Torn paper ───────── */

/** Mount once: shared SVG filter that gives paper pieces deckled, torn edges. */
export function PaperDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <filter id="ck-torn" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="4" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

const PAPER_TONES = {
  parchment: 'card',
  kraft: 'kraft',
  sage: 'bg-mint-100',
  white: 'bg-[#fbf7ee]',
} as const;

/**
 * A piece of torn paper. Only the background layer gets the torn filter,
 * so text and controls inside stay crisp.
 */
export function Paper({
  children,
  className,
  tone = 'parchment',
  rotate = 0,
  tape,
  as: Tag = 'div',
}: {
  children?: ReactNode;
  className?: string;
  tone?: keyof typeof PAPER_TONES;
  rotate?: number;
  tape?: 'top' | 'corner';
  as?: 'div' | 'section' | 'article' | 'aside';
}) {
  return (
    <Tag className={cn('relative', className)} style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}>
      <div
        aria-hidden
        className={cn('absolute inset-0 rounded-[3px] border-0', PAPER_TONES[tone])}
        style={{ filter: 'url(#ck-torn) drop-shadow(0 8px 10px rgb(40 30 15 / 0.22))' }}
      />
      {tape === 'top' && <span className="tape -top-3 left-1/2 z-10 -translate-x-1/2 -rotate-2" />}
      {tape === 'corner' && <span className="tape -top-2 -right-5 z-10 rotate-[38deg]" />}
      <div className="relative">{children}</div>
    </Tag>
  );
}

/** A pressed-specimen card: illustration on torn paper with a typewriter caption. */
export function Specimen({
  name,
  caption,
  className,
  rotate = 0,
  tone = 'parchment',
  tape,
}: {
  name: IllustrationName;
  caption?: string;
  className?: string;
  rotate?: number;
  tone?: keyof typeof PAPER_TONES;
  tape?: 'top' | 'corner';
}) {
  const Ill = ILLUSTRATIONS[name];
  return (
    <Paper className={className} rotate={rotate} tone={tone} tape={tape}>
      <div className="flex h-full flex-col items-center px-3 pt-4 pb-3">
        <Ill className="h-full min-h-0 w-auto flex-1" />
        {caption && <p className="mt-1 font-mono text-[10px] tracking-[0.18em] text-sepia uppercase">{caption}</p>}
      </div>
    </Paper>
  );
}
