#### Clarifications

- "One global limit, or different limits per client / tier / endpoint?" → Interviewer: "Per client, one configurable limit to start — but assume tiers are coming." (Tells you the limit is config, not a constant.)

- "Is the algorithm my choice, or do you have one in mind?" → Interviewer: "Your call walk me through the tradeoff." This is the money question. It signals you know rate limiting isn't one thing, and it opens the door to the pattern.

- "Single instance in-memory, or distributed across many API servers sharing state?" → Interviewer: "Single instance in-memory is fine for now." (You state the assumption and flag that distributed changes the storage, not the design — bank that for the follow-up.)



#### Techniques
1. Fixed window counter — the naive one.
Divide time into fixed buckets (12:00:00–12:00:59, then 12:01:00–12:01:59). Count requests in the current bucket; reset to zero when the clock ticks over to the next.

Fatal flaw: the boundary burst. Limit is 100/min. A client sends 100 at 12:00:59 and 100 more at 12:01:01 — both windows are "under limit," but that's 200 requests in 2 seconds. The reset is a cliff.
Say: "Fixed window is dead simple — a counter per window — but it allows up to 2× the limit across the boundary, so I'd avoid it if bursts matter."

2. Sliding window log — the exact one.
Store a timestamp for every request. On each new request, drop timestamps older than now - window, then count what's left. Under limit → allow and append.

Fatal flaw: memory. You store one entry per request. A client doing 10k req/min holds 10k timestamps. Cost grows with traffic.
Say: "Sliding window log is exact — no boundary problem — but memory scales with request volume, which is a real cost under load."

3. Sliding window counter — the clever compromise (what real systems use).
Keep just two numbers: the current window's count and the previous window's count. Approximate the trailing window by weighting the previous count by how far you are into the current one. If you're 30% into the current minute: previousCount * 0.7 + currentCount.

Fatal flaw: it's an approximation — slightly wrong near boundaries — but close enough that Cloudflare-style systems ship it.
Say: "Sliding window counter approximates the log with two counters and a weight — O(1) memory, no boundary burst, tiny accuracy tradeoff. It's what I'd reach for at scale."

4. Token bucket — the one you implement.
A bucket holds up to capacity tokens, refills at a steady rate. Each request spends one; empty → reject. The lazy-refill trick (compute what would have refilled since last check) means no timers.

Property, not flaw: it permits bursts up to bucket size, then smooths to the refill rate. That's usually desirable — real traffic is bursty — but if you need a hard smooth ceiling, its cousin leaky bucket enforces a constant drain instead.
Say: "Token bucket allows controlled bursts up to capacity then throttles to the refill rate, O(1) memory per client. Good default, and it's what I'll implement."