enum PropertyType {
    HOTEL = "HOTEL",
    APARTMENT = "APARTMENT",
    HOSTEL = "HOSTEL",
}

// Shape of raw JSON from the partner: fields are optional because we can't trust it
interface RawProperty {
    id: string;
    type: string;
    name: string;
    basePrice: number;
    rooms?: number;
    minNights?: number;
    beds?: number;
}

interface IProperty {
    readonly id: string;
    readonly name: string;
    getPriceForStay(nights: number, guests: number): number;
    canBook(nights: number, guests: number): boolean;
}

class Hotel implements IProperty {
    private static readonly MAX_GUESTS = 4;

    constructor(
        readonly id: string,
        readonly name: string,
        private readonly basePrice: number,
        private readonly rooms: number,
    ) { }

    getPriceForStay(nights: number, guests: number): number {
        return this.basePrice * nights;
    }

    canBook(nights: number, guests: number): boolean {
        return guests <= Hotel.MAX_GUESTS;
    }
}

class Apartment implements IProperty {
    constructor(
        readonly id: string,
        readonly name: string,
        private readonly basePrice: number,
        private readonly minNights: number,
    ) { }

    getPriceForStay(nights: number, guests: number): number {
        return this.basePrice * nights;
    }

    canBook(nights: number, guests: number): boolean {
        return nights >= this.minNights;
    }
}

class Hostel implements IProperty {
    constructor(
        readonly id: string,
        readonly name: string,
        private readonly basePrice: number,
        private readonly beds: number,
    ) { }

    getPriceForStay(nights: number, guests: number): number {
        return this.basePrice * nights * guests; // priced per bed
    }

    canBook(nights: number, guests: number): boolean {
        return guests <= this.beds;
    }
}

class PropertyFactory {
    static create(item: RawProperty): IProperty {
        switch (item.type) {
            case PropertyType.HOTEL:
                if (item.rooms == null) throw new Error(`Hotel ${item.id} missing rooms`);
                return new Hotel(item.id, item.name, item.basePrice, item.rooms);

            case PropertyType.APARTMENT:
                if (item.minNights == null) throw new Error(`Apartment ${item.id} missing minNights`);
                return new Apartment(item.id, item.name, item.basePrice, item.minNights);

            case PropertyType.HOSTEL:
                if (item.beds == null) throw new Error(`Hostel ${item.id} missing beds`);
                return new Hostel(item.id, item.name, item.basePrice, item.beds);

            default:
                throw new Error(`Unknown property type: ${item.type}`);
        }
    }
}

// Importer: no `new Hotel()` etc. here, only the factory
function importFeed(raw: RawProperty[]): IProperty[] {
    const properties: IProperty[] = [];
    for (const item of raw) {
        try {
            properties.push(PropertyFactory.create(item));
        } catch (err) {
            console.warn(`Skipping ${item.id}: ${(err as Error).message}`);
        }
    }
    return properties;
}

// main
const feed: RawProperty[] = [
    { id: "p1", type: "HOTEL", name: "Canal View", basePrice: 120, rooms: 40 },
    { id: "p2", type: "APARTMENT", name: "Jordaan Loft", basePrice: 200, minNights: 3 },
    { id: "p3", type: "HOSTEL", name: "Backpacker Hub", basePrice: 25, beds: 60 },
    { id: "p4", type: "CASTLE", name: "Kasteel", basePrice: 900 },
];

for (const p of importFeed(feed)) {
    const nights = 3, guests = 2;
    console.log(
        `${p.name}: canBook=${p.canBook(nights, guests)}, price=${p.getPriceForStay(nights, guests)}`,
    );
}