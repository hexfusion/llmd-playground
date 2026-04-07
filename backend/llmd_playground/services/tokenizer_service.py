from pathlib import Path

from transformers import AutoTokenizer

from llmd_playground.models.schemas import TokenInfo, TokenizerInfo

DATA_DIR = Path(__file__).parent.parent / "data" / "tokenizers"

# Map short names to local paths or HuggingFace model IDs
SUPPORTED_MODELS = {
    "Qwen/Qwen2.5-7B-Instruct": "Qwen2.5-7B-Instruct",
}


class TokenizerService:
    def __init__(self) -> None:
        self._cache: dict[str, AutoTokenizer] = {}

    def preload(self, model_ids: list[str]) -> None:
        for model_id in model_ids:
            self._get_or_load(model_id)

    def _get_or_load(self, model_id: str) -> AutoTokenizer:
        if model_id in self._cache:
            return self._cache[model_id]

        short_name = SUPPORTED_MODELS.get(model_id)
        if short_name is None:
            raise ValueError(f"Unsupported model: {model_id}")

        local_path = DATA_DIR / short_name
        if local_path.exists():
            tokenizer = AutoTokenizer.from_pretrained(
                str(local_path), trust_remote_code=True
            )
        else:
            tokenizer = AutoTokenizer.from_pretrained(
                model_id, trust_remote_code=True
            )

        self._cache[model_id] = tokenizer
        return tokenizer

    def tokenize(self, text: str, model_id: str) -> list[TokenInfo]:
        tokenizer = self._get_or_load(model_id)
        encoding = tokenizer(text, return_offsets_mapping=True, add_special_tokens=False)

        tokens = []
        for i, (token_id, offset) in enumerate(
            zip(encoding["input_ids"], encoding["offset_mapping"])
        ):
            token_text = tokenizer.decode([token_id])
            tokens.append(
                TokenInfo(
                    id=token_id,
                    text=token_text,
                    byte_offset=(offset[0], offset[1]),
                    index=i,
                )
            )
        return tokens

    def apply_chat_template(self, text: str, model_id: str) -> str:
        tokenizer = self._get_or_load(model_id)
        messages = [{"role": "user", "content": text}]
        return tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )

    def list_models(self) -> list[TokenizerInfo]:
        result = []
        for model_id in SUPPORTED_MODELS:
            try:
                tokenizer = self._get_or_load(model_id)
                result.append(
                    TokenizerInfo(
                        model_id=model_id,
                        vocab_size=tokenizer.vocab_size,
                        has_chat_template=tokenizer.chat_template is not None,
                    )
                )
            except Exception:
                pass
        return result
