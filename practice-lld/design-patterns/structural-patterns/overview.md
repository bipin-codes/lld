# DESIGN PATTERN REVISION

### STRUCTURAL PATTERNS

- Adapter Pattern

    A wrapper that makes a class you can't change fit the interface your code expects.

    Example
        Booking.com takes payment through various providers, and each one has its own API shape. If our PaymentService calls these directly then we'll fill our code with `if else` chains.
    The idea
        Define your own interface, the shape your app wants. Then write a small adapter class per provider that translates b/w your interface and the provider's API
    
    ``` javascript
        type PaymentStatus = "SUCCESS" | "FAILED";
        
        interface PaymentResult{
            transactionId: string;
            status: PaymentStatus;
        }
        
        interface PaymentGateway{
            charge(amount: number, currency: string, token: string): Promise<PaymentResult>;
        }

        class StripeSdk {
            async createCharge(req: { amountInCents: number; currency: string; source: string }) {
                return { id: "ch_" + Date.now(), status: "succeeded" as "succeeded" | "failed" };
            }
        }

        class StripeAdapter implements PaymentGateway {
            private readonly stripe: StripeSdk;

            constructor(stripe: StripeSdk) {
                this.stripe = stripe;                     // wraps the SDK (composition, not extends)
            }

            async charge(amount: number, currency: string, token: string): Promise<PaymentResult> {
                const res = await this.stripe.createCharge({
                amountInCents: Math.round(amount * 100),  // your euros → their cents
                currency: currency.toLowerCase(),         // "EUR" → "eur"
                source: token,
                });
                return {
                transactionId: res.id,                                     // their id → your transactionId
                status: res.status === "succeeded" ? "SUCCESS" : "FAILED", // their status → your status
                };
            }
        }
    ```


    Adapter vs Factory vs Strategy (interviewers like asking this)
            
    - Adapter fixes a shape mismatch: their API doesn't match yours.
    - Strategy swaps between different behaviours that already share your interface.
    - Factory decides which object to create.
    
    They often appear together: a `Factory` picks `StripeAdapter` or `AdyenAdapter` based on `country`, and `PaymentService` uses whichever one it gets, as a `Strategy`.
