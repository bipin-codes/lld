// Design a parking lot. Vehicles of different sizes — motorcycle, car, bus — enter, get assigned a spot, park, and pay on exit based on how long they stayed. Spots come in sizes too (small, medium, large), and a vehicle needs a spot it fits in. The lot spans multiple levels. On entry a vehicle gets a ticket; on exit the fee is calculated. TypeScript, in-memory. Design the core.

/* CORE OPERATION
    park(vehicle: Vehicle) : Ticket | null 
    unpark(ticket: Ticket) : number
*/

enum Size { SMALL, MEDIUM, LARGE }

abstract class Vehicle {
    constructor(public readonly plate: string, public readonly size: Size) { }
}

class Motorcycle extends Vehicle {
    constructor(plate: string) {
        super(plate, Size.SMALL);
    }
}

class Car extends Vehicle {
    constructor(plate: string) {
        super(plate, Size.MEDIUM);
    }
}

class Truck extends Vehicle {
    constructor(plate: string) {
        super(plate, Size.LARGE);
    }
}

enum VehicleType { MOTORCYCLE, CAR, TRUCK }
class VehicleFactory {
    static create(type: VehicleType, plate: string): Vehicle {
        switch (type) {
            case VehicleType.TRUCK:
                return new Truck(plate);
            case VehicleType.CAR:
                return new Car(plate);
            case VehicleType.MOTORCYCLE:
                return new Motorcycle(plate);
        }
    }
}

class ParkingSpot {
    private vehicle: Vehicle | null = null;

    constructor(public readonly id: string, public readonly size: Size) { }

    ifFree() {
        return this.vehicle === null
    }
    fits(vehicle: Vehicle) {
        return (vehicle.size <= this.size)
    }
    assign(v: Vehicle) {
        this.vehicle = v;
    }
    release() {
        this.vehicle = null;
    }
}

interface Ticket {
    vehicle: Vehicle;
    spot: ParkingSpot;
    entryTime: number;
}

interface PricingStrategy {
    calculate(ticket: Ticket, exitTime: number): number;
}

class FlatHourPricing implements PricingStrategy {
    constructor(private perHourPrice: number = 20) { }
    calculate(ticket: Ticket, exitTime: number): number {
        const hours = Math.ceil(exitTime - ticket.entryTime) / 3_600_000 || 1
        return hours * this.perHourPrice
    }
}
class SizeBasedPricing implements PricingStrategy {
    private rates = { [Size.SMALL]: 10, [Size.MEDIUM]: 20, [Size.LARGE]: 40 };
    calculate(ticket: Ticket, exitTime: number): number {
        const hours = Math.ceil((exitTime - ticket.entryTime)) / 3_600_000 || 1;
        return hours * this.rates[ticket.vehicle.size];
    }
}

class ParkingLot {
    private free = new Map<Size, ParkingSpot[]>();

    private parked = new Map<string, Ticket>(); //plate -> ticket

    constructor(private pricing: PricingStrategy) {
        this.free.set(Size.LARGE, [])
        this.free.set(Size.SMALL, [])
        this.free.set(Size.MEDIUM, [])
    }

    park(vehicle: Vehicle, now = Date.now()): Ticket | null {
        for (let s = vehicle.size; s <= Size.LARGE; s++) {// smallest fitting size first: own size, then larger
            const bucket = this.free.get(s) ?? [];

            if (bucket.length > 0) {
                const spot = bucket.pop()!;
                spot.assign(vehicle);
                const ticket: Ticket = { vehicle, spot, entryTime: now };
                this.parked.set(vehicle.plate, ticket);
                return ticket;
            }
        }
        console.log(`Full for ${vehicle.plate} `);

        return null;
    }

    unpark(plate: string, now = Date.now()): number {
        const ticket = this.parked.get(plate);
        if (!ticket) throw new Error(`no active ticket for ${plate}`);

        const fee = this.pricing.calculate(ticket, now);

        ticket.spot.release();
        this.free.get(ticket.spot.size)!.push(ticket.spot);   // spot returns to its bucket

        this.parked.delete(plate);
        console.log(`  unparked ${plate} from ${ticket.spot.id} → fee ${fee}`);
        return fee;
    }
}