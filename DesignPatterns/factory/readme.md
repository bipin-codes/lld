### Factory Pattern

Centralized object creation so clients depend on an abstraction, not on new `ConcreteClass`. It answers `which class do I instantiate?` in one place instead of scattering that decision everywhere.

**SMELL**
```
const inst = new ConcreteClass();

Inside client code...especially when we need to decide which ConcreteClass to create based on a runtime value (type, config, enum). Each such call site is welded to a concrete class. A factory collapses them
```

**When to avoid**
- Overkill if your usecase is simple, just one type to create

**Use when**
    
- Concrete types vary by runtime input
- Construction is non-trivial and you don't want it duplicated across call sites.

#### Three things called factory
1. Simple Factory : one method maps a key -> concrete
    ```     
    class NotificationFactory{

        private static readonly registry: Record<Channel, INotification> = {
            Email: new Email(),
            Push : new PushNotification()
        };

        static create(type: Channel): INotification{
            return NotificationFactory.registry[type];
        }
    }

    ```
2. Factory Method : a base class defines a creation method that subclass override to pick the concrete. Use only when the creating class itself varies

    ```
    abstract class Dialog{
        abstract createButton (): Button;
        render(){
            this.createButton().paint();
        }
    }

    class WindowsDialog extends Dialog{
        createButton(){
            return new WindowsButton();
        }
    }

    class WindowsDialog extends Dialog{
        createButton(){
            return new HTMLButton();
        }
    }
    ```
3. Abstract Factory : produces families of related objects meant to be used together

    ```
    interface UIFactory{
        createButton(): Button;
        createCheckBox(): Checkbox;
    }

    class MacFactory implements UIFactory{

    }

    class WinFactory implements UIFactory{

    }
    ```

**Switch vs Simple Factory**

- Use `map` when products are stateless & shareable
- Use `switch` when each call needs a fresh, stateful, instance

## PROBLEM
A reporting system lets users export a report in multiple formats: PDF, CSV, Excel, JSON. Each format has its own exporter that turns a Report into a file buffer. 
Users pick the format at request time (it arrives as a string from an API). More formats (HTML, XML) will be added later.

### FR
- Given a Report and a requested format, product the exported output
- Support PDF, CSV, Excel, JSON ~ New format shouldn't modify existing exporter code
- Format arrives as an untrusted string ~ Handle unsupported formats
- The client that triggers an export must not know or name concrete exporter class