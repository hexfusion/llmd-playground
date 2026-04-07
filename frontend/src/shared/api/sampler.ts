import { apiGet, apiPost } from './client';
import type { SamplingParams, SamplingResponse, SnapshotInfo } from '../types/sampler';

export async function sample(
  snapshotId: string,
  params: SamplingParams,
): Promise<SamplingResponse> {
  return apiPost<SamplingResponse>('/sample', {
    snapshot_id: snapshotId,
    params,
  });
}

export async function listSnapshots(): Promise<SnapshotInfo[]> {
  return apiGet<SnapshotInfo[]>('/snapshots');
}
