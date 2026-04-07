import json
from pathlib import Path

import numpy as np

from llmd_playground.models.schemas import (
    LogitSnapshot,
    SamplingParams,
    SamplingResponse,
    SamplingStage,
    TokenProbability,
)

DATA_DIR = Path(__file__).parent.parent / "data" / "logits"


def stable_softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exp_shifted = np.exp(shifted)
    return exp_shifted / np.sum(exp_shifted)


def _to_token_probs(
    token_ids: list[int],
    token_texts: list[str],
    logits: np.ndarray,
    mask: np.ndarray | None = None,
) -> list[TokenProbability]:
    probs = stable_softmax(logits if mask is None else np.where(mask, logits, -np.inf))
    result = []
    for i in range(len(token_ids)):
        is_filtered = mask is not None and not mask[i]
        result.append(
            TokenProbability(
                id=token_ids[i],
                text=token_texts[i],
                logit=float(logits[i]),
                probability=0.0 if is_filtered else float(probs[i]),
                is_filtered=is_filtered,
            )
        )
    result.sort(key=lambda t: t.probability, reverse=True)
    return result


class SamplerService:
    def __init__(self) -> None:
        self._snapshots: dict[str, LogitSnapshot] = {}

    def load_snapshots(self) -> None:
        if not DATA_DIR.exists():
            return
        for path in DATA_DIR.glob("*.json"):
            with open(path) as f:
                data = json.load(f)
                snapshot = LogitSnapshot(**data)
                self._snapshots[snapshot.id] = snapshot

    def find_best_snapshot(self, prompt: str) -> str | None:
        """Find the snapshot whose prompt best matches the input by keyword overlap."""
        if not self._snapshots:
            return None

        prompt_words = set(prompt.lower().split())
        best_id = None
        best_score = -1

        for snapshot in self._snapshots.values():
            snapshot_words = set(snapshot.prompt.lower().split())
            overlap = len(prompt_words & snapshot_words)
            if overlap > best_score:
                best_score = overlap
                best_id = snapshot.id

        return best_id

    def list_snapshots(self) -> list[dict]:
        return [
            {"id": s.id, "prompt": s.prompt, "model": s.model, "token_count": len(s.tokens)}
            for s in self._snapshots.values()
        ]

    def sample(self, snapshot_id: str, params: SamplingParams) -> SamplingResponse:
        snapshot = self._snapshots.get(snapshot_id)
        if snapshot is None:
            raise ValueError(f"Unknown snapshot: {snapshot_id}")

        token_ids = [t.id for t in snapshot.tokens]
        token_texts = [t.text for t in snapshot.tokens]
        logits = np.array([t.logit for t in snapshot.tokens], dtype=np.float64)
        n = len(logits)
        stages: list[SamplingStage] = []

        # Stage 0: Raw logits
        stages.append(
            SamplingStage(
                name="raw",
                tokens=_to_token_probs(token_ids, token_texts, logits),
            )
        )

        # Stage 1: Repetition penalty
        penalized = logits.copy()
        prev_set = set(snapshot.previous_output_tokens)
        for i, tid in enumerate(token_ids):
            if tid in prev_set:
                if penalized[i] > 0:
                    penalized[i] /= params.repetition_penalty
                else:
                    penalized[i] *= params.repetition_penalty

        stages.append(
            SamplingStage(
                name="repetition_penalty",
                tokens=_to_token_probs(token_ids, token_texts, penalized),
            )
        )

        # Stage 2: Temperature
        if params.temperature == 0.0:
            # Greedy: use very low temperature for visualization
            scaled = penalized / 0.01
        else:
            scaled = penalized / params.temperature

        stages.append(
            SamplingStage(
                name="temperature",
                tokens=_to_token_probs(token_ids, token_texts, scaled),
            )
        )

        # Stage 3: Top-k
        if params.top_k > 0 and params.top_k < n:
            topk_mask = np.zeros(n, dtype=bool)
            topk_indices = np.argsort(scaled)[-params.top_k :]
            topk_mask[topk_indices] = True
            cutoff_k = n - params.top_k
        else:
            topk_mask = np.ones(n, dtype=bool)
            cutoff_k = None

        stages.append(
            SamplingStage(
                name="top_k",
                tokens=_to_token_probs(token_ids, token_texts, scaled, topk_mask),
                cutoff_index=cutoff_k,
            )
        )

        # Stage 4: Top-p
        # Compute softmax over top-k survivors for cumulative probability
        surviving_logits = np.where(topk_mask, scaled, -np.inf)
        surviving_probs = stable_softmax(surviving_logits)
        sorted_indices = np.argsort(surviving_probs)[::-1]
        cumulative = np.cumsum(surviving_probs[sorted_indices])

        topp_mask = topk_mask.copy()
        if params.top_p < 1.0:
            # Find cutoff: keep smallest set with cumulative >= top_p
            cutoff_pos = np.searchsorted(cumulative, params.top_p) + 1
            excluded_indices = sorted_indices[cutoff_pos:]
            topp_mask[excluded_indices] = False

        # Final probabilities after top-p
        final_logits = np.where(topp_mask, scaled, -np.inf)
        final_probs = stable_softmax(final_logits)

        # Compute cumulative probabilities for CDF visualization
        final_sorted_indices = np.argsort(final_probs)[::-1]
        final_cumulative = np.cumsum(final_probs[final_sorted_indices]).tolist()

        final_tokens = _to_token_probs(token_ids, token_texts, scaled, topp_mask)
        stages.append(
            SamplingStage(
                name="top_p",
                tokens=final_tokens,
                cumulative_probabilities=final_cumulative,
            )
        )

        # Stage 5: Sample
        if params.temperature == 0.0:
            selected_idx = int(np.argmax(final_probs))
            random_value = 0.0
        else:
            random_value = float(np.random.random())
            # Sample from the distribution
            cumsum = np.cumsum(final_probs)
            selected_idx = int(np.searchsorted(cumsum, random_value))
            selected_idx = min(selected_idx, n - 1)

        selected = TokenProbability(
            id=token_ids[selected_idx],
            text=token_texts[selected_idx],
            logit=float(logits[selected_idx]),
            probability=float(final_probs[selected_idx]),
        )

        return SamplingResponse(
            snapshot_id=snapshot_id,
            prompt=snapshot.prompt,
            params=params,
            stages=stages,
            selected_token=selected,
            random_value=random_value,
        )
