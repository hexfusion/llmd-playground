from fastapi import APIRouter, HTTPException, Request

from llmd_playground.models.schemas import SampleRequest, SamplingResponse, SnapshotInfo

router = APIRouter(prefix="/api", tags=["sampler"])


def _get_service(request: Request):
    return request.app.state.sampler_service


@router.post("/sample", response_model=SamplingResponse)
async def sample(body: SampleRequest, request: Request):
    service = _get_service(request)
    try:
        return service.sample(body.snapshot_id, body.params)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/snapshots", response_model=list[SnapshotInfo])
async def list_snapshots(request: Request):
    service = _get_service(request)
    return service.list_snapshots()
