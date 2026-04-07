import type { KVCacheIteration } from '../../shared/types/kvcache';
import { BLOCK_COLORS } from '../../shared/colors';

const REQUEST_COLOR_MAP: Record<string, number> = {
  'req-A': 0,
  'req-B': 1,
  'req-C': 2,
  'req-D': 3,
};

interface Props {
  iterations: KVCacheIteration[];
  currentIter: number;
}

interface RequestLifecycle {
  id: string;
  arriveIter: number;
  finishIter: number;
  prefillEnd: number;
  prompt: string;
}

function extractLifecycles(iterations: KVCacheIteration[]): RequestLifecycle[] {
  const requests = new Map<string, RequestLifecycle>();

  for (const iter of iterations) {
    for (const event of iter.events) {
      const arriveMatch = event.match(/^(req-\w+) arrives: "(.+)"/);
      if (arriveMatch) {
        requests.set(arriveMatch[1], {
          id: arriveMatch[1],
          arriveIter: iter.iteration,
          finishIter: -1,
          prefillEnd: iter.iteration,
          prompt: arriveMatch[2],
        });
      }

      const prefillMatch = event.match(/^(req-\w+): prefill complete/);
      if (prefillMatch) {
        const req = requests.get(prefillMatch[1]);
        if (req) req.prefillEnd = iter.iteration;
      }

      const finishMatch = event.match(/^(req-\w+): FINISHED/);
      if (finishMatch) {
        const req = requests.get(finishMatch[1]);
        if (req) req.finishIter = iter.iteration;
      }
    }
  }

  return Array.from(requests.values()).sort((a, b) => a.arriveIter - b.arriveIter);
}

export function RequestTimeline({ iterations, currentIter }: Props) {
  const lifecycles = extractLifecycles(iterations);
  const maxIter = iterations.length - 1;

  if (lifecycles.length === 0) return null;

  return (
    <div className="flex flex-col gap-1">
      <div className="text-[10px] text-slate-500 mb-0.5">Request Lifecycle</div>

      {lifecycles.map((req) => {
        const colorIdx = REQUEST_COLOR_MAP[req.id] ?? 0;
        const colors = BLOCK_COLORS[colorIdx];
        const startPct = (req.arriveIter / maxIter) * 100;
        const prefillEndPct = (req.prefillEnd / maxIter) * 100;
        const finishPct = req.finishIter >= 0
          ? (req.finishIter / maxIter) * 100
          : (maxIter / maxIter) * 100;
        const cursorPct = (currentIter / maxIter) * 100;

        const isActive = currentIter >= req.arriveIter &&
          (req.finishIter < 0 || currentIter <= req.finishIter);

        return (
          <div key={req.id} className="flex items-center gap-2 h-5">
            <span className={`w-12 text-[10px] font-mono shrink-0 ${colors.text} ${isActive ? '' : 'opacity-40'}`}>
              {req.id}
            </span>
            <div className="flex-1 h-3 bg-slate-800 rounded-full relative overflow-hidden">
              {/* Prefill phase */}
              <div
                className={`absolute top-0 h-full rounded-l-full ${colors.bg} border-y ${colors.border} opacity-80`}
                style={{
                  left: `${startPct}%`,
                  width: `${Math.max(prefillEndPct - startPct, 1)}%`,
                  transition: 'opacity 200ms',
                }}
              >
                <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white/60">P</span>
              </div>
              {/* Decode phase */}
              <div
                className={`absolute top-0 h-full ${colors.bg} border-y ${colors.border}`}
                style={{
                  left: `${prefillEndPct}%`,
                  width: `${Math.max(finishPct - prefillEndPct, 0)}%`,
                  borderRadius: req.finishIter >= 0 ? '0 9999px 9999px 0' : '0',
                  transition: 'opacity 200ms',
                }}
              >
                <span className="absolute inset-0 flex items-center justify-center text-[7px] text-white/60">D</span>
              </div>
              {/* Cursor */}
              <div
                className="absolute top-0 w-0.5 h-full bg-white/60"
                style={{ left: `${cursorPct}%`, transition: 'left 100ms' }}
              />
            </div>
          </div>
        );
      })}

      {/* Iteration markers */}
      <div className="flex items-center gap-2">
        <span className="w-12 shrink-0" />
        <div className="flex-1 flex justify-between text-[8px] text-slate-600 px-0.5">
          <span>0</span>
          <span>{Math.floor(maxIter / 4)}</span>
          <span>{Math.floor(maxIter / 2)}</span>
          <span>{Math.floor(maxIter * 3 / 4)}</span>
          <span>{maxIter}</span>
        </div>
      </div>
    </div>
  );
}
