from fastapi import APIRouter, HTTPException, Request

from llmd_playground.models.schemas import TokenizeRequest, TokenizeResponse, TokenizerInfo

router = APIRouter(prefix="/api", tags=["tokenizer"])


def _get_service(request: Request):
    return request.app.state.tokenizer_service


@router.post("/tokenize", response_model=TokenizeResponse)
async def tokenize(body: TokenizeRequest, request: Request):
    service = _get_service(request)

    templated_text = None
    text_to_tokenize = body.text

    if body.apply_chat_template:
        try:
            templated_text = service.apply_chat_template(body.text, body.model)
            text_to_tokenize = templated_text
        except Exception:
            pass

    try:
        tokens = service.tokenize(text_to_tokenize, body.model)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    return TokenizeResponse(
        tokens=tokens,
        token_count=len(tokens),
        model=body.model,
        templated_text=templated_text,
    )


@router.get("/tokenizers", response_model=list[TokenizerInfo])
async def list_tokenizers(request: Request):
    service = _get_service(request)
    return service.list_models()
