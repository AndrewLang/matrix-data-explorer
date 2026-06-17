import { Injectable } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';

@Injectable({ providedIn: 'root' })
export class IpcService {
    call<TResult>(command: string, args?: Record<string, unknown>): Promise<TResult> {
        return invoke<TResult>(command, args);
    }
}
