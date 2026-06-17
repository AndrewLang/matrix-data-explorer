import { Injectable, signal } from '@angular/core';

export type ExecutionKind = 'idle' | 'running' | 'success' | 'error';

export interface ExecutionStatus {
    kind: ExecutionKind;
    message: string;
}

@Injectable({ providedIn: 'root' })
export class ExecutionStatusStore {
    private readonly state = signal<ExecutionStatus>({ kind: 'idle', message: 'Ready.' });

    readonly status = this.state.asReadonly();

    running(message: string): void {
        this.state.set({ kind: 'running', message });
    }

    success(message: string): void {
        this.state.set({ kind: 'success', message });
    }

    error(message: string): void {
        this.state.set({ kind: 'error', message });
    }
}
