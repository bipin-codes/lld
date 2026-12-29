// class PaymentService {
//     private static promise: Promise<PaymentService> | null = null
//     private constructor() { }

//     public static async getInstance(): Promise<PaymentService> {
//         if (!PaymentService.promise) {
//             PaymentService.promise = new Promise<PaymentService>((res, rej) => {
//                 setTimeout(() => {
//                     res(new PaymentService())
//                 }, 1000)
//             });
//         }
//         return PaymentService.promise
//     }

//     charge(amount: number) {
//         const id = BookingIdGenerator.getInstance().next();
//         console.log(`Charging ${amount} for id ${id}`);
//     }
// }



// const main2 = async () => {
//     const [i1, i2] = await Promise.all([
//         PaymentService.getInstance(),
//         PaymentService.getInstance()]
//     )
//     console.log(i1 === i2)
// }
// (async () => { await main2() })()


class PaymentService {
    private static instance: PaymentService | null = null;
    private readonly ids: BookingIdGenerator;

    private constructor(ids: BookingIdGenerator) {
        this.ids = ids;
    }


    static init(ids: BookingIdGenerator): PaymentService {
        if (PaymentService.instance)
            throw new Error("PaymentService already initialised");
        PaymentService.instance = new PaymentService(ids);
        return PaymentService.instance;
    }


    static getInstance(): PaymentService {
        if (!PaymentService.instance)
            throw new Error("PaymentService not initialised: call init() first");
        return PaymentService.instance;
    }

    charge(amount: number): string {
        const id = this.ids.next();
        console.log(`Charging ${amount} for id ${id}`);
        return id;
    }
}