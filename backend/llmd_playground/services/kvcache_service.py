import json
from pathlib import Path

from llmd_playground.models.schemas import KVCacheIteration, KVCacheScenario

DATA_DIR = Path(__file__).parent.parent / "data" / "kvcache"


class KVCacheService:
    def __init__(self) -> None:
        self._scenarios: dict[str, KVCacheScenario] = {}

    def load_scenarios(self) -> None:
        if not DATA_DIR.exists():
            return
        for path in DATA_DIR.glob("*.json"):
            with open(path) as f:
                data = json.load(f)
                scenario = KVCacheScenario(**data)
                self._scenarios[scenario.id] = scenario

    def list_scenarios(self) -> list[dict]:
        return [
            {
                "id": s.id,
                "description": s.description,
                "model": s.model,
                "num_iterations": len(s.iterations),
            }
            for s in self._scenarios.values()
        ]

    def get_iteration(self, scenario_id: str, iteration: int) -> KVCacheIteration:
        scenario = self._scenarios.get(scenario_id)
        if scenario is None:
            raise ValueError(f"Unknown scenario: {scenario_id}")
        if iteration < 0 or iteration >= len(scenario.iterations):
            raise ValueError(
                f"Iteration {iteration} out of range [0, {len(scenario.iterations) - 1}]"
            )
        return scenario.iterations[iteration]

    def get_all_iterations(self, scenario_id: str) -> list[KVCacheIteration]:
        scenario = self._scenarios.get(scenario_id)
        if scenario is None:
            raise ValueError(f"Unknown scenario: {scenario_id}")
        return scenario.iterations
