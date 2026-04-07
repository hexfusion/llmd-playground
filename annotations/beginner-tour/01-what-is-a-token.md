---
component: panel.tokenizer
trigger: manual
pause: false
highlight: [panel.tokenizer]
author: Sam Batschelet
references: ["vllm/transformers_utils/tokenizer.py"]
difficulty: beginner
---

# What is a Token?

An LLM doesn't see text -- it sees **tokens**, which are integer IDs representing subword pieces.

The word "Hello" is a single token (ID 9707 in Qwen2.5). But "antidisestablishmentarianism" becomes 7 tokens because it's too rare for the tokenizer to have learned as one piece.

**Try it:** Type different words in the input above. Notice how common words are single tokens, while rare or long words get split into subword pieces.

**Why this matters for inference cost:** Every token requires one forward pass through the model during decode. More tokens = more compute = higher latency. This is why prompt length directly affects time-to-first-token (TTFT).

**Chat template overhead:** Toggle "Chat template" to see how the model wraps your text with special tokens like `<|im_start|>` and `<|im_end|>`. A 4-word prompt becomes 30+ tokens after templating -- that invisible overhead is real compute cost.
