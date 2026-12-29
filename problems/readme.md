- Find the one core operation. Every LLD problem has a single method that is the problem. 

    `Logger: log(msg)` 
    
    `Rate limiter: allow(clientId) → boolean`. 
    
    `Parking lot: park(vehicle)` 
    
    Find that method first and everything hangs off it. 
    
    This alone kills the blank-page panic — you're not designing "a rate limiter," you're designing the thing that answers allow().

- Ask what varies. The extensibility axis. This tells you where the abstraction goes and which pattern shows up.

- Write requirements + out-of-scope as bullets. Restate, confirm, and fence off the HLD drift.

- Nouns → entities, then contracts before bodies. Same as logger.