import type { TokenProbability } from '../../shared/types/sampler';

interface Props {
  tokens: TokenProbability[];
  maxTokens?: number;
  selectedTokenId?: number;
}

export function ProbabilityChart({ tokens, maxTokens = 15, selectedTokenId }: Props) {
  const visible = tokens.filter((t) => !t.is_filtered).slice(0, maxTokens);
  const maxProb = Math.max(...visible.map((t) => t.probability), 0.01);

  if (visible.length === 0) {
    return (
      <div className="text-slate-500 text-sm italic py-8 text-center">
        No tokens to display
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      {visible.map((token) => {
        const widthPct = (token.probability / maxProb) * 100;
        const isSelected = token.id === selectedTokenId;

        return (
          <div key={`${token.id}-${token.text}`} className="flex items-center gap-2 h-6">
            <span className="w-20 text-right text-xs font-mono text-slate-400 truncate shrink-0">
              {token.text}
            </span>
            <div className="flex-1 h-4 bg-slate-800 rounded overflow-hidden relative">
              <div
                className={`
                  h-full rounded
                  ${isSelected ? 'bg-amber-400' : 'bg-blue-500/70'}
                `}
                style={{
                  width: `${widthPct}%`,
                  transition: 'width 150ms ease-out',
                }}
              />
            </div>
            <span className="w-14 text-right text-xs font-mono text-slate-500 shrink-0">
              {(token.probability * 100).toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
