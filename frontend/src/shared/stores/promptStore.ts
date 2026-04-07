import { create } from 'zustand';
import type { TokenInfo } from '../types/tokenizer';

/**
 * Single source of truth for the current prompt.
 * All three panels read from this store.
 *
 * Flow:
 *   User types text -> setText()
 *   Tokenizer panel tokenizes -> setTokens()
 *   KV cache panel reads tokenCount
 *   Sampler panel reads prompt text for inference
 */
interface PromptState {
  // Input
  text: string;
  model: string;
  chatTemplate: boolean;

  // Derived from tokenization (set by TokenizerPanel after API call)
  tokens: TokenInfo[];
  tokenCount: number;
  templatedText: string | null;

  // Inference status
  inferenceAvailable: boolean;

  // Actions
  setText: (text: string) => void;
  setModel: (model: string) => void;
  setChatTemplate: (on: boolean) => void;
  setTokens: (tokens: TokenInfo[], templatedText: string | null) => void;
  setInferenceAvailable: (available: boolean) => void;
}

export const usePromptStore = create<PromptState>((set) => ({
  text: 'The capital of France is',
  model: 'Qwen/Qwen2.5-7B-Instruct',
  chatTemplate: false,

  tokens: [],
  tokenCount: 0,
  templatedText: null,

  inferenceAvailable: false,

  setText: (text) => set({ text }),
  setModel: (model) => set({ model }),
  setChatTemplate: (chatTemplate) => set({ chatTemplate }),
  setTokens: (tokens, templatedText) =>
    set({ tokens, tokenCount: tokens.length, templatedText }),
  setInferenceAvailable: (inferenceAvailable) => set({ inferenceAvailable }),
}));
