interface IRateLimitStrategy {
    isAllowed(clientId: string): boolean;
}

class RateLimiter {
    constructor(private strategy: IRateLimitStrategy) { }

    isAllowed(clientId: string): boolean {
        return this.strategy.isAllowed(clientId);
    }
}

class TokenBucketStrategy implements IRateLimitStrategy {
    buckets: Map<string, { token: number, lastRefilledAt: number }> = new Map();

    constructor(private capacity: number, private refillRate: number) { }
    isAllowed(clientId: string): boolean {
        const t = Date.now();

        if (!this.buckets.has(clientId)) {
            this.buckets.set(clientId, { token: this.capacity, lastRefilledAt: t });
        }


        let bucket = this.buckets.get(clientId);
        bucket?.token = bucket?.token + (t - bucket?.lastRefilledAt) / 1000 * this.refillRate;
        bucket?.lastRefilledAt = t;

        if (bucket?.token > 1) {
            bucket -= 1
            return true;
        }
        this.buckets.set(clientId, { ...bucket });
        return false;
    }
}

const rateLimit = (limiter: RateLimiter, getClientId: () => string) => {
    return (req, res, next) => {
        const clientId = getClientId(req);
        if (limiter.isAllowed(clientId)) {
            return next;
        } else {
            res.status(429).json({ error: "too many requests!" })
        }
    }
}