import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { BlockStatus } from '../../shared/types/kvcache';
import { getBlockColor, PREFIX_CACHED_COLOR, FREE_COLOR, type BlockColor } from '../../shared/colors';

/**
 * Color blocks by LOGICAL block index -- same color scheme as tokenizer.
 * Block 0 = blue, Block 1 = emerald, Block 2 = amber, etc.
 * This creates visual continuity: tokens in B0 in the tokenizer
 * correspond to the blue blocks in the KV cache grid.
 */
function getBlockColorForStatus(block: BlockStatus): BlockColor {
  if (block.status === 'free') return FREE_COLOR;
  if (block.status === 'cached') return PREFIX_CACHED_COLOR;
  if (block.logical_id !== null) {
    return getBlockColor(block.logical_id);
  }
  return { bg: 'bg-slate-600/60', border: 'border-slate-500', text: 'text-slate-300', bgHex: '#64748b' };
}

interface TooltipProps {
  block: BlockStatus;
  rect: DOMRect;
}

function BlockTooltip({ block, rect }: TooltipProps) {
  return createPortal(
    <div
      className="fixed z-[9999] -translate-x-1/2 -translate-y-full px-3 py-2 bg-slate-700 rounded-lg shadow-xl text-xs border border-slate-600 pointer-events-none"
      style={{ top: rect.top - 8, left: rect.left + rect.width / 2 }}
    >
      <div className="text-slate-300">
        Physical: <span className="text-white font-mono">{block.physical_id}</span>
      </div>
      <div className="text-slate-300">
        Status: <span className="text-white font-mono">{block.status}</span>
      </div>
      {block.request_id && (
        <div className="text-slate-300">
          Request: <span className="text-white font-mono">{block.request_id}</span>
        </div>
      )}
      {block.logical_id !== null && (
        <div className="text-slate-300">
          Logical: <span className="text-white font-mono">{block.logical_id}</span>
        </div>
      )}
      {block.block_hash && (
        <div className="text-slate-300">
          Hash: <span className="text-purple-300 font-mono">{block.block_hash}</span>
        </div>
      )}
      {block.ref_count > 0 && (
        <div className="text-slate-300">
          Refs: <span className="text-white font-mono">{block.ref_count}</span>
        </div>
      )}
      <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-slate-700" />
    </div>,
    document.body,
  );
}

interface Props {
  blocks: BlockStatus[];
  columns?: number;
  highlightRequest?: string | null;
  changedBlocks?: Set<number>;
}

export function BlockGrid({ blocks, columns = 16, highlightRequest, changedBlocks }: Props) {
  const [hovered, setHovered] = useState<{ block: BlockStatus; rect: DOMRect } | null>(null);

  return (
    <div>
      <div
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {blocks.map((block) => {
          const color = getBlockColorForStatus(block);
          const colorClass = `${color.bg} ${color.border}`;
          const isHighlighted = highlightRequest && block.request_id === highlightRequest;
          const isDimmed = highlightRequest && block.request_id !== highlightRequest && block.status !== 'free';
          const isHovered = hovered?.block.physical_id === block.physical_id;
          const isChanged = changedBlocks?.has(block.physical_id) ?? false;

          return (
            <div
              key={block.physical_id}
              className={`
                aspect-square rounded-sm border cursor-default
                transition-all duration-200
                ${colorClass}
                ${isHighlighted ? 'ring-1 ring-white/50 scale-110 z-10' : ''}
                ${isDimmed ? 'opacity-30' : ''}
                ${isHovered ? 'ring-1 ring-white/40' : ''}
                ${isChanged && block.status === 'used' ? 'animate-pulse ring-1 ring-white/60' : ''}
                ${isChanged && block.status === 'cached' ? 'animate-pulse ring-1 ring-purple-300/60' : ''}
                ${isChanged && block.status === 'free' ? 'opacity-50' : ''}
              `}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setHovered({ block, rect });
              }}
              onMouseLeave={() => setHovered(null)}
            >
              {block.status !== 'free' && (
                <div className="w-full h-full flex flex-col items-center justify-center leading-none">
                  <span className="text-[7px] font-mono text-white/70">
                    {block.logical_id !== null ? `B${block.logical_id}` : block.physical_id}
                  </span>
                  {block.request_id && (
                    <span className="text-[6px] font-mono text-white/40">
                      {block.request_id.replace('req-', '')}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hovered && <BlockTooltip block={hovered.block} rect={hovered.rect} />}
    </div>
  );
}
