export interface LogitToken {
  id: number;
  text: string;
  logit: number;
}

export interface LogitSnapshot {
  id: string;
  model: string;
  prompt: string;
  context_tokens: number[];
  previous_output_tokens: number[];
  vocab_size: number;
  tokens: LogitToken[];
}

export interface SamplingParams {
  temperature: number;
  top_k: number;
  top_p: number;
  repetition_penalty: number;
}

export interface TokenProbability {
  id: number;
  text: string;
  logit: number;
  probability: number;
  is_filtered: boolean;
}

export interface SamplingStage {
  name: string;
  tokens: TokenProbability[];
  cumulative_probabilities: number[];
  cutoff_index: number | null;
}

export interface SnapshotInfo {
  id: string;
  prompt: string;
  model: string;
  token_count: number;
}

export interface SamplingResponse {
  snapshot_id: string;
  prompt: string;
  params: SamplingParams;
  stages: SamplingStage[];
  selected_token: TokenProbability;
  random_value: number;
}
