interface INotification {
    send(msg: string): boolean;
}

class Email implements INotification {
    send(msg: string) {
        console.log("Sending Email...", msg)
        return true;
    }
}


class SMS implements INotification {
    send(msg: string) {
        console.log("Sending SMS...", msg)
        return true;
    }
}

class PushNotification implements INotification {
    send(msg: string) {
        console.log("Sending Push Notification...", msg)
        return true;
    }
}

class Notifier {
    constructor(private readonly notify: INotification) { }


    notifyUser(msg: string) {
        this.notify.send(msg);
    }
}

type Channel = "Email" | "Push";
class NotificationFactory {
    private static readonly notifications: Record<Channel, INotification> = {
        Email: new Email(),
        Push: new PushNotification()
    };

    static create(type: Channel): INotification {
        return NotificationFactory.notifications[type]
    }
}

class Main {

    exec() {
        // TYPE 1 : CLIENT HARDCODING CONCRETE IMPL.
        const sms = new SMS();

        new Notifier(sms).notifyUser("hi from SMS");

        //TYPE 2 : keywork : Concrete Impl map
        const notifications: Record<Channel, INotification> = {
            Email: new Email(),
            Push: new PushNotification()
        }
        new Notifier(notifications.Email ?? new SMS()).notifyUser("Hi from Email");

        //TYPE 3 : Factory
        new Notifier(NotificationFactory.create('Email')).notifyUser("Hi from push notifications!");
    }
}


new Main().exec()