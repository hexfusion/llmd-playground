import type { BlockTable } from '../../shared/types/kvcache';

const PHASE_BADGE: Record<string, string> = {
  prefill: 'bg-yellow-600/50 text-yellow-200',
  decode: 'bg-blue-600/50 text-blue-200',
  finished: 'bg-green-600/50 text-green-200',
};

interface Props {
  tables: BlockTable[];
  highlightRequest: string | null;
  onHighlight: (requestId: string | null) => void;
}

export function BlockTables({ tables, highlightRequest, onHighlight }: Props) {
  if (tables.length === 0) {
    return (
      <div className="text-slate-500 text-xs italic">No active requests</div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {tables.map((table) => (
        <div
          key={table.request_id}
          className={`
            rounded-lg border px-3 py-2 cursor-pointer transition-all duration-150
            ${highlightRequest === table.request_id
              ? 'border-white/30 bg-slate-700/50'
              : 'border-slate-700 bg-slate-800/30 hover:border-slate-600'
            }
          `}
          onMouseEnter={() => onHighlight(table.request_id)}
          onMouseLeave={() => onHighlight(null)}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-mono text-white">{table.request_id}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded ${PHASE_BADGE[table.phase] ?? 'bg-slate-600'}`}>
              {table.phase}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 truncate mb-1">
            {table.prompt}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>Blocks: {table.physical_blocks.length}</span>
            <span>
              Logical [{table.logical_blocks.join(', ')}] &#8594; Physical [{table.physical_blocks.join(', ')}]
            </span>
          </div>
          {table.tokens_generated > 0 && (
            <div className="text-[10px] text-slate-500 mt-0.5">
              Tokens generated: {table.tokens_generated}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
