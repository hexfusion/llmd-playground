from fastapi import APIRouter, HTTPException, Request

from llmd_playground.models.schemas import KVCacheIteration

router = APIRouter(prefix="/api", tags=["kvcache"])


def _get_service(request: Request):
    return request.app.state.kvcache_service


@router.get("/kvcache/scenarios")
async def list_scenarios(request: Request):
    service = _get_service(request)
    return service.list_scenarios()


@router.get("/kvcache/scenario/{scenario_id}/iteration/{iteration}", response_model=KVCacheIteration)
async def get_iteration(scenario_id: str, iteration: int, request: Request):
    service = _get_service(request)
    try:
        return service.get_iteration(scenario_id, iteration)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/kvcache/scenario/{scenario_id}/iterations", response_model=list[KVCacheIteration])
async def get_all_iterations(scenario_id: str, request: Request):
    service = _get_service(request)
    try:
        return service.get_all_iterations(scenario_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
