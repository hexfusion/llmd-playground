import type { SamplingParams } from '../../shared/types/sampler';

interface Props {
  params: SamplingParams;
  onChange: (params: SamplingParams) => void;
}

interface SliderConfig {
  key: keyof SamplingParams;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const SLIDERS: SliderConfig[] = [
  { key: 'temperature', label: 'Temperature', min: 0, max: 2, step: 0.05, format: (v) => v.toFixed(2) },
  { key: 'top_k', label: 'Top-k', min: -1, max: 50, step: 1, format: (v) => v === -1 ? 'off' : String(v) },
  { key: 'top_p', label: 'Top-p', min: 0.05, max: 1, step: 0.05, format: (v) => v.toFixed(2) },
  { key: 'repetition_penalty', label: 'Rep. penalty', min: 1, max: 2, step: 0.05, format: (v) => v.toFixed(2) },
];

export function SamplingSliders({ params, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
      {SLIDERS.map((s) => (
        <div key={s.key} className="flex flex-col gap-0.5">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">{s.label}</span>
            <span className="text-white font-mono">{s.format(params[s.key])}</span>
          </div>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={params[s.key]}
            onChange={(e) =>
              onChange({ ...params, [s.key]: parseFloat(e.target.value) })
            }
            className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer accent-blue-500"
          />
        </div>
      ))}
    </div>
  );
}
