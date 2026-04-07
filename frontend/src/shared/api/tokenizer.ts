import { apiGet, apiPost } from './client';
import type { TokenizeRequest, TokenizeResponse, TokenizerInfo } from '../types/tokenizer';

export async function tokenize(request: TokenizeRequest): Promise<TokenizeResponse> {
  return apiPost<TokenizeResponse>('/tokenize', request);
}

export async function listTokenizers(): Promise<TokenizerInfo[]> {
  return apiGet<TokenizerInfo[]>('/tokenizers');
}
