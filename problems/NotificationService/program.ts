// interface INotification { subject: string; body: string; }

// enum ChannelType { SMS, EMAIL, PUSH }

// interface INotificationChannel {
//     send(address: string, n: INotification): Promise<void>;
// }

// class EmailChannel implements INotificationChannel {
//     async send(address: string, _n: INotification): Promise<void> {
//         console.log(`   email → ${address}`);
//     }
// }
// class SMSChannel implements INotificationChannel {
//     async send(address: string, _n: INotification): Promise<void> {
//         console.log(`   sms → ${address}`);
//     }
// }
// class PUSHChannel implements INotificationChannel {
//     async send(address: string, _n: INotification): Promise<void> {
//         console.log(`   push → ${address}`);
//     }
// }

// // ---- Retry infrastructure ----
// class SendError extends Error {
//     constructor(message: string, public readonly retryable: boolean) { super(message); }
// }
// const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// async function withRetry(
//     fn: () => Promise<void>,
//     opts: { maxAttempts?: number; baseDelayMs?: number } = {},
// ): Promise<void> {
//     const { maxAttempts = 3, baseDelayMs = 100 } = opts;
//     for (let attempt = 1; attempt <= maxAttempts; attempt++) {
//         try {
//             await fn();
//             return;
//         } catch (err) {
//             const retryable = err instanceof SendError ? err.retryable : true;
//             if (!retryable || attempt === maxAttempts) throw err;
//             const backoff = baseDelayMs * 2 ** (attempt - 1);
//             const jitter = Math.random() * backoff;
//             await sleep(backoff + jitter);
//         }
//     }
// }

// // ---- Channels (mocked at the provider boundary) ----


// // ---- Factory: cached (stateless channels), exhaustive switch ----
// class ChannelFactory {
//     private cache = new Map<ChannelType, INotificationChannel>();
//     create(type: ChannelType): INotificationChannel {
//         let channel = this.cache.get(type);
//         if (!channel) {
//             channel = this.build(type);
//             this.cache.set(type, channel);
//         }
//         return channel;
//     }
//     private build(type: ChannelType): INotificationChannel {
//         switch (type) {
//             case ChannelType.EMAIL: return new EmailChannel();
//             case ChannelType.SMS: return new SMSChannel();
//             case ChannelType.PUSH: return new PUSHChannel();
//         }
//     }
// }

// // ---- Observer subject: fan out to all subscribers, each on their channels, with retry ----
// interface Subscriber { id: string; address: string; channel: ChannelType[]; }

// class NotificationService {
//     private subscribers = new Map<string, Subscriber>();
//     private factory = new ChannelFactory();

//     subscribe(sub: Subscriber): void { this.subscribers.set(sub.id, sub); }
//     unsubscribe(id: string): void { this.subscribers.delete(id); }

//     async notify(n: INotification): Promise<void> {
//         const sends: Promise<void>[] = [];
//         for (const subscriber of this.subscribers.values()) {
//             for (const type of subscriber.channel) {
//                 const channel = this.factory.create(type);
//                 sends.push(withRetry(() => channel.send(subscriber.address, n)));
//             }
//         }
//         const results = await Promise.allSettled(sends);   // one failure doesn't sink the rest
//         const failed = results.filter((r) => r.status === "rejected").length;
//         if (failed > 0) console.log(`   ⚠️ ${failed} send(s) failed after retries`);
//     }
// }

// // ---- Demo ----
// async function demo() {
//     const svc = new NotificationService();
//     svc.subscribe({ id: "u1", address: "alice@x.com", channel: [ChannelType.EMAIL, ChannelType.PUSH] });
//     svc.subscribe({ id: "u2", address: "+9199999", channel: [ChannelType.SMS] });

//     console.log("Broadcasting 'Booking confirmed' to 2 subscribers:");
//     await svc.notify({ subject: "Booking confirmed", body: "See you soon" });
//     console.log("done.");
// }
// demo();