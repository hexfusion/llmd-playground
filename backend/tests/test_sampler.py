import math

import numpy as np
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from llmd_playground.services.sampler_service import SamplerService, stable_softmax
from llmd_playground.models.schemas import SamplingParams


class TestStableSoftmax:
    def test_sums_to_one(self):
        logits = np.array([1.0, 2.0, 3.0])
        probs = stable_softmax(logits)
        assert abs(sum(probs) - 1.0) < 1e-10

    def test_large_logits_no_overflow(self):
        logits = np.array([800.0, 801.0, 802.0])
        probs = stable_softmax(logits)
        assert all(np.isfinite(probs))
        assert abs(sum(probs) - 1.0) < 1e-10

    def test_negative_logits(self):
        logits = np.array([-100.0, -99.0, -98.0])
        probs = stable_softmax(logits)
        assert all(np.isfinite(probs))
        assert abs(sum(probs) - 1.0) < 1e-10

    @given(
        logits=st.lists(
            st.floats(min_value=-50, max_value=50, allow_nan=False, allow_infinity=False),
            min_size=2,
            max_size=100,
        )
    )
    @settings(max_examples=200)
    def test_softmax_invariants(self, logits):
        arr = np.array(logits)
        probs = stable_softmax(arr)
        assert all(np.isfinite(probs)), "All probabilities must be finite"
        assert all(p >= 0 for p in probs), "All probabilities must be non-negative"
        assert abs(sum(probs) - 1.0) < 1e-6, "Probabilities must sum to 1"


class TestSamplerService:
    @pytest.fixture
    def service(self):
        svc = SamplerService()
        svc.load_snapshots()
        return svc

    def test_load_snapshots(self, service):
        snapshots = service.list_snapshots()
        assert len(snapshots) >= 1

    def test_sample_default_params(self, service):
        result = service.sample("geography_step_0", SamplingParams())
        assert result.snapshot_id == "geography_step_0"
        assert len(result.stages) == 5
        assert result.selected_token.id > 0

    def test_greedy_selects_highest(self, service):
        result = service.sample(
            "geography_step_0", SamplingParams(temperature=0.0)
        )
        # Greedy should select the highest logit token (Paris)
        assert result.selected_token.text == " Paris"

    def test_top_k_limits_tokens(self, service):
        result = service.sample(
            "geography_step_0", SamplingParams(top_k=5)
        )
        top_k_stage = next(s for s in result.stages if s.name == "top_k")
        nonzero = sum(1 for t in top_k_stage.tokens if not t.is_filtered)
        assert nonzero == 5

    def test_stages_present(self, service):
        result = service.sample("geography_step_0", SamplingParams())
        stage_names = [s.name for s in result.stages]
        assert stage_names == ["raw", "repetition_penalty", "temperature", "top_k", "top_p"]

    def test_unknown_snapshot_raises(self, service):
        with pytest.raises(ValueError, match="Unknown snapshot"):
            service.sample("nonexistent", SamplingParams())

    def test_final_probabilities_sum_to_one(self, service):
        result = service.sample(
            "geography_step_0", SamplingParams(temperature=0.7, top_p=0.9)
        )
        final_stage = result.stages[-1]
        total = sum(t.probability for t in final_stage.tokens if not t.is_filtered)
        assert abs(total - 1.0) < 1e-6

    def test_cumulative_probabilities_present(self, service):
        result = service.sample(
            "geography_step_0", SamplingParams(top_p=0.9)
        )
        top_p_stage = next(s for s in result.stages if s.name == "top_p")
        assert len(top_p_stage.cumulative_probabilities) > 0
        # Last cumulative should be ~1.0
        assert abs(top_p_stage.cumulative_probabilities[-1] - 1.0) < 1e-6

    @given(
        temperature=st.floats(min_value=0.01, max_value=5.0),
        top_k=st.integers(min_value=1, max_value=20),
        top_p=st.floats(min_value=0.1, max_value=1.0),
    )
    @settings(max_examples=50)
    def test_sampling_invariants_hypothesis(self, temperature, top_k, top_p):
        service = SamplerService()
        service.load_snapshots()
        params = SamplingParams(temperature=temperature, top_k=top_k, top_p=top_p)
        result = service.sample("geography_step_0", params)

        # Selected token exists and has non-zero probability
        assert result.selected_token.probability > 0

        # All stages present
        assert len(result.stages) == 5

        # Final probabilities sum to ~1
        final = result.stages[-1]
        total = sum(t.probability for t in final.tokens if not t.is_filtered)
        assert abs(total - 1.0) < 1e-4, f"Probs sum to {total}, not 1.0"
