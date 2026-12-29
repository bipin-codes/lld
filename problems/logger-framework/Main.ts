interface IFormatter {
    format(info: Information): string
}
class JSONFormatter implements IFormatter {
    format(info: Information) {
        return JSON.stringify({ lvl: info.level, msg: info.msg, timestamp: new Date().toISOString() })
    }
}

interface ISink {

    level: Log_Level;
    write(msg: Information): void
}

class ToConsole implements ISink {

    constructor(public level: Log_Level, protected formatter: IFormatter) { }
    write(msg: Information): void {
        console.log(this.formatter.format(msg))
    }
}
class ToFile implements ISink {

    buffer: string[] = [];
    constructor(public level: Log_Level, protected formatter: IFormatter) { }

    write(msg: Information): void {
        const formatted = this.formatter.format(msg);
        this.buffer.push(formatted);
    }
}

enum Log_Level {
    INFO, WARNING, ERROR
}
type Information = {
    msg: string,
    level: Log_Level
}


class Logger {


    #sinks: ISink[] = [];
    static #logger: Logger;

    private constructor() { }

    static getInstance(): Logger {

        if (!Logger.#logger)
            Logger.#logger = new Logger();
        return Logger.#logger
    }


    setSinks(sinks: ISink[]) {
        this.#sinks = sinks;
    }

    clearSinks() {
        this.#sinks = []
    }

    log(info: Information) {
        for (const sink of this.#sinks) {
            if (info.level >= sink.level) {
                sink.write(info);
            }
        }
    }
}


class Main {
    exec() {

        const logger = Logger.getInstance();
        logger.setSinks([
            new ToConsole(Log_Level.INFO, new JSONFormatter()),
            new ToFile(Log_Level.ERROR, new JSONFormatter())]
        )

        logger.log({ msg: "Nice work!", level: Log_Level.INFO });
        logger.log({ msg: "Something broke!", level: Log_Level.ERROR });
        logger.log({ msg: "Something about to break!", level: Log_Level.WARNING });

    }
}