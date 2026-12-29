### Problem
Design a payment processing system. A payment is made through one of several methods — card, UPI, wallet — each integrating a different external gateway (Stripe, Razorpay, an in-house wallet service). A payment moves through a lifecycle: initiated → processing → success / failed / refunded. Gateways are flaky and slow, so charges may need retrying — but a retried charge must never double-charge the customer. And when a gateway call times out, you may not know whether the charge actually went through. TypeScript, in-memory. Design the core.


#### Core Operations

- pay(request: PaymentRequest): PaymentResult
- refund(paymentId: string): RefundResult
- getStatus(paymentId: string): PaymentState 

#### Entities + Relationship

    PaymentService (coordinator)
    ├── idempotencyStore: Map<key, Payment>     ← the double-charge guard
    ├── payments:         Map<id, Payment>
    ├── has a → PaymentMethodStrategy           ← card | UPI | wallet (Strategy)
    └── each method → a PaymentGateway (Adapter over Stripe / Razorpay / wallet)

    Payment
    ├── id, amount, method, idempotencyKey
    └── state: INITIATED → PROCESSING → SUCCESS | FAILED | UNKNOWN → REFUNDED   (State)

    PaymentGateway (interface)         ← your uniform contract
    ├── StripeAdapter  wraps Stripe's  charge()
    ├── RazorpayAdapter wraps Razorpay's createOrder() + capture()
    └── WalletAdapter  wraps the in-house wallet API


### New things in this problem

- Adapter - and the strategy vs adapter discrimination
    This is the pattern you haven't built, and the reason it's here is that real gateways have incompatible APIs. 
    
    - Stripe wants `charge(amount, token)` 
    - Razorpay wants `createOrder()` then `capture()` — two calls. 
    - A wallet service wants `debit(userId, amount)`. 
    
    Your code can't be littered with if (gateway === 'stripe'). Adapter wraps each behind one interface:
    ```
        interface PaymentGateway {
            charge(amount: number, ref: string): Promise<GatewayResult>;   // YOUR contract
        }
        class StripeAdapter implements PaymentGateway {
            charge(amount, ref) { /* translate to stripe.charges.create(...) */ }
        }
        class RazorpayAdapter implements PaymentGateway {
            charge(amount, ref) { /* translate to createOrder() + capture() */ }
        }
    ```

    Now here's the distinction an interviewer will probe, because Strategy and Adapter look similar (both wrap behind an interface):

    Strategy = interchangeable behaviors the caller chooses between. Card vs UPI vs wallet — the user picks. The point is selection among alternatives you designed.
    
    Adapter = making a foreign, fixed interface fit yours. You didn't design Stripe's API; you're translating it. The point is compatibility, not choice.

    **"Strategy is for the method the user selects; Adapter is for gluing incompatible third-party gateway APIs to my interface. Different intents — one is choice, one is translation — so they're not redundant."**

- Idempotency 

    The problem: the client's request times out, so they retry pay(...) — but the first charge may have already succeeded. Retrying naively = double-charge. The fix is the same "safe by construction, enforced at the data layer" move you arrived at for double-booking:

    The caller sends an idempotency key (unique per logical payment attempt, e.g. one per checkout-click).
    Before charging, pay checks the idempotency store. If that key already has a payment → return the existing result, don't charge again. Only a new key triggers a real gateway call.
    ```
    pay(request):
        existing = idempotencyStore.get(request.key)
        if existing: return existing.result        // retry → same answer, no re-charge
        ... create payment, charge gateway, store under key ...
    ```

- UNKNOWN on timeout - the trap most people miss

    The subtle one. When a gateway call times out, what state is the payment in? The naive answer is FAILED. That's wrong and it's dangerous — a timeout means the request left your box; the charge might have succeeded on the gateway's side, you just didn't get the response. If you mark it FAILED and let the user retry, you can double-charge (a real second charge, because it's a different attempt).

    So you need a third outcome: UNKNOWN. Not success, not failure — "I don't know, and I must find out before doing anything." The resolution is reconciliation: query the gateway's status endpoint (or wait for its webhook) to learn the true outcome, then transition to SUCCESS or FAILED. And critically — retry is only safe here because of idempotency: retrying with the same idempotency key means even if the first charge did land, the retry won't double it.
    
    <i>"Retries are safe only because charges are idempotent. On a timeout I don't guess — I mark the payment UNKNOWN and reconcile against the gateway rather than blindly retrying or marking it failed. Retry, idempotency, and the UNKNOWN state are one mechanism: idempotency is what makes retry safe, and UNKNOWN is what stops a timeout from becoming a double-charge or a lost payment."</i>

Where each pattern lives (summary)
- Strategy — payment method (card/UPI/wallet) the user selects.
- Adapter — each external gateway wrapped behind your PaymentGateway interface.
- State — payment lifecycle, with UNKNOWN as a first-class state. Guarded transitions (you can't refund a FAILED payment). Enum-with-guards vs full State classes — same judgment call as before; the branching here (SUCCESS/FAILED/UNKNOWN) is richer than hotel's, so State classes are more defensible than they were there.
- withRetry — reused from your notification service for the flaky gateway calls, but now with the crucial caveat that it's only safe because of idempotency.


Clarifying questions (the ones that shape the design)
- "Is the idempotency key caller-provided or server-generated?" → caller-provided, one per logical attempt. (Server-generated defeats the purpose — a retry needs to reuse the same key.)
- "On timeout, do I have a reconciliation path — a status-query API or webhooks?" → yes; that's what resolves UNKNOWN. Without it, UNKNOWN is a dead end.
- "Do I own all the gateways or integrate external ones?" → external (Stripe/Razorpay), which is what justifies Adapter.