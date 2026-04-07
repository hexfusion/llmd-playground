#!/usr/bin/env python3
"""Generate a realistic KV cache scenario for the playground.

Simulates Qwen2.5-7B on RTX 3060 (12GB):
- Block size: 16 tokens
- Block memory: 0.875 MB (4 KV heads * 128 dim * 16 tokens * 2 K+V * 2 bytes * 28 layers)
- Total blocks: 64 (simplified for visualization; real ~7600)
- 4 requests arriving at different times
- Shared system prompt prefix (cache hit on requests 2-4)
"""

import json
from copy import deepcopy
from pathlib import Path

NUM_BLOCKS = 64
BLOCK_SIZE_TOKENS = 16
BLOCK_SIZE_BYTES = 4 * 128 * 16 * 2 * 2 * 28  # 917504 bytes ~ 896 KB
NUM_KV_HEADS = 4
HEAD_DIM = 128
NUM_LAYERS = 28

SYSTEM_PROMPT_BLOCKS = 3  # ~48 tokens of system prompt
SYSTEM_HASH_BASE = "sys_"

OUTPUT = Path(__file__).parent.parent / "backend" / "llmd_playground" / "data" / "kvcache" / "multi_request.json"


def make_stats(blocks):
    used = sum(1 for b in blocks if b["status"] == "used")
    cached = sum(1 for b in blocks if b["status"] == "cached")
    free = sum(1 for b in blocks if b["status"] == "free")
    total_hits = sum(1 for b in blocks if b["status"] == "cached" and b["ref_count"] > 0)
    total_cached = max(cached, 1)
    return {
        "total_blocks": NUM_BLOCKS,
        "used_blocks": used,
        "cached_blocks": cached,
        "free_blocks": free,
        "cache_hit_rate": round(total_hits / total_cached, 2) if cached > 0 else 0.0,
        "gpu_memory_total_mb": 12288.0,
        "gpu_memory_kvcache_mb": round(NUM_BLOCKS * BLOCK_SIZE_BYTES / 1048576, 1),
        "block_size_tokens": BLOCK_SIZE_TOKENS,
        "block_size_bytes": BLOCK_SIZE_BYTES,
        "num_kv_heads": NUM_KV_HEADS,
        "head_dim": HEAD_DIM,
        "num_layers": NUM_LAYERS,
    }


def make_block(pid, status="free", request_id=None, logical_id=None, block_hash=None, ref_count=0):
    return {
        "physical_id": pid,
        "request_id": request_id,
        "status": status,
        "logical_id": logical_id,
        "block_hash": block_hash,
        "ref_count": ref_count,
    }


def allocate_block(blocks, free_list, request_id, logical_id, block_hash=None):
    if not free_list:
        return None
    pid = free_list.pop(0)
    blocks[pid] = make_block(pid, "used", request_id, logical_id, block_hash, ref_count=1)
    return pid


def cache_block(blocks, pid, block_hash):
    blocks[pid]["status"] = "cached"
    blocks[pid]["block_hash"] = block_hash
    blocks[pid]["request_id"] = None
    blocks[pid]["logical_id"] = None


def free_block(blocks, pid, free_list):
    blocks[pid] = make_block(pid, "free")
    free_list.append(pid)


