class Singleton {
    static #isInstance: Singleton;
    private constructor() { }

    //public getter
    public static get instance(): Singleton {
        if (!Singleton) {
            Singleton.#isInstance = new Singleton();
        }
        return Singleton.#isInstance;
    }
}


function clientCode() {
    const s1 = Singleton.instance;
    const s2 = Singleton.instance;

    if (s1 === s2) {
        console.log(
            'Singleton works, both variables contain the same instance.'
        );
    } else {
        console.log('Singleton failed, variables contain different instances.');
    }

}

clientCode();