import { apiGet, apiPost } from './client';

export interface InferenceStatus {
  available: boolean;
  vllm_url: string;
}

export interface InferenceLogitsResponse {
  tokens: { text: string; logit: number }[];
  selected_text: string;
  prompt: string;
  model: string;
}

export async function checkInferenceStatus(): Promise<InferenceStatus> {
  return apiGet<InferenceStatus>('/inference/status');
}

export async function inferLogits(
  prompt: string,
  model: string = 'Qwen/Qwen2.5-7B-Instruct-AWQ',
  topN: number = 100,
): Promise<InferenceLogitsResponse> {
  return apiPost<InferenceLogitsResponse>('/inference/logits', {
    prompt,
    model,
    top_n: topN,
  });
}
