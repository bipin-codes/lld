// We price hotel bookings, and the final price is built up in layers on top of a base room rate.
// For a given booking we might apply, 
// in order: a seasonal adjustment(peak dates cost more), a discount(promo code, loyalty tier), and then taxes and fees(city tax, service fee) on top.

// Not every booking gets every layer, the layers can combine, and product keeps inventing new ones — a "member rate," a "last-minute deal," a "resort fee." 
// I want to compute the final price for a booking, and I want adding a new pricing rule to be cheap and not break the existing ones.
// Order matters: a discount applies before tax, not after.

//CLARIFYING QUESTIONS
// We must have calculatePrice(booking)
// Each rule run(currentPrice, booking) -> newPrice
// Rules must be ordered
// Rule will operate on price which was given to it...(might be running, or might be base)


//FOR PATTERN
//Two candidates from your plan:

//Decorator — wrap the base price object, each decorator adds behavior on getPrice(). Classic GoF answer for "stacking fees on a price."
//Chain of Responsibility — each handler processes and passes along.
//(And honestly, the simplest framing: a list of PriceRule strategies you reduce over. Same idea, less ceremony.)

// Here's the question that earns the round — which do you pick, and why not the other? My steer: they're structurally near-identical for this problem, but there's a real distinction. CoR's defining feature is that a handler can decide to stop the chain (first-responder, early exit). Do pricing rules ever want to stop the chain? No — every layer always applies. So CoR's one differentiating power is unused here, which makes it the wrong vocabulary. Decorator (or an ordered list of transforms) fits better because every layer always contributes. Being able to say "I'll use Decorator/an ordered pipeline, not Chain of Responsibility, because no rule ever short-circuits — CoR's early-exit is its whole point and we never use it" is exactly the senior discrimination this problem is testing.

interface Booking {
    baseRate: number;
    nights: number;
    isPeakSeason: boolean;
    promoCode?: string;
}

interface PriceRule {
    apply(price: number, booking: Booking): number;
}

class SeasonalRule implements PriceRule {
    constructor(private peakMultiplier = 1.25) { }
    apply(price: number, booking: Booking): number {
        return booking.isPeakSeason ? price * this.peakMultiplier : price;
    }
}

// 2. Discount: promo code → percent off. Independent of every other rule.
class DiscountRule implements PriceRule {
    private codes: Record<string, number> = { SAVE10: 0.10, SAVE20: 0.20 };
    apply(price: number, booking: Booking): number {
        const off = booking.promoCode ? this.codes[booking.promoCode] ?? 0 : 0;
        return price * (1 - off);
    }
}

// 3. Tax: always applied, LAST, on the running (post-discount) total.
class TaxRule implements PriceRule {
    constructor(private rate = 0.12) { }
    apply(price: number, _booking: Booking): number {
        return price * (1 + this.rate);
    }
}

const round = (n: number) => Math.round(n * 100) / 100;

class PricingEngine {
    constructor(private rules: PriceRule[]) { }

    computePrice(booking: Booking): number {
        const base = booking.baseRate * booking.nights;
        return this.rules.reduce((price, rule) => rule.apply(price, booking), base)
    }
}

const pipeline = new PricingEngine([new SeasonalRule(), new DiscountRule(), new TaxRule()]);

const b1: Booking = { baseRate: 100, nights: 2, isPeakSeason: false, promoCode: "SAVE10" };
const b2: Booking = { baseRate: 100, nights: 2, isPeakSeason: true, promoCode: "SAVE10" };
const b3: Booking = { baseRate: 100, nights: 2, isPeakSeason: false };


console.log("base 200, SAVE10, off-peak :", round(pipeline.computePrice(b1)), " (200 → 180 disc → 201.6 tax)");
console.log("base 200, SAVE10, PEAK     :", round(pipeline.computePrice(b2)), " (200 → 250 peak → 225 disc → 252 tax)");
console.log("base 200, no code, off-peak:", round(pipeline.computePrice(b3)), " (200 → 224 tax)");



// PERFECT DECORATOR BASED SOLUTION WOULD BE LIKE BELOW
interface PricedBooking {
    getPrice(): number;        // the shared interface
}

// The base component — the thing being decorated
class BaseBooking implements PricedBooking {
    constructor(private rate: number, private nights: number) { }
    getPrice(): number { return this.rate * this.nights; }
}

// A decorator: IS a PricedBooking, and HAS a PricedBooking (the one it wraps)
abstract class PriceDecorator implements PricedBooking {
    constructor(protected wrapped: PricedBooking) { }
    abstract getPrice(): number;
}

class SeasonalDecorator extends PriceDecorator {
    constructor(wrapped: PricedBooking, private multiplier = 1.25) { super(wrapped); }
    getPrice(): number { return this.wrapped.getPrice() * this.multiplier; }  // ← call inner, then modify
}

class TaxDecorator extends PriceDecorator {
    constructor(wrapped: PricedBooking, private rate = 0.12) { super(wrapped); }
    getPrice(): number { return this.wrapped.getPrice() * (1 + this.rate); }
}

const priced = new TaxDecorator(
    new SeasonalDecorator(
        new BaseBooking(100, 2)));
priced.getPrice();   // each layer calls the one it wraps, then applies its bit