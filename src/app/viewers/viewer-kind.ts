import { ViewerKind } from './value-viewer-base';

export class ViewerKindResolver {
    static resolve(value: unknown, dataType: string): ViewerKind {
        const type = dataType.toLowerCase();
        if (ViewerKindResolver.isImage(value, type)) {
            return 'image';
        }
        if (ViewerKindResolver.isBinary(value, type)) {
            return 'binary';
        }
        if (ViewerKindResolver.isJson(value, type)) {
            return 'json';
        }
        if (ViewerKindResolver.isXml(value, type)) {
            return 'xml';
        }
        return 'text';
    }

    private static isImage(value: unknown, type: string): boolean {
        if (type.includes('image')) {
            return true;
        }
        return typeof value === 'string' && value.startsWith('data:image');
    }

    private static isBinary(value: unknown, type: string): boolean {
        if (type.includes('bytea') || type.includes('blob') || type.includes('binary')) {
            return true;
        }
        return typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value);
    }

    private static isJson(value: unknown, type: string): boolean {
        if (typeof value === 'object' && value !== null) {
            return true;
        }
        if (type.includes('json')) {
            return true;
        }
        return typeof value === 'string' && ViewerKindResolver.looksLikeJson(value);
    }

    private static isXml(value: unknown, type: string): boolean {
        if (type.includes('xml')) {
            return true;
        }
        return typeof value === 'string' && /^\s*<[^>]+>/.test(value);
    }

    private static looksLikeJson(value: string): boolean {
        const trimmed = value.trim();
        if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
            return false;
        }
        try {
            JSON.parse(trimmed);
            return true;
        } catch {
            return false;
        }
    }
}