def main():
    blocks = [make_block(i) for i in range(NUM_BLOCKS)]
    free_list = list(range(NUM_BLOCKS))
    iterations = []
    block_tables = {}
    prefix_cache = {}

    requests = [
        {"id": "req-A", "prompt": "You are a helpful assistant. What is the capital of France?",
         "arrive": 0, "prompt_blocks": 5, "decode_tokens": 32, "color": "blue"},
        {"id": "req-B", "prompt": "You are a helpful assistant. Explain quantum computing.",
         "arrive": 3, "prompt_blocks": 6, "decode_tokens": 48, "color": "green"},
        {"id": "req-C", "prompt": "You are a helpful assistant. Write a haiku about coding.",
         "arrive": 8, "prompt_blocks": 5, "decode_tokens": 24, "color": "amber"},
        {"id": "req-D", "prompt": "Tell me about the weather today.",
         "arrive": 12, "prompt_blocks": 3, "decode_tokens": 40, "color": "rose"},
    ]

    # Track per-request state
    req_state = {}

    for it in range(30):
        events = []

        # Arrive new requests
        for req in requests:
            if req["arrive"] == it:
                events.append(f"{req['id']} arrives: \"{req['prompt'][:40]}...\"")
                req_state[req["id"]] = {
                    "phase": "prefill",
                    "blocks_needed": req["prompt_blocks"],
                    "blocks_allocated": 0,
                    "decode_tokens": req["decode_tokens"],
                    "decode_progress": 0,
                    "physical_blocks": [],
                }
                block_tables[req["id"]] = {
                    "request_id": req["id"],
                    "prompt": req["prompt"],
                    "logical_blocks": [],
                    "physical_blocks": [],
                    "tokens_generated": 0,
                    "phase": "prefill",
                }

        # Prefill: allocate blocks for arriving requests
        for rid, state in list(req_state.items()):
            if state["phase"] != "prefill":
                continue

            req_info = next(r for r in requests if r["id"] == rid)
            while state["blocks_allocated"] < state["blocks_needed"]:
                logical = state["blocks_allocated"]
                # Check prefix cache for system prompt blocks (first 3 blocks)
                block_hash = None
                if logical < SYSTEM_PROMPT_BLOCKS and req_info["prompt"].startswith("You are"):
                    block_hash = f"{SYSTEM_HASH_BASE}{logical}"

                    if block_hash in prefix_cache:
                        # Cache hit! Reuse existing block
                        cached_pid = prefix_cache[block_hash]
                        blocks[cached_pid]["ref_count"] += 1
                        state["physical_blocks"].append(cached_pid)
                        block_tables[rid]["logical_blocks"].append(logical)
                        block_tables[rid]["physical_blocks"].append(cached_pid)
                        state["blocks_allocated"] += 1
                        events.append(f"{rid} block {logical}: PREFIX CACHE HIT (phys {cached_pid})")
                        continue

                pid = allocate_block(blocks, free_list, rid, logical, block_hash)
                if pid is None:
                    events.append(f"{rid}: OUT OF BLOCKS (needs eviction)")
                    break

                if block_hash:
                    prefix_cache[block_hash] = pid

                state["physical_blocks"].append(pid)
                block_tables[rid]["logical_blocks"].append(logical)
                block_tables[rid]["physical_blocks"].append(pid)
                state["blocks_allocated"] += 1
                events.append(f"{rid} block {logical}: allocated phys {pid}" +
                              (f" (hash={block_hash})" if block_hash else ""))

            if state["blocks_allocated"] >= state["blocks_needed"]:
                state["phase"] = "decode"
                block_tables[rid]["phase"] = "decode"
                events.append(f"{rid}: prefill complete, starting decode")

        # Decode: generate tokens, allocate new blocks as needed
        for rid, state in list(req_state.items()):
            if state["phase"] != "decode":
                continue

            # Generate 16 tokens per iteration (1 block worth)
            tokens_this_iter = min(16, state["decode_tokens"] - state["decode_progress"])
            state["decode_progress"] += tokens_this_iter
            block_tables[rid]["tokens_generated"] = state["decode_progress"]

            # Need a new block every 16 decode tokens
            total_tokens = state["blocks_needed"] * BLOCK_SIZE_TOKENS + state["decode_progress"]
            blocks_needed_now = (total_tokens + BLOCK_SIZE_TOKENS - 1) // BLOCK_SIZE_TOKENS
            current_blocks = len(state["physical_blocks"])

            if blocks_needed_now > current_blocks:
                logical = current_blocks
                pid = allocate_block(blocks, free_list, rid, logical)
                if pid is not None:
                    state["physical_blocks"].append(pid)
                    block_tables[rid]["logical_blocks"].append(logical)
                    block_tables[rid]["physical_blocks"].append(pid)
                    events.append(f"{rid}: decode block {logical} allocated (phys {pid})")

            if state["decode_progress"] >= state["decode_tokens"]:
                state["phase"] = "finished"
                block_tables[rid]["phase"] = "finished"
                events.append(f"{rid}: FINISHED ({state['decode_progress']} tokens)")

                # Free non-cached blocks
                for pid in state["physical_blocks"]:
                    if blocks[pid]["block_hash"] and blocks[pid]["block_hash"].startswith(SYSTEM_HASH_BASE):
                        # Keep in prefix cache, decrement ref
                        blocks[pid]["ref_count"] = max(0, blocks[pid]["ref_count"] - 1)
                        blocks[pid]["status"] = "cached"
                        blocks[pid]["request_id"] = None
                        events.append(f"  phys {pid}: moved to prefix cache (hash={blocks[pid]['block_hash']})")
                    else:
                        free_block(blocks, pid, free_list)
                        events.append(f"  phys {pid}: freed")

                del req_state[rid]
                del block_tables[rid]

        # Build prefix cache list
        pc_list = [
            {"block_hash": h, "physical_block": pid, "ref_count": blocks[pid]["ref_count"]}
            for h, pid in prefix_cache.items()
            if blocks[pid]["status"] == "cached"
        ]

        # Build iteration
        iterations.append({
            "iteration": it,
            "timestamp_ms": it * 10.0,
            "blocks": deepcopy(blocks),
            "block_tables": list(deepcopy(block_tables).values()),
            "prefix_cache": pc_list,
            "stats": make_stats(blocks),
            "events": events,
        })

        if not req_state and it > max(r["arrive"] for r in requests):
            break

    scenario = {
        "id": "multi_request",
        "description": "4 requests with shared system prompt prefix. Shows allocation, prefix cache hits, decode, and block freeing.",
        "model": "Qwen/Qwen2.5-7B-Instruct-AWQ",
        "iterations": iterations,
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT, "w") as f:
        json.dump(scenario, f, indent=2)

    print(f"Generated {len(iterations)} iterations -> {OUTPUT}")
    print(f"Requests: {[r['id'] for r in requests]}")

    # Summary
    for it_data in iterations:
        if it_data["events"]:
            print(f"\nIteration {it_data['iteration']}:")
            for e in it_data["events"]:
                print(f"  {e}")


if __name__ == "__main__":
    main()
