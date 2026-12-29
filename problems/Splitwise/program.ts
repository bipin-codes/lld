// Build the core of an expense-sharing app like Splitwise. A group of people share expenses — someone pays for something, and the cost is split among the group. Splits aren't always equal: sometimes it's an even split, sometimes each person owes an exact amount, sometimes it's by percentage. The system tracks who owes whom, and I want to be able to ask for the balances — and ideally simplify them so the group settles up in the fewest transactions. TypeScript, in-memory. Design the core.
/*
1. Strategy — the primary pattern.
SplitStrategy interface with EqualSplit, ExactSplit, PercentSplit.Each is a self - contained algorithm for dividing a total; the manager holds one and calls calculate without knowing which it got.Why it fits: "how to split" is the thing that varies and that product keeps extending(a "share-based" split, a "by-adjustment" split) — so it's an interface with one method per implementation. Adding a split type is one new class, nothing existing changes. The tell for Strategy: interchangeable algorithms, caller picks one, and they never transition between themselves (that last part is what makes it Strategy and not State).

2. Factory — supporting.
SplitFactory.create(type) maps a SplitType enum to the right strategy.Why it's here: it centralizes construction so addExpense says "give me the EQUAL strategy" instead of new EqualSplit() scattered aroundUp. Honest caveat for the room: this is a lightweight "simple factory," and for three types it's borderline optional — you could inject the strategy directly.Say that: "I added a factory to decouple creation, but for a small fixed set you could just pass the strategy in — I wouldn't over-sell it." Not overclaiming a thin factory is itself a senior signal.

3. Debt simplification — an algorithm, NOT a pattern.
simplify() is min - cash - flow: compute each person's net position, then greedily match the biggest creditor with the biggest debtor until settled. This is the part your plan flags, and it's the meaty bit — but call it what it is.If an interviewer asks "what pattern is the simplification?", the correct answer is "none — it's a greedy algorithm over net balances, not a design pattern." Mislabeling an algorithm as a pattern is the kind of thing that reads as pattern - name - dropping.The senior move is the clean distinction: patterns organize code that varies; algorithms compute a result.

*/
const roundUp = (n: number) => Math.round(n * 100) / 100;

interface Split { userId: string; amount: number; }

// ---- STRATEGY: how a total is divided. One interface, three algorithms. ----
interface SplitStrategy {
    calculate(total: number, participants: string[], values?: number[]): Split[];
}

class EqualSplit implements SplitStrategy {
    calculate(total: number, participants: string[]): Split[] {
        const share = roundUp(total / participants.length);
        return participants.map((u) => ({ userId: u, amount: share }));
    }
}

class ExactSplit implements SplitStrategy {
    calculate(total: number, participants: string[], values?: number[]): Split[] {
        if (!values || values.length !== participants.length)
            throw new Error("exact amounts required");

        if (roundUp(values.reduce((a, b) => a + b, 0)) !== roundUp(total))
            throw new Error("exact amounts must sum to total");

        return participants.map((u, i) => ({ userId: u, amount: values[i] }));
    }
}

class PercentSplit implements SplitStrategy {
    calculate(total: number, participants: string[], values?: number[]): Split[] {
        if (!values || values.length !== participants.length)
            throw new Error("percents required");
        if (roundUp(values.reduce((a, b) => a + b, 0)) !== 100)
            throw new Error("percents must sum to 100");

        return participants.map((u, i) => ({ userId: u, amount: roundUp((total * values[i]) / 100) }));
    }
}

// ---- FACTORY: pick a strategy by type, so callers don't `new` concretes. ----
enum SplitType { EQUAL, EXACT, PERCENT }
class SplitFactory {
    static create(type: SplitType): SplitStrategy {
        switch (type) {
            case SplitType.EQUAL: return new EqualSplit();
            case SplitType.EXACT: return new ExactSplit();
            case SplitType.PERCENT: return new PercentSplit();
        }
    }
}

// ---- The coordinator: holds the pairwise balance sheet, updates it per expense. ----
class ExpenseManager {
    // balances[a][b] = how much a owes b (net; the mirror entry is its negative)
    private balances = new Map<string, Map<string, number>>();

    addExpense(paidBy: string, total: number, participants: string[], type: SplitType,
        values?: number[]): void {

        const splits = SplitFactory.create(type).calculate(total, participants, values);

        for (const { userId, amount } of splits) {
            if (userId === paidBy) continue;               // payer doesn't owe themselves
            this.adjust(userId, paidBy, amount);           // userId owes paidBy `amount`
        }
    }

    private adjust(debtor: string, creditor: string, amount: number): void {
        this.set(debtor, creditor, this.get(debtor, creditor) + amount);
        this.set(creditor, debtor, this.get(creditor, debtor) - amount);   // keep mirror in sync
    }
    private get(a: string, b: string): number {
        return this.balances.get(a)?.get(b) ?? 0;
    }
    private set(a: string, b: string, v: number): void {
        if (!this.balances.has(a))
            this.balances.set(a, new Map());
        this.balances.get(a)!.set(b, v);
    }

    showBalances(): void {
        console.log("Raw balances:");
        for (const [a, m] of this.balances)
            for (const [b, v] of m)
                if (v > 0) console.log(`  ${a} owes ${b}: ${roundUp(v)}`);
    }

    // ---- ALGORITHM (not a pattern): min-cash-flow debt simplification ----
    simplify(): void {
        // net[u] > 0 → u should RECEIVE; < 0 → u should PAY. Sum is always 0.
        const net = new Map<string, number>();
        for (const [a, m] of this.balances)
            for (const [b, v] of m) {
                net.set(a, (net.get(a) ?? 0) - v);           // a owes v → a pays
                net.set(b, (net.get(b) ?? 0) + v);
            }
        const bal = [...net.entries()].map(([u, v]) => ({ u, v: roundUp(v / 2) })); // each pair counted twice

        console.log("Simplified settlements:");
        while (true) {
            const cred = bal.reduce((m, x) => (x.v > m.v ? x : m), bal[0]);   // most owed
            const debt = bal.reduce((m, x) => (x.v < m.v ? x : m), bal[0]);   // owes most

            if (roundUp(cred.v) <= 0 || roundUp(debt.v) >= 0)
                break;

            const t = Math.min(cred.v, -debt.v);
            console.log(`  ${debt.u} pays ${cred.u}: ${roundUp(t)}`);
            cred.v -= t; debt.v += t;
        }
    }
}

// ---- Demo ----
const em = new ExpenseManager();
em.addExpense("A", 90, ["A", "B", "C"], SplitType.EQUAL);   // A paid 90, split 3 ways
em.addExpense("B", 30, ["A", "B"], SplitType.EQUAL);         // B paid 30, split with A
em.showBalances();
em.simplify();