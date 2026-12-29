
class BookingIdGenerator {
    private static instance: BookingIdGenerator | null = null
    private id: number = 0;

    private constructor() { }

    static getInstance(): BookingIdGenerator {
        if (!BookingIdGenerator.instance) {
            BookingIdGenerator.instance = new BookingIdGenerator();
        }

        return BookingIdGenerator.instance;
    }
    next() {
        this.id += 1;
        return `BK-${String(this.id).padStart(4, '0')}`
    }

    static resetForTests(): void {
        BookingIdGenerator.instance = null;
    }
}



const main = () => {
    const g1 = BookingIdGenerator.getInstance();   // "booking service"
    const g2 = BookingIdGenerator.getInstance();   // "payment service"

    console.log(g1.next());   // BK-0001
    console.log(g2.next());   // BK-0002
    console.log(g1 === g2);   // true
};
main()