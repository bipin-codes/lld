
interface IObserver {
    onChange(amount: number): void;
}

class Stock {
    private readonly observers: IObserver[];
    constructor() {
        this.observers = [];
    }

    setPrice(amount: number): void {
        console.log("This is amount!");
        this.notify(amount);
    }
    subscribe(observer: IObserver[]) {
        this.observers.push(...observer);
    }
    unSubscribe(observer: IObserver) {
        const idx = this.observers.indexOf(observer);
        if (idx >= 0)
            this.observers.splice(idx, 1);
    }
    notify(amount: number) {
        this.observers.forEach(x => x.onChange(amount));
    }
}

class PriceDisplay implements IObserver {
    onChange(amount: number): void {
        console.log(`Display price ${amount}`)
    }
}

class ThresholdAlert implements IObserver {
    private readonly THRESHOLD = 100 as const;

    onChange(amount: number): void {
        if (amount > this.THRESHOLD)
            console.log("ALERT!!!")
    }
}


class AuditLog implements IObserver {
    onChange(amount: number): void {
        console.log(`Price set to ${amount}!`)
    }
}

class MYProgram {
    exec() {
        const stock: Stock = new Stock();
        stock.subscribe([new AuditLog(), new ThresholdAlert(), new PriceDisplay]);
        stock.setPrice(105);
    }
}

new MYProgram().exec()
