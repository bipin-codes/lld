// ============ Shared ============
interface GatewayResult { gatewayRef: string; }
class GatewayTimeout extends Error { constructor() { super("gateway timeout"); } }   // retryable; outcome UNKNOWN
class GatewayDeclined extends Error { constructor(m: string) { super(m); } }           // definite failure

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Retry only retryable errors (timeouts). Safe ONLY because charges are idempotent.
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3, baseMs = 20): Promise<T> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try { return await fn(); }
        catch (err) {
            if (!(err instanceof GatewayTimeout) || attempt === maxAttempts) throw err;
            await sleep(baseMs * 2 ** (attempt - 1));
        }
    }
    throw new Error("unreachable");
}

// ============ External SDKs (DIFFERENT shapes — the reason Adapter exists) ============
// Each dedupes on idempotency key internally, which is what makes retry safe.
class StripeSDK {
    private seen = new Map<string, string>();
    charges = {
        create: async (p: { amount: number; idempotency_key: string }): Promise<{ id: string; status: string }> => {
            if (this.seen.has(p.idempotency_key)) return { id: this.seen.get(p.idempotency_key)!, status: "succeeded" };
            const id = "ch_" + p.idempotency_key;
            this.seen.set(p.idempotency_key, id);
            return { id, status: "succeeded" };
        },
    };
}
class RazorpaySDK {                       // two-step API: createOrder then capture
    async createOrder(amount: number): Promise<{ orderId: string }> { return { orderId: "ord_" + amount + "_" + Math.random().toString(36).slice(2, 6) }; }
    async capture(orderId: string): Promise<{ paymentId: string; captured: boolean }> { return { paymentId: "pay_" + orderId, captured: true }; }
}
class WalletService {                      // yet another shape: debit(userId, amount)
    async debit(_userId: string, _amount: number): Promise<{ txnId: string; ok: boolean }> { return { txnId: "wtx_" + Math.random().toString(36).slice(2, 6), ok: true }; }
}

// ============ ADAPTER: each foreign API behind ONE interface ============
interface PaymentGateway {
    charge(amount: number, idempotencyKey: string): Promise<GatewayResult>;
    getStatus(idempotencyKey: string): Promise<"SUCCESS" | "FAILED" | "NOT_FOUND">;  // for reconciliation
}
class StripeAdapter implements PaymentGateway {
    constructor(private sdk = new StripeSDK()) { }
    async charge(amount: number, key: string): Promise<GatewayResult> {
        const r = await this.sdk.charges.create({ amount, idempotency_key: key });   // translate to Stripe's shape
        if (r.status !== "succeeded") throw new GatewayDeclined("card declined");
        return { gatewayRef: r.id };
    }
    async getStatus(key: string) { return (this.sdk as any).seen?.has(key) ? "SUCCESS" as const : "NOT_FOUND" as const; }
}
class RazorpayAdapter implements PaymentGateway {
    constructor(private sdk = new RazorpaySDK()) { }
    async charge(amount: number, _key: string): Promise<GatewayResult> {
        const { orderId } = await this.sdk.createOrder(amount);                       // translate 2-step → 1 call
        const cap = await this.sdk.capture(orderId);
        if (!cap.captured) throw new GatewayDeclined("capture failed");
        return { gatewayRef: cap.paymentId };
    }
    async getStatus() { return "NOT_FOUND" as const; }
}

// A wrapper that injects failures, to demonstrate retry / UNKNOWN paths
class FlakyGateway implements PaymentGateway {
    private calls = 0;
    constructor(private inner: PaymentGateway, private mode: "recover" | "always-timeout" | "decline") { }
    async charge(amount: number, key: string): Promise<GatewayResult> {
        this.calls++;
        if (this.mode === "decline") throw new GatewayDeclined("insufficient funds");
        if (this.mode === "always-timeout") throw new GatewayTimeout();
        if (this.mode === "recover" && this.calls < 3) throw new GatewayTimeout();   // fail twice, then succeed
        return this.inner.charge(amount, key);
    }
    async getStatus(key: string) {
        // simulate: the "always-timeout" charge ACTUALLY went through on the gateway side
        return this.mode === "always-timeout" ? "SUCCESS" as const : this.inner.getStatus(key);
    }
}

// ============ STATE: payment lifecycle with guarded transitions ============
enum PaymentState { INITIATED, PROCESSING, SUCCESS, FAILED, UNKNOWN, REFUNDED }
enum Method { CARD, UPI, WALLET }

