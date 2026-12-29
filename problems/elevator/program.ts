// Design the control logic for an elevator. People press call buttons on floors (up/down) and destination buttons inside the car. The elevator moves between floors, opening doors to pick up and drop off. With multiple requests queued, it shouldn't just serve them first-come-first-served — it should sweep efficiently. And with multiple elevators in a bank, a call has to be assigned to one of them. TypeScript, in-memory. Design the core.

/* ACTIONS 
    a. requestElevator(floor, direction) :
    b. selectFloor(floor)
*/

/* STATE
    a. IDLE
    b. MOVING_UP
    c. MOVING_DOWN
    d. DOORS_OPEN
*/

/*  Should a car server requests in swieep order (SCAN) or FCFS ? 
    
    SCAN : split requests into above me | below me instead of FIFO
*/

// "Strategy for dispatch; SCAN algorithm for one car's ordering — an algorithm, not a pattern; and a direction enum rather than the State pattern, because the phases are just a mode, not rich behavior. I'd reach for State if each phase handled actions differently, like the vending machine."

enum Direction { UP, DOWN, IDLE }

class ElevatorCar {
    private up = new Set<number>();
    private down = new Set<number>();

    direction: Direction = Direction.IDLE;

    constructor(public readonly id: number, public currentFloor = 0) { }

    addTarget(floor: number): void {
        if (floor > this.currentFloor)
            this.up.add(floor)
        else if (floor < this.currentFloor)
            this.down.add(floor)
        else
            console.log(`car ${this.id} doors open at ${floor}`);

        if (this.direction === Direction.IDLE)
            this.direction = floor > this.currentFloor ? Direction.UP : Direction.DOWN

    }

    hasWork(): boolean {
        return this.up.size > 0 || this.down.size > 0;
    }

    step(): void {
        if (!this.hasWork()) {
            this.direction = Direction.IDLE
            return;
        }
        if (this.direction === Direction.UP) {
            this.currentFloor++;
            if (this.up.delete(this.currentFloor))
                console.log(`car ${this.id} moving up doors will open at ${this.currentFloor}`);

            if (this.up.size === 0)
                this.direction = this.down.size ? Direction.DOWN : Direction.IDLE;
        }
        else if (this.direction === Direction.DOWN) {
            this.currentFloor--;

            if (this.down.delete(this.currentFloor))
                console.log(`car ${this.id} moving down doors will open at ${this.currentFloor}`);

            if (this.down.size === 0)
                this.direction = this.up.size ? Direction.UP : Direction.IDLE;
        }

    }
}

interface IDispatchStrategy {
    select(cars: ElevatorCar[], floor: number, dir: Direction): ElevatorCar
}

class NearestCarStrategy implements IDispatchStrategy {
    select(cars: ElevatorCar[], floor: number, dir: Direction): ElevatorCar {
        return cars.reduce((best, c) => {
            return Math.abs(c.currentFloor - floor) < Math.abs(best.currentFloor - floor) ? c : best
        })
    }
}

class ElevatorSystem {
    constructor(private cars: ElevatorCar[], private strategy: IDispatchStrategy) { }

    requestElevator(floor: number, dir: Direction) {
        const car = this.strategy.select(this.cars, floor, dir);
        console.log(`Hall call at ${floor} -> assigned car ${car.id} which is at ${car.currentFloor}`)

        car.addTarget(floor);
    }
    //once inside select the floor
    selectFloor(carId: number, floor: number) {
        const car = this.cars.find((c) => c.id === carId)
        car?.addTarget(floor);
    }
    //simulated ticks else we could use infinite loop
    run(ticks: number) {
        for (let i = 0; i < ticks; i++) {
            if (this.cars.some((c) => c.hasWork()))
                this.cars.forEach((c) => c.step())
        }
    }

}


