### STRATEGY PATTERN
Encapsulate a family of interchangeable behavior behind a single interface, and choose which one at runtime.

**SMELL**
```

function computeRefund(type: string, amount: number, hrs: number){
    
    if(rateType === 'flexible') 
        return hrs < 3 ? amount : amount * .5;
    if(rateType === 'partial') 
        return amount * .7;
    if(rateType === 'nonRefund') 
        return 0;
}
```
Every new ratetype opens `computeRefund()` to change.

> SWITCH or IF-ELSE CHAIN

#### Solution

```
interface RefundPolicy{
    completeRefund(amountPaid: number, hoursToCheckIn: number): number;
}

//IMPLEMENTATION
class FlexibleRefund implements RefundPolicy{
    completeRefund(amountPaid: number, hoursToCheckIn: number): number{
        return hrs < 3 ? amount : amount * .5;
    }
}

class NonRefundable implements RefundPolicy {
  computeRefund() { return 0; }
}
  
class PartialRefund implements RefundPolicy {
  constructor(private readonly pct: number) {} 
  
  computeRefund(amt: number) { return amt * this.pct; }
}

//CONTEXT
class Booking {
    constructor(private readonly amountPaid: number, private policy: RefundPolicy){

    }

    getRefund(hrs: number){
        return this.policy.computeRefund(this.amountPaid, hrs);
    }
    setPolicy(p : RefundPolicy){
        this.policy = p;
    }
} 

//CLIENT CODE

const b1 = new Booking(200, new FlexibleRefund());
const b2 = new Booking(150, new NonRefundable());
const b3 = new Booking(300, new PartialRefund(0.7));


console.log(b1.cancel(48));  
console.log(b1.cancel(10));  
console.log(b2.cancel(48));  
console.log(b3.cancel(1));   

```

The key thing to notice: the client's call site — b.cancel(hrs) — is identical regardless of policy. All the variation was decided at construction time by which object it passed in. The client branches once (choosing the strategy), never again.