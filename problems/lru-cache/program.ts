class ListNode {
    next !: ListNode;
    prev !: ListNode;
    constructor(public key: string, public value: string) { }
}


class LRU {
    private map: Map<string, ListNode> = new Map();
    private left: ListNode;
    private right: ListNode;

    constructor(private capacity: number) {
        this.left = new ListNode('-1', "");
        this.right = new ListNode('-1', "");

        this.left.next = this.right;
        this.right.prev = this.left;
    }

    set(key: string, value: string) {
        if (!this.map.has(key)) {
            const node = new ListNode(key, value);
            this.add(node);
            this.map.set(key, node);
        } else {
            const node = this.map.get(key)!;

            node.value = value;
            this.remove(node!)
            this.add(node!);
        }

        if (this.map.size > this.capacity) {
            const toRemove = this.left.next!;
            this.remove(toRemove);
            this.map.delete(toRemove.key);
        }
    }

    get(key: string): string | undefined {
        if (!this.map.has(key)) {
            return ""
        }
        const node = this.map.get(key)!;

        this.remove(node);
        this.add(node);

        return node?.value;

    }

    remove(node: ListNode) {
        const tempNext = node.next!;
        const tempPrev = node.prev!;

        tempPrev.next = tempNext;
        tempNext.prev = tempPrev;
    }
    add(node: ListNode) {
        const tempPrev = this.right.prev!;

        tempPrev.next = node;
        node.next = this.right;
        node.prev = tempPrev;
        this.right.prev = node;
    }
}