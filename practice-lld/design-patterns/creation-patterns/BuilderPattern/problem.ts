// A guest is booking a hotel room.The booking page collects details step by step: dates first, 
// then guests, then special requests one at a time, then a promo code, then payment method.

// Required: hotelId, roomId, checkIn, checkOut, guestName

// Optional:

// Field	            Default	                        Set by

// guests	            1	                            withGuests(n)
// specialRequests      []	                            addSpecialRequest(text)callable multiple times
// promoCode	        none	                        withPromoCode(code)
// paymentMethod	    "CARD"	                        payAtProperty()

// Rules, checked in build():
// checkOut must be after checkIn
// Max 30 nights
// Max 5 special requests
// PAY_AT_PROPERTY can't be combined with a promoCode

// The final BookingRequest must be immutable: all fields readonly, 
// and specialRequests must not be changeable from outside.


type PaymentMethod = "CARD" | "PAY_AT_PROPERTY"
const MAX_NIGHTS = 30;
const MAX_SPECIAL_REQUESTS = 5;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

class BookingRequest {
    constructor(
        readonly hotelId: string,
        readonly roomId: string,
        readonly checkIn: Date,
        readonly checkOut: Date,
        readonly guestName: string,
        readonly guests: number,
        readonly specialRequests: readonly string[],
        readonly paymentMethod: PaymentMethod,
        readonly promoCode?: string

    ) { }
    get nights(): number {
        return Math.round((this.checkOut.getTime() - this.checkIn.getTime()) / MS_PER_DAY);
    }
}

class BookingRequestBuilder {
    private guests = 1;
    private specialRequests: string[] = [];
    private promoCode?: string;
    private paymentMethod: PaymentMethod = "CARD";

    constructor(
        private readonly hotelId: string,
        private readonly roomId: string,
        private readonly checkIn: Date,
        private readonly checkOut: Date,
        private readonly guestName: string,
    ) { }

    withGuests(n: number): this {
        this.guests = n;
        return this;
    }

    addSpecialRequest(text: string): this {
        this.specialRequests.push(text);   // callable many times: this is behaviour, not a plain field
        return this;
    }

    withPromoCode(code: string): this {
        this.promoCode = code;
        return this;
    }

    payAtProperty(): this {
        this.paymentMethod = "PAY_AT_PROPERTY";
        return this;
    }

    build(): BookingRequest {
        const nights = Math.round((this.checkOut.getTime() - this.checkIn.getTime()) / MS_PER_DAY);

        // Rule 1
        if (nights <= 0) {
            throw new Error("checkOut must be after checkIn");
        }
        // Rule 2
        if (nights > MAX_NIGHTS) {
            throw new Error(`stay can't be longer than ${MAX_NIGHTS} nights (got ${nights})`);
        }
        // Rule 3
        if (this.specialRequests.length > MAX_SPECIAL_REQUESTS) {
            throw new Error(`max ${MAX_SPECIAL_REQUESTS} special requests (got ${this.specialRequests.length})`);
        }
        // Rule 4: a rule across two fields
        if (this.paymentMethod === "PAY_AT_PROPERTY" && this.promoCode) {
            throw new Error("promo code can't be used with pay at property");
        }

        return new BookingRequest(
            this.hotelId,
            this.roomId,
            this.checkIn,
            this.checkOut,
            this.guestName,
            this.guests,
            [...this.specialRequests],
            this.paymentMethod,
            this.promoCode,
        );
    }
}

function tryBuild(label: string, fn: () => BookingRequest) {
    try {
        const req = fn();
        console.log(`✅ ${label}:`, req, `(${req.nights} nights)`);
    } catch (err) {
        console.log(`❌ ${label}: ${(err as Error).message}`);
    }
}

// 1. Valid
tryBuild("valid booking", () =>
    new BookingRequestBuilder("h1", "r12", new Date("2026-12-20"), new Date("2026-12-23"), "Asha")
        .withGuests(2)
        .addSpecialRequest("late check-in")
        .addSpecialRequest("high floor")
        .withPromoCode("WINTER10")
        .build(),
);

// 2. Invalid: promo + pay at property (rule 4)
tryBuild("promo + pay at property", () =>
    new BookingRequestBuilder("h1", "r12", new Date("2026-12-20"), new Date("2026-12-23"), "Asha")
        .withPromoCode("WINTER10")
        .payAtProperty()
        .build(),
);

// 3. Invalid: checkOut before checkIn (rule 1)
tryBuild("dates reversed", () =>
    new BookingRequestBuilder("h1", "r12", new Date("2026-12-23"), new Date("2026-12-20"), "Asha")
        .build(),
);