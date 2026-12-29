// Build the control logic for a vending machine. A user inserts coins, selects a product, and the machine dispenses it and returns any change. It holds a limited inventory per slot. 
// The obvious wrinkles: you can't select before inserting money, you can't dispense if there's not enough money in, you can't dispense a sold-out item, and inserting more money or cancelling has to behave sensibly at each point.

// Model this around state a machine can be in WAITING, MONEY_IN, DISPENSING

// PATTERNS
/*
State Pattern : Interface with the four actions, three concrete states (Idle, HasMoney, Dispensing) each implementing all four.

Composition Pattern : Each state holds a reference to the machine (private m: VendingMachine) so it can read/mutate shared data

A whiff of Strategy — and here's the honest distinction, because an interviewer might probe it. State and Strategy are structurally identical: both have a context delegating to a swappable interface. The difference is pure intent:

Strategy: the caller picks the algorithm, and it doesn't change itself. (Your pricing rules, your rate-limiter algorithms.)

State: the object swaps its own behavior as it moves through a lifecycle, and states choose their successors.
*/

interface Product { name: string; price: number; }

// Every action the machine supports. Each STATE implements all four —
// legal actions do the thing and return the next state; illegal ones reject and stay.
interface State {
    insertCoin(amount: number): State;
    selectProduct(slot: string): State;
    dispense(): State;
    cancel(): State;
}

// The context: holds the DATA (balance, inventory). States hold the LOGIC and
// mutate this via a back-reference. Machine just delegates every action to currentState.
class VendingMachine {
    private state: State;
    balance = 0;
    readonly inventory = new Map<string, { product: Product; qty: number }>();
    selectedSlot: string | null = null;

    constructor() { this.state = new IdleState(this); }

    stock(slot: string, product: Product, qty: number) { this.inventory.set(slot, { product, qty }); }

    insertCoin(amount: number) { this.state = this.state.insertCoin(amount); }
    selectProduct(slot: string) { this.state = this.state.selectProduct(slot); }
    dispense() { this.state = this.state.dispense(); }
    cancel() { this.state = this.state.cancel(); }

    get stateName() { return this.state.constructor.name; }
}

// ---- IdleState: no money in. Only inserting coins is legal. ----
class IdleState implements State {
    constructor(private m: VendingMachine) { }
    insertCoin(amount: number): State {
        this.m.balance += amount;
        console.log(`  inserted ${amount}, balance = ${this.m.balance}`);
        return new HasMoneyState(this.m);
    }
    selectProduct(_slot: string): State { console.log("  ✗ insert money first"); return this; }
    dispense(): State { console.log("  ✗ insert money first"); return this; }
    cancel(): State { console.log("  nothing to cancel"); return this; }
}

// ---- HasMoneyState: money is in. Select (with checks), add more, or cancel. ----
class HasMoneyState implements State {
    constructor(private m: VendingMachine) { }
    insertCoin(amount: number): State {
        this.m.balance += amount;
        console.log(`  inserted ${amount}, balance = ${this.m.balance}`);
        return this;                                   // stay, just more money
    }
    selectProduct(slot: string): State {
        const item = this.m.inventory.get(slot);
        if (!item) { console.log(`  ✗ no such slot ${slot}`); return this; }
        if (item.qty <= 0) { console.log(`  ✗ ${item.product.name} sold out`); return this; }
        if (this.m.balance < item.product.price) {
            console.log(`  ✗ need ${item.product.price}, have ${this.m.balance}`); return this;
        }
        this.m.selectedSlot = slot;                    // all checks pass → commit to vend
        console.log(`  selected ${item.product.name}`);
        return new DispensingState(this.m);
    }
    dispense(): State { console.log("  ✗ select a product first"); return this; }
    cancel(): State {
        console.log(`  refunding ${this.m.balance}`);
        this.m.balance = 0;
        return new IdleState(this.m);
    }
}

// ---- DispensingState: busy vending. Every action but dispense says "wait". ----
class DispensingState implements State {
    constructor(private m: VendingMachine) { }
    insertCoin(_a: number): State { console.log("  ✗ please wait, dispensing"); return this; }
    selectProduct(_s: string): State { console.log("  ✗ please wait, dispensing"); return this; }
    dispense(): State {
        const slot = this.m.selectedSlot!;
        const item = this.m.inventory.get(slot)!;
        item.qty -= 1;                                 // decrement stock
        const change = this.m.balance - item.product.price;
        console.log(`  🥤 dispensed ${item.product.name}` + (change > 0 ? `, change ${change}` : ""));
        this.m.balance = 0;                            // reset for next customer
        this.m.selectedSlot = null;
        return new IdleState(this.m);
    }
    cancel(): State { console.log("  ✗ please wait, dispensing"); return this; }
}

// ---- Demo: happy path + every illegal move ----
const vm = new VendingMachine();
vm.stock("A1", { name: "Cola", price: 25 }, 1);
vm.stock("A2", { name: "Water", price: 15 }, 0);   // deliberately sold out

console.log(`[${vm.stateName}] select before money:`); vm.selectProduct("A1");
console.log(`[${vm.stateName}] dispense before money:`); vm.dispense();
console.log(`[${vm.stateName}] insert 10:`); vm.insertCoin(10);
console.log(`[${vm.stateName}] select but underfunded:`); vm.selectProduct("A1");
console.log(`[${vm.stateName}] insert 20 more:`); vm.insertCoin(20);
console.log(`[${vm.stateName}] select sold-out A2:`); vm.selectProduct("A2");
console.log(`[${vm.stateName}] select A1 (ok now):`); vm.selectProduct("A1");
console.log(`[${vm.stateName}] dispense:`); vm.dispense();
console.log(`[${vm.stateName}] select A1 again (sold out):`); vm.insertCoin(25); vm.selectProduct("A1");
console.log(`[${vm.stateName}] final state`);