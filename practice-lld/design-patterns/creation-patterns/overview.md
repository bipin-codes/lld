# DESIGN PATTERN REVISION

### CREATION PATTERNS

- FACTORY PATTERN

    Put which instance to create in a single place, and prevent littering code with `new`. Just ask Factory to do it. 
    
    Example

    ``` javascript
    interface Notifier{
        send(to: string, msg: string): void;
    }

    class EmailNotifier implements Notifier{
        send(to: string, msg: string){
            console.log('EMAIL')
        }
    }
    class SMSNotifier implements Notifier{
        send(to: string, msg: string){
            console.log('EMAIL')
        }
    }
    
    class NotifierFactory {
        static create(channel: "Email" | "SMS"): Notifier{
            case "Email":
                return new EmailNotifier();
            case "SMS":
                return new SMSNotifier();
        }
    }

    const notifier = NotifierFactory.create("EMAIL");
    notifier.send("bipingosain3492@gmail.com", "Hello World!");

    ```
- BUILDER PATTERN

    builds a complex object step by step with readable methods, and validate once in `build()`
    - Required fields go in the builder's constructor, so you can't forget them.
    - Optional fields have defaults, so callers set only what they need.
    - build() validates, so an invalid SearchQuery can never exist.
    - SearchQuery is immutable (all readonly) once built.

    #### In context of TS, the constructor can take an object with named fields, that solves problem of 'readability', 'order', 'required fields are enforced', 'adding a field(optional) doesn't break callers' 

    #### So why do we still need it in TS?

    - we have to do validations in `constructor`, whereas in builder pattern we can do that in `build()` method (central place) -> but this is a weak reason, and so is having immutable object after `build()`, same can be achieved with readonly and object with named fields too

    - building it in steps 
    ``` typescript
        function fromUrl(params: URLSearchParams): SearchQuery {
            const b = new SearchQueryBuilder(
                params.get("city")!,
                new Date(params.get("in")!),
                new Date(params.get("out")!),
            );

            if (params.has("stars"))      
                b.withMinStars(Number(params.get("stars")));
            if (params.has("minPrice"))   
                b.withPriceRange(Number(params.get("minPrice")), Number(params.get("maxPrice")));
            if (params.get("freeCancel") === "1") 
                b.onlyFreeCancellation();
            if (params.has("sort"))       
                b.sortedBy(params.get("sort") as SortBy);

            return b.build();   // validate once, at the end
        }
    ```


- SINGLETON PATTERN
    some things should exist only once in the whole app:
    - A db connection pool
    - A config object loaded from env or files, read once and shared everywhere
    - An in-memory cache

   _make the constructor private, so nobody can call new, and give the class one static method that creates the instance the first time & return ssame after that._

   - Imp points
        - In Node module exports are singleton by default `export const config = {url: process.env...}`
        - Node is Single Threaded, so multiple threads creating multiple instance isn't a problem, but a connection pool is setup async
            
            ``` typescript
                // ❌ BUGGY
                class Database {
                private static instance: Database | null = null;
                private constructor(readonly pool: Pool) {}

                static async getInstance(): Promise<Database> {
                    if (!Database.instance) {
                    const pool = await connectPool();             // ← pauses here
                    Database.instance = new Database(pool);
                    }
                    return Database.instance;
                }
                }

                // Two requests arrive at the same moment:
                Promise.all([Database.getInstance(), Database.getInstance()]);
                // Both see instance === null, both `await connectPool()`, and you get TWO pools.

            ```

            ```typescript
                // ✅ FIXED
                class Database {
                    private static instancePromise: Promise<Database> | null = null;
                    private constructor(readonly pool: Pool) {}

                    static getInstance(): Promise<Database> {
                        if (!Database.instancePromise) {
                            Database.instancePromise = connectPool().then((pool) => new Database(pool));
                        }
                        return Database.instancePromise;   // every caller awaits the SAME promise
                    }
                }
            ```
   
   ``` typescript
    class AppConfig{
        private static instance: AppConfig | null = null;
        readonly dbURL: string;
        readonly maxBookingNights: number;

        private constructor(){
            console.log('Loading config ....');
            this.dbURL = process.env.DB_URL ?? 'localhost';
            this.maxBookingNights = Number(process.env.MAX_NIGHTS ?? 30);
        }

        static getInstance(): AppConfig{
            if(!AppConfig.instance){
                AppConfig.instance = new AppConfig();
            }
            return AppConfig.instance;
        }
    }

    const a = AppConfig.getInstance();//prints loading config....
    const b = AppConfig.getInstance();//prints nothing...

   ```