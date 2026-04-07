import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { TokenInfo } from '../../shared/types/tokenizer';

const TOKEN_COLORS = [
  'bg-blue-500/30 border-blue-500/50',
  'bg-green-500/30 border-green-500/50',
  'bg-amber-500/30 border-amber-500/50',
  'bg-rose-500/30 border-rose-500/50',
  'bg-purple-500/30 border-purple-500/50',
  'bg-cyan-500/30 border-cyan-500/50',
  'bg-orange-500/30 border-orange-500/50',
  'bg-teal-500/30 border-teal-500/50',
  'bg-pink-500/30 border-pink-500/50',
  'bg-lime-500/30 border-lime-500/50',
  'bg-indigo-500/30 border-indigo-500/50',
  'bg-yellow-500/30 border-yellow-500/50',
];

interface TooltipProps {
  token: TokenInfo;
  anchorRect: DOMRect;
}

function Tooltip({ token, anchorRect }: TooltipProps) {
  const top = anchorRect.top - 8;
  const left = anchorRect.left + anchorRect.width / 2;

  return createPortal(
    <div
      className="fixed z-[9999] -translate-x-1/2 -translate-y-full px-3 py-1.5 bg-slate-700 rounded-lg shadow-xl text-xs whitespace-nowrap border border-slate-600 pointer-events-none"
      style={{ top, left }}
    >
      <div className="text-slate-300">
        ID: <span className="text-white font-mono">{token.id}</span>
      </div>
      <div className="text-slate-300">
        Bytes: <span className="text-white font-mono">[{token.byte_offset[0]}, {token.byte_offset[1]}]</span>
      </div>
      <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-slate-700" />
    </div>,
    document.body,
  );
}

interface Props {
  tokens: TokenInfo[];
}

export function TokenDisplay({ tokens }: Props) {
  const [hovered, setHovered] = useState<{ token: TokenInfo; rect: DOMRect } | null>(null);

  if (tokens.length === 0) {
    return (
      <div className="text-slate-500 text-sm italic py-8 text-center">
        Type something above to see tokens
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1">
      {tokens.map((token) => {
        const colorClass = TOKEN_COLORS[token.index % TOKEN_COLORS.length];
        const isHovered = hovered?.token.index === token.index;
        const displayText = token.text
          .replace(/\n/g, '\\n')
          .replace(/\t/g, '\\t')
          .replace(/^ /, '\u00B7');

        return (
          <span
            key={token.index}
            className={`
              inline-block px-1.5 py-0.5 rounded border text-sm font-mono cursor-default
              transition-all duration-150
              ${colorClass}
              ${isHovered ? 'ring-2 ring-white/30 scale-105' : ''}
            `}
            onMouseEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHovered({ token, rect });
            }}
            onMouseLeave={() => setHovered(null)}
          >
            {displayText}
          </span>
        );
      })}

      {hovered && <Tooltip token={hovered.token} anchorRect={hovered.rect} />}
    </div>
  );
}
