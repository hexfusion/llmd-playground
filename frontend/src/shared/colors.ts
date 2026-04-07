/**
 * Shared block color palette.
 * Tokens are grouped into blocks of 16. Each block gets a color.
 * The same colors appear in the tokenizer (token backgrounds)
 * and the KV cache grid (block fills).
 */

export const BLOCK_SIZE = 16;

export interface BlockColor {
  bg: string;        // tailwind bg class with opacity
  border: string;    // tailwind border class
  text: string;      // tailwind text class for labels
  bgHex: string;     // hex for SVG/canvas use
}

export const BLOCK_COLORS: BlockColor[] = [
  { bg: 'bg-blue-500/40', border: 'border-blue-400', text: 'text-blue-300', bgHex: '#3b82f6' },
  { bg: 'bg-emerald-500/40', border: 'border-emerald-400', text: 'text-emerald-300', bgHex: '#10b981' },
  { bg: 'bg-amber-500/40', border: 'border-amber-400', text: 'text-amber-300', bgHex: '#f59e0b' },
  { bg: 'bg-rose-500/40', border: 'border-rose-400', text: 'text-rose-300', bgHex: '#f43f5e' },
  { bg: 'bg-violet-500/40', border: 'border-violet-400', text: 'text-violet-300', bgHex: '#8b5cf6' },
  { bg: 'bg-cyan-500/40', border: 'border-cyan-400', text: 'text-cyan-300', bgHex: '#06b6d4' },
  { bg: 'bg-orange-500/40', border: 'border-orange-400', text: 'text-orange-300', bgHex: '#f97316' },
  { bg: 'bg-teal-500/40', border: 'border-teal-400', text: 'text-teal-300', bgHex: '#14b8a6' },
];

export const PREFIX_CACHED_COLOR: BlockColor = {
  bg: 'bg-purple-500/40', border: 'border-purple-400', text: 'text-purple-300', bgHex: '#a855f7',
};

export const FREE_COLOR: BlockColor = {
  bg: 'bg-slate-800/40', border: 'border-slate-700', text: 'text-slate-500', bgHex: '#334155',
};

export function getBlockColor(blockIndex: number): BlockColor {
  return BLOCK_COLORS[blockIndex % BLOCK_COLORS.length];
}

/**
 * Per-token shades within a block's color family.
 * Tokens in B0 (blue) alternate between lighter/darker blue.
 * Tokens in B1 (emerald) alternate between lighter/darker emerald.
 * This creates visual distinction between tokens while keeping
 * them clearly "part of" their block's color.
 */
export interface TokenShade {
  bg: string;
  border: string;
}

// Two shades per block color: lighter (even tokens) and darker (odd tokens)
const BLOCK_TOKEN_SHADES: [TokenShade, TokenShade][] = [
  // blue
  [{ bg: 'bg-blue-400/25', border: 'border-blue-400/40' },
   { bg: 'bg-blue-600/30', border: 'border-blue-500/50' }],
  // emerald
  [{ bg: 'bg-emerald-400/25', border: 'border-emerald-400/40' },
   { bg: 'bg-emerald-600/30', border: 'border-emerald-500/50' }],
  // amber
  [{ bg: 'bg-amber-400/25', border: 'border-amber-400/40' },
   { bg: 'bg-amber-600/30', border: 'border-amber-500/50' }],
  // rose
  [{ bg: 'bg-rose-400/25', border: 'border-rose-400/40' },
   { bg: 'bg-rose-600/30', border: 'border-rose-500/50' }],
  // violet
  [{ bg: 'bg-violet-400/25', border: 'border-violet-400/40' },
   { bg: 'bg-violet-600/30', border: 'border-violet-500/50' }],
  // cyan
  [{ bg: 'bg-cyan-400/25', border: 'border-cyan-400/40' },
   { bg: 'bg-cyan-600/30', border: 'border-cyan-500/50' }],
  // orange
  [{ bg: 'bg-orange-400/25', border: 'border-orange-400/40' },
   { bg: 'bg-orange-600/30', border: 'border-orange-500/50' }],
  // teal
  [{ bg: 'bg-teal-400/25', border: 'border-teal-400/40' },
   { bg: 'bg-teal-600/30', border: 'border-teal-500/50' }],
];

/**
 * Get the token shade based on which block it belongs to and its
 * position within that block. Alternates light/dark within the
 * block's color family.
 */
export function getTokenShade(blockIndex: number, positionInBlock: number): TokenShade {
  const shades = BLOCK_TOKEN_SHADES[blockIndex % BLOCK_TOKEN_SHADES.length];
  return shades[positionInBlock % 2];
}
