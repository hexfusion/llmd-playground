import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { TokenInfo } from '../../shared/types/tokenizer';
import { BLOCK_SIZE, getBlockColor, getTokenShade } from '../../shared/colors';

interface TooltipProps {
  token: TokenInfo;
  blockIndex: number;
  anchorRect: DOMRect;
}

function Tooltip({ token, blockIndex, anchorRect }: TooltipProps) {
  const top = anchorRect.top - 8;
  const left = anchorRect.left + anchorRect.width / 2;

  return createPortal(
    <div
      className="fixed z-[9999] -translate-x-1/2 -translate-y-full px-3 py-1.5 bg-slate-700 rounded-lg shadow-xl text-xs whitespace-nowrap border border-slate-600 pointer-events-none"
      style={{ top, left }}
    >
      <div className="text-slate-300">
        Token ID: <span className="text-white font-mono">{token.id}</span>
      </div>
      <div className="text-slate-300">
        Position: <span className="text-white font-mono">{token.index}</span> of block <span className="text-white font-mono">{blockIndex}</span>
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
  const [hovered, setHovered] = useState<{ token: TokenInfo; blockIndex: number; rect: DOMRect } | null>(null);

  if (tokens.length === 0) {
    return (
      <div className="text-slate-500 text-sm italic py-4 text-center">
        Type something above to see tokens
      </div>
    );
  }

  // Group tokens into blocks of 16
  const numBlocks = Math.ceil(tokens.length / BLOCK_SIZE);
  const blocks: TokenInfo[][] = [];
  for (let b = 0; b < numBlocks; b++) {
    blocks.push(tokens.slice(b * BLOCK_SIZE, (b + 1) * BLOCK_SIZE));
  }

  return (
    <div className="flex flex-col gap-1.5">
      {blocks.map((blockTokens, blockIdx) => {
        const color = getBlockColor(blockIdx);
        return (
          <div key={blockIdx} className="flex items-start gap-1.5">
            {/* Block label */}
            <div className={`text-[9px] font-mono ${color.text} w-8 pt-1 text-right shrink-0 opacity-70`}>
              B{blockIdx}
            </div>
            {/* Tokens in this block */}
            <div className={`flex flex-wrap gap-0.5 flex-1 rounded px-1 py-0.5 border border-dashed ${color.border}/30`}>
              {blockTokens.map((token, posInBlock) => {
                const shade = getTokenShade(blockIdx, posInBlock);
                const isHovered = hovered?.token.index === token.index;
                const displayText = token.text
                  .replace(/\n/g, '\\n')
                  .replace(/\t/g, '\\t')
                  .replace(/^ /, '\u00B7');

                return (
                  <span
                    key={token.index}
                    className={`
                      inline-block px-1 py-0.5 rounded border text-xs font-mono cursor-default
                      transition-all duration-150
                      ${shade.bg} ${shade.border}
                      ${isHovered ? 'ring-1 ring-white/40 scale-105' : ''}
                    `}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHovered({ token, blockIndex: blockIdx, rect });
                    }}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {displayText}
                  </span>
                );
              })}
              {/* Show empty slots in partial block */}
              {blockIdx === numBlocks - 1 && blockTokens.length < BLOCK_SIZE && (
                <span className="text-[9px] text-slate-600 self-center ml-1">
                  +{BLOCK_SIZE - blockTokens.length} empty
                </span>
              )}
            </div>
          </div>
        );
      })}

      {hovered && (
        <Tooltip
          token={hovered.token}
          blockIndex={hovered.blockIndex}
          anchorRect={hovered.rect}
        />
      )}
    </div>
  );
}