class Payment {
    state = PaymentState.INITIATED;
    gatewayRef: string | null = null;
    constructor(public readonly id: string, public readonly amount: number,
        public readonly method: Method, public readonly key: string) { }
    private to(next: PaymentState, allowed: PaymentState[]) {
        if (!allowed.includes(this.state)) throw new Error(`illegal ${PaymentState[this.state]}→${PaymentState[next]}`);
        this.state = next;
    }
    markProcessing() { this.to(PaymentState.PROCESSING, [PaymentState.INITIATED]); }
    markSuccess(ref: string) { this.to(PaymentState.SUCCESS, [PaymentState.PROCESSING, PaymentState.UNKNOWN]); this.gatewayRef = ref; }
    markFailed() { this.to(PaymentState.FAILED, [PaymentState.PROCESSING, PaymentState.UNKNOWN]); }
    markUnknown() { this.to(PaymentState.UNKNOWN, [PaymentState.PROCESSING]); }
    markRefunded() { this.to(PaymentState.REFUNDED, [PaymentState.SUCCESS]); }  // can't refund a FAILED/UNKNOWN
}

// ============ Coordinator ============
class PaymentService {
    private idempotency = new Map<string, Payment>();
    private gateways: Map<Method, PaymentGateway>;
    private nextId = 1;
    constructor(gateways: Map<Method, PaymentGateway>) { this.gateways = gateways; }

    async pay(amount: number, method: Method, key: string): Promise<Payment> {
        // IDEMPOTENCY: reserve the key synchronously before any await → retry returns the same payment, no re-charge.
        const existing = this.idempotency.get(key);
        if (existing) { console.log(`  idempotent: key ${key} already seen → returning ${PaymentState[existing.state]}, no new charge`); return existing; }

        const payment = new Payment(`P${this.nextId++}`, amount, method, key);
        this.idempotency.set(key, payment);           // reserved before the await (DB unique constraint in prod)

        payment.markProcessing();
        const gateway = this.gateways.get(method)!;   // STRATEGY: method routes to its gateway (Adapter)
        try {
            const result = await withRetry(() => gateway.charge(amount, key));
            payment.markSuccess(result.gatewayRef);
            console.log(`  ${payment.id} SUCCESS ref=${result.gatewayRef}`);
        } catch (err) {
            if (err instanceof GatewayTimeout) {        // exhausted retries, outcome genuinely unknown
                payment.markUnknown();
                console.log(`  ${payment.id} UNKNOWN (timeout) → reconciling...`);
                await this.reconcile(payment);
            } else {
                payment.markFailed();
                console.log(`  ${payment.id} FAILED: ${(err as Error).message}`);
            }
        }
        return payment;
    }

    // UNKNOWN resolution: ask the gateway what really happened (never blindly retry or assume failed).
    private async reconcile(payment: Payment): Promise<void> {
        const status = await this.gateways.get(payment.method)!.getStatus(payment.key);
        if (status === "SUCCESS") { payment.markSuccess("reconciled_" + payment.key); console.log(`  ${payment.id} reconciled → SUCCESS (charge had gone through)`); }
        else if (status === "FAILED") { payment.markFailed(); console.log(`  ${payment.id} reconciled → FAILED`); }
        else console.log(`  ${payment.id} still UNKNOWN → stays for later reconciliation (no double-charge, no lost payment)`);
    }

    async refund(paymentId: string): Promise<void> {
        const p = [...this.idempotency.values()].find((x) => x.id === paymentId)!;
        p.markRefunded();
        console.log(`  ${p.id} REFUNDED`);
    }
}

// ============ Demo ============
(async () => {
    console.log("1. Happy path — card via Stripe:");
    const s1 = new PaymentService(new Map([[Method.CARD, new StripeAdapter()]]));
    await s1.pay(500, Method.CARD, "order-1");

    console.log("\n2. Idempotency — same key retried, must NOT double-charge:");
    await s1.pay(500, Method.CARD, "order-1");   // same key → returns existing

    console.log("\n3. Flaky gateway recovers after 2 timeouts (retry + idempotency):");
    const s3 = new PaymentService(new Map([[Method.CARD, new FlakyGateway(new StripeAdapter(), "recover")]]));
    await s3.pay(300, Method.CARD, "order-3");

    console.log("\n4. Gateway always times out → UNKNOWN → reconcile finds it DID go through:");
    const s4 = new PaymentService(new Map([[Method.CARD, new FlakyGateway(new StripeAdapter(), "always-timeout")]]));
    const p4 = await s4.pay(900, Method.CARD, "order-4");
    console.log(`   final state: ${PaymentState[p4.state]}`);

    console.log("\n5. Declined → FAILED (non-retryable):");
    const s5 = new PaymentService(new Map([[Method.CARD, new FlakyGateway(new StripeAdapter(), "decline")]]));
    const p5 = await s5.pay(100, Method.CARD, "order-5");
    console.log(`   final state: ${PaymentState[p5.state]}`);

    console.log("\n6. UPI via Razorpay (different gateway API, same interface):");
    const s6 = new PaymentService(new Map([[Method.UPI, new RazorpayAdapter()]]));
    await s6.pay(250, Method.UPI, "order-6");
})();