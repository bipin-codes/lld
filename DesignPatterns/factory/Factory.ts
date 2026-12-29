

type Format = "PDF" | "XLXS" | "CSV"
interface IExporter {
    readonly format: Format;
    export(content: string): Buffer;
}

class PDFExporter implements IExporter {
    readonly format: Format = "PDF";
    export(content: string): Buffer {
        return Buffer.from(JSON.stringify(content));
    }
}

class XLSExporter implements IExporter {
    readonly format: Format = "XLXS";
    export(content: string): Buffer {
        return Buffer.from(JSON.stringify(content));
    }
}
class CSVExporter implements IExporter {
    readonly format: Format = "CSV";
    export(content: string): Buffer {
        return Buffer.from(JSON.stringify(content));
    }
}

class ExportFactory {
    private static readonly registry: Record<Format, IExporter> = {

        'CSV': new CSVExporter(),
        'PDF': new PDFExporter(),
        'XLXS': new XLSExporter()
    }
    static isValid(format: string): format is Format {
        return format in ExportFactory.registry;
    }
    static create(format: Format): IExporter {
        return ExportFactory.registry[format];
    }
}

class ExportService {
    export(format: string, content: string) {
        if (!ExportFactory.isValid(format)) {
            throw new Error("Invalid Format!");
        }

        return ExportFactory.create(format).export(content);
    }
}

class MainService {
    exec() {
        const exporter = new ExportService();
        const exported = exporter.export('CSV', 'CSV CONTENT TO BE EXPORTED');
        console.log("EXPORTED CONTENT!!!");
        console.log(exported.toString());
    }


}

new MainService().exec()