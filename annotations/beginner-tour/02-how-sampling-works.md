---
component: panel.sampler
trigger: manual
pause: false
highlight: [panel.sampler]
author: Sam Batschelet
references: ["vllm/v1/sample/sampler.py"]
difficulty: beginner
---

# How Does the Model Pick the Next Token?

After the model processes your prompt, it outputs a score (logit) for every token in its vocabulary -- 151,936 scores for Qwen2.5. Higher scores mean the model thinks that token is more likely to come next.

These raw scores get transformed into probabilities through a pipeline:

1. **Repetition penalty** -- tokens already generated get their scores reduced
2. **Temperature** -- controls randomness. Low temperature (0.1) makes the model confident. High temperature (2.0) makes it creative.
3. **Top-k** -- only keep the k highest-scoring tokens
4. **Top-p** -- only keep tokens until their cumulative probability reaches p

**Try it:** Set temperature to 0. Only one token has any probability -- the model always picks the highest scorer (greedy decoding). Now slide temperature to 2.0 and watch the distribution flatten. Click "Sample" multiple times -- you'll get different tokens each time.

**Why this matters for serving:** Sampling is cheap (microseconds), but the parameters dramatically affect output quality and consistency. Understanding this pipeline is essential for tuning model behavior.
