import { lazy } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';

export interface PanelDefinition {
  id: string;
  title: string;
  description: string;
  zoomLevels: number[];
  references: string[];
  component: LazyExoticComponent<ComponentType>;
}

export const panels: PanelDefinition[] = [
  {
    id: 'tokenizer',
    title: 'Tokenizer',
    description: 'BPE tokenization visualization with chat template support',
    zoomLevels: [0, 2],
    references: ['vllm/transformers_utils/tokenizer.py'],
    component: lazy(() =>
      import('./tokenizer/TokenizerPanel').then((m) => ({ default: m.TokenizerPanel })),
    ),
  },
  {
    id: 'sampler',
    title: 'Sampler',
    description: 'Interactive sampling parameter playground',
    zoomLevels: [0, 2],
    references: ['vllm/v1/sample/sampler.py'],
    component: lazy(() =>
      import('./sampler/SamplerPanel').then((m) => ({ default: m.SamplerPanel })),
    ),
  },
];
