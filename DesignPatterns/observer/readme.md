### Observer Pattern
A subject maintains a list of observers, and notifies them all when its state changes - without knowing whoe they are or what they do. One event, many independent reactions, and adding a reaction never touches the subject.

**Smell**
```
cancel(){
    this.status = "CANCELLED;
    this.email.send("...");
    this.inventory.release("...");
    this.analytics.track('...)
}
```

> Above is the SRP violation.

#### Anatomy : 4 parts

- The event
- The observer interface
- The subject
- Concrete Observers

```
interface IBookingCancelled{
    type: "Cancelled",
    bookingId: string,
    refund: number
}

interface IBookingObserver{
    onBookingCancelled(event: IBookingCancelled): void;
}


class Booking{
    private statue: "CONFIRMED" | "CANCELLED" = "CONFIRMED";
    private readonly observers : IBookingObserver[] = [];

    constructor(readonly id: string, private readonly amount: number){}

    subscribe(o : IBookingObserver):void{
        this.observers.push(o);
    }
    unSubscribe(o : IBookingObserver):void{
        const idx = this.observers.indexOf(o);
        if(index >= 0)
            this.observers.splice(i, 1);
    }
    cancel(): void {
        if (this.status === "CANCELLED") 
            throw new Error(`${this.id} already cancelled`);
        this.status = "CANCELLED";
    
        const event: BookingCancelled = { type: "BookingCancelled", bookingId: this.id, refund: this.amountPaid };
        
        this.notify(event);// announce — don't do the reactions here
  }

  private notify(event: BookingCancelled): void {
    for (const o of this.observers){
        o.onBookingCancelled(event);
    }
  }
}


//OBSERVERS
class EmailObserver implements IBookingObserver {
  onBookingCancelled(e: BookingCancelled): void {
    console.log(`[email] Booking ${e.bookingId} cancelled, refund ${e.refund}`);
  }
}

class InventoryObserver implements IBookingObserver {
  onBookingCancelled(e: BookingCancelled): void {
    console.log(`[inventory] freed room for ${e.bookingId}`);
  }
}

class AnalyticsObserver implements IBookingObserver {
  onBookingCancelled(e: BookingCancelled): void {
    console.log(`[analytics] cancellation tracked: ${e.bookingId}`);
  }
}

//CLIENT CODE
const booking = new Booking("bk1", 200);

booking.subscribe(new EmailObserver());
booking.subscribe(new InventoryObserver());
booking.subscribe(new AnalyticsObserver());   // add a 4th reaction? one line, zero edits to Booking

booking.cancel();

```


#### PUSH vs PULL

- Push -> the subject sends the data the observer needs
- Pull -> the subject sends only itself `onChange (subject)`

```
//PUSH

interface Observer { update(price: number): void; } 

class Stock {
  private observers: Observer[] = [];
  setPrice(price: number) {
    this.observers.forEach(o => o.update(price));
  }
}

class Display implements Observer {
  update(price: number) { 
    console.log(`Price: ${price}`); 
  }  
}

//PULL

interface Observer { update(stock: Stock): void; }

class Stock {
  private observers: Observer[] = [];
  constructor(public price: number) {}
  setPrice(price: number) {
    this.price = price;
    this.observers.forEach(o => o.update(this));
  }
}

class Display implements Observer {
  update(stock: Stock) { 
    console.log(`Price: ${stock.price}`); 
  }  
}

```

### Observer vs Pub/Sub

Who knows whom	
 - subject holds direct references to observers	
 - publisher & subscribers know only a broker/topic, never each other

Delivery	
 - synchronous, in-process, direct method call	
 - async, often cross-process, via a message bus (Kafka/SQS/EventEmitter)

Scope	
 - one object notifying its listeners	
 - system-wide event distribution