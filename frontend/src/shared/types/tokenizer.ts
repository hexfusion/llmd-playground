export interface TokenInfo {
  id: number;
  text: string;
  byte_offset: [number, number];
  index: number;
}

export interface TokenizeRequest {
  text: string;
  model: string;
  apply_chat_template?: boolean;
}

export interface TokenizeResponse {
  tokens: TokenInfo[];
  token_count: number;
  model: string;
  templated_text: string | null;
}

export interface TokenizerInfo {
  model_id: string;
  vocab_size: number;
  has_chat_template: boolean;
}
