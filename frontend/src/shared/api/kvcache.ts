import { apiGet } from './client';
import type { KVCacheIteration, ScenarioInfo } from '../types/kvcache';

export async function listScenarios(): Promise<ScenarioInfo[]> {
  return apiGet<ScenarioInfo[]>('/kvcache/scenarios');
}

export async function getAllIterations(scenarioId: string): Promise<KVCacheIteration[]> {
  return apiGet<KVCacheIteration[]>(`/kvcache/scenario/${scenarioId}/iterations`);
}
