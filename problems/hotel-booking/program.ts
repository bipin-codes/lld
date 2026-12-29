/*
Design the core of a hotel booking system. A hotel has rooms of different types (standard, deluxe, suite). A guest searches for available rooms over a date range and books one. The critical rule: a room can't be double-booked — if two guests try to grab the last available room for overlapping dates, exactly one succeeds. A booking moves through a lifecycle: pending → confirmed → cancelled. Cancelling may trigger a refund, and the refund amount depends on how close to check-in the cancellation happens. TypeScript, in-memory. Design the core.


PHASE 1

    CORE OPS

        - search(hotelId: string, range: DateRange, type: RoomType): Room[]
        - book (roomId: string, range : DateRange, guest: Guest): BookingId
        - cancel (bookingId: string) : number

    Entities + RelationShip

        HOTEL -> many -> ROOMS
        ROOM
            type
            bookings: Booking[]
            isAvailable(range): boolean
        BOOKING
            room, guest, range: DateRange
            state: pending -> confirmed -> cancelled
            nightlyRate/total

        Clarifying?
            "If two guests try to book the last available room for overlapping dates at the same moment, is guaranteeing exactly one succeeds part of what I'm designing?"

            Yes
            "Check-and-book has to be atomic. In single-threaded JS, if I do the check and the insert synchronously with no await between them, nothing can interleave — it's atomic by the runtime. But that's a single-process guarantee. In a real system with multiple app servers hitting a shared DB, I'd enforce it at the data layer: a unique constraint on (room, overlapping-dates), or SELECT ... FOR UPDATE to lock the row, or optimistic locking with a version check and retry. The application-level check is an optimization; the DB constraint is the source of truth."

*/

class DateRange {
    constructor(public readonly checkIn: Date, public readonly checkOut: Date) {
        if (checkIn >= checkOut) throw new Error("checkout must be after checkIn")

    }
    overlaps(other: DateRange): boolean {
        return this.checkIn < other.checkOut && other.checkIn < this.checkOut;
    }
    nights(): number {
        return Math.round((this.checkOut.getTime() - this.checkIn.getTime()) / 86_400_000);
    }
}
enum RoomType {
    STANDARD, DELUXE, SUITE
}
enum BookingState {
    PENDING, CONFIRMED, CANCELLED
}

interface Guest {
    id: string;
    name: string
}

class Booking {
    state = BookingState.PENDING
    constructor(
        public readonly id: string,
        public readonly room: Room,
        public readonly guest: Guest,
        public readonly range: DateRange,
        public readonly total: number
    ) { }

    confirm(): void {
        if (this.state !== BookingState.PENDING)
            throw new Error(`cannot confirm a ${BookingState[this.state]} booking`)
        this.state = BookingState.CONFIRMED
    }

    cancle() {
        if (this.state === BookingState.CANCELLED)
            throw new Error("already cancelled");
        this.state = BookingState.CANCELLED;
    }
}

class Room {
    private bookings: Booking[] = [];

    constructor(
        public readonly id: string,
        public readonly type: RoomType,
        public readonly nightlyRate: number) { }

    // THE core method: free for a range iff no *active* booking overlaps it.
    isAvailable(range: DateRange): boolean {
        return !this.bookings.some(
            (b) => b.state !== BookingState.CANCELLED && b.range.overlaps(range),
        );
    }
    addBooking(b: Booking): void { this.bookings.push(b); }
}


interface RefundStrategy { calculate(booking: Booking, cancelTime: Date): number; }

class TieredRefund implements RefundStrategy {
    calculate(booking: Booking, cancelTime: Date): number {
        const msLeft = booking.range.checkIn.getTime() - cancelTime.getTime();
        const daysLeft = msLeft / 86_400_000;
        if (daysLeft >= 7) return booking.total;        // full
        if (daysLeft >= 2) return booking.total * 0.5;  // half
        return 0;                                        // <48h: none
    }
}


class HotelService {
    private rooms = new Map<string, Room>();
    private bookings = new Map<string, Booking>();
    private nextId = 1;

    constructor(private refundPolicy: RefundStrategy) { }

    addRoom(room: Room): void { this.rooms.set(room.id, room); }

    search(range: DateRange, type: RoomType): Room[] {
        return [...this.rooms.values()].filter((r) => r.type === type && r.isAvailable(range));
    }

    // THE atomic check-and-book. In single-threaded JS these two lines run with no
    // interleaving — atomic by the runtime. In a multi-server + shared-DB world this
    // becomes a unique constraint on (room, overlapping dates) or SELECT ... FOR UPDATE.
    book(roomId: string, range: DateRange, guest: Guest): Booking | null {
        const room = this.rooms.get(roomId);

        if (!room) return null;
        if (!room.isAvailable(range)) return null;                 // check

        const booking = new Booking(
            `B${this.nextId++}`,
            room,
            guest,
            range,
            room.nightlyRate * range.nights()
        );
        room.addBooking(booking);                                  // book — no await between the two
        this.bookings.set(booking.id, booking);
        return booking;
    }

    confirm(bookingId: string): void {
        this.bookings.get(bookingId)!.confirm();
    }

    cancel(bookingId: string, cancelTime = new Date()): number {
        const booking = this.bookings.get(bookingId);
        if (!booking) throw new Error("no such booking");

        const refund = this.refundPolicy.calculate(booking, cancelTime);
        booking.cancle();                                          // frees the dates (isAvailable ignores cancelled)

        return refund;
    }
}