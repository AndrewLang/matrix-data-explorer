import { Injectable } from '@angular/core';

type MonacoModule = typeof import('monaco-editor');

declare global {
    interface Window {
        monaco?: MonacoModule;
    }
}

@Injectable({ providedIn: 'root' })
export class MonacoLoaderService {
    private static readonly BASE = 'assets/monaco';

    private loader?: Promise<MonacoModule>;

    load(): Promise<MonacoModule> {
        if (!this.loader) {
            this.loader = this.bootstrap();
        }
        return this.loader;
    }

    private bootstrap(): Promise<MonacoModule> {
        return new Promise((resolve, reject) => {
            if (window.monaco) {
                resolve(window.monaco);
                return;
            }
            this.configureEnvironment();
            const script = document.createElement('script');
            script.src = `${MonacoLoaderService.BASE}/vs/loader.js`;
            script.onload = () => this.loadEditor(resolve, reject);
            script.onerror = () => reject(new Error('Failed to load the Monaco loader'));
            document.body.appendChild(script);
        });
    }

    private loadEditor(
        resolve: (value: MonacoModule) => void,
        reject: (reason: Error) => void,
    ): void {
        const amd = (window as unknown as { require: AmdRequire }).require;
        amd.config({ paths: { vs: `${MonacoLoaderService.BASE}/vs` } });
        amd(['vs/editor/editor.main'], () => {
            if (window.monaco) {
                resolve(window.monaco);
            } else {
                reject(new Error('Monaco did not initialize'));
            }
        });
    }

    private configureEnvironment(): void {
        const base = `${location.origin}/${MonacoLoaderService.BASE}`;
        window.MonacoEnvironment = {
            getWorkerUrl: (): string =>
                URL.createObjectURL(
                    new Blob(
                        [
                            `self.MonacoEnvironment = { baseUrl: '${base}/' };` +
                                `importScripts('${base}/vs/base/worker/workerMain.js');`,
                        ],
                        { type: 'text/javascript' },
                    ),
                ),
        };
    }
}

interface AmdRequire {
    (modules: string[], onLoad: () => void): void;
    config(options: { paths: Record<string, string> }): void;
}
