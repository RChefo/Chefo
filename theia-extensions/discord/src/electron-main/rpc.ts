// SPDX-License-Identifier: MIT
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { channel } from 'node:diagnostics_channel';
import { createConnection, Socket } from 'node:net';
import { applicationId, Presence, Status } from '../common/activity.js';

// Only transport outcomes. Never publish Discord responses, account data or activity text.
const diagnostics = channel('chefo.discord.rpc');
// Only a boolean is exposed to opt-in integration tests, never the user's text.
const verified = channel('chefo.discord.confirmed');
const MAX_FRAME = 1024 * 1024;
// Cursor and tab changes share one write budget, with margin above four seconds.
export const navigationInterval = 4100;
export function frame(op: number, data: unknown): Buffer {
    const payload = Buffer.from(JSON.stringify(data));
    const header = Buffer.alloc(8);
    header.writeUInt32LE(op);
    header.writeUInt32LE(payload.length, 4);
    return Buffer.concat([header, payload]);
}

export function activityFrame(activity: Presence | null, nonce: string): Buffer {
    return frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce });
}

// One async pipe per Electron process. No Discord user data is logged or retained.
export class DiscordRpc {
    private socket?: Socket;
    private ready = false;
    private index = 0;
    private delay = 1000;
    private seq = 0;
    private lastWrite = 0;
    private lastValue = '';
    private desired?: Presence;
    private timer?: NodeJS.Timeout;
    private pending?: NodeJS.Timeout;
    private ack?: NodeJS.Timeout;
    private lastNonce?: string;
    private readonly clearing = new WeakMap<Socket, string>();
    private state: Status = 'Off';

    constructor(
        private readonly notify: (status: Status) => void,
        private readonly connect = (index: number) => createConnection(process.platform === 'darwin'
            ? join(process.env.XDG_RUNTIME_DIR || tmpdir(), 'discord-ipc-' + index)
            : '\\\\.\\pipe\\discord-ipc-' + index)
    ) {}

    get status(): Status { return this.state; }

    private report(status: Status): void {
        if (this.state !== status) {
            this.state = status;
            this.notify(status);
        }
    }

    update(activity: Presence | null, immediate = false): void {
        if (!activity) { this.stop('Paused'); return; }
        this.desired = activity;
        if (this.ready) { this.flush(immediate); }
        else if (!this.socket && !this.timer) { this.open(); }
    }

    private open(): void {
        this.timer = undefined;
        if (!this.desired) { return; }
        this.report('Waiting for Discord');
        let socket: Socket;
        try { socket = this.connect(this.index); }
        catch { this.retry(); return; }
        this.socket = socket;
        let buffer = Buffer.alloc(0);
        socket.on('error', () => socket.destroy());
        socket.on('close', () => {
            if (this.socket !== socket) { return; }
            this.reset();
            this.report('Waiting for Discord');
            this.retry();
        });
        socket.setTimeout(4500, () => socket.destroy());
        socket.on('connect', () => {
            if (socket === this.socket) { socket.write(frame(0, { v: 1, client_id: applicationId })); }
        });
        socket.on('data', chunk => {
            if (socket !== this.socket && !this.clearing.has(socket)) { return; }
            buffer = Buffer.concat([buffer, Buffer.from(chunk)]);
            while (buffer.length >= 8) {
                const op = buffer.readUInt32LE(0);
                const length = buffer.readUInt32LE(4);
                if (length > MAX_FRAME || op === 2) { socket.destroy(); return; }
                if (buffer.length < length + 8) { return; }
                const payload = buffer.subarray(8, length + 8);
                buffer = buffer.subarray(length + 8);
                try {
                    const message = JSON.parse(payload.toString());
                    if (socket !== this.socket) {
                        if (message.cmd === 'SET_ACTIVITY' && this.clearing.get(socket) === message.nonce) {
                            diagnostics.publish(message.evt === 'ERROR' ? 'clear rejected' : 'cleared');
                            socket.destroy();
                            return;
                        }
                        continue;
                    }
                    if (op === 3) { socket.write(frame(4, message)); }
                    if (op !== 1) { continue; }
                    if (message.evt === 'READY' && !this.ready) {
                        socket.setTimeout(0);
                        this.ready = true;
                        this.delay = 1000;
                        this.report('Connected');
                        this.flush(true);
                    } else if (message.cmd === 'SET_ACTIVITY' && message.nonce === this.lastNonce) {
                        clearTimeout(this.ack);
                        if (message.evt === 'ERROR') {
                            this.lastValue = '';
                            this.report('Rejected by Discord');
                            diagnostics.publish('rejected');
                            this.pending = setTimeout(() => this.flush(false), 15000);
                        } else {
                            this.report('Sharing');
                            if (verified.hasSubscribers && this.lastValue) {
                                const requested: Presence = JSON.parse(this.lastValue);
                                const reply = message.data;
                                const start = requested.timestamps?.start;
                                const image = requested.assets.large_image;
                                const resolved = !image.startsWith('https://') ||
                                    reply?.assets?.large_image?.endsWith('/' + image.replace('https://', 'https/'));
                                verified.publish(Boolean(resolved && reply?.name === requested.name &&
                                    reply.details === requested.details && (reply.state ?? '') === (requested.state ?? '') &&
                                    reply.assets?.large_text === requested.assets.large_text &&
                                    (start ? [start, start * 1000].includes(reply.timestamps?.start) : !reply.timestamps?.start) &&
                                    this.lastValue === JSON.stringify(this.desired)));
                            }
                            diagnostics.publish('accepted');
                        }
                    }
                } catch { socket.destroy(); return; }
            }
        });
    }

    private retry(): void {
        if (!this.desired) { return; }
        this.index = (this.index + 1) % 10;
        this.timer = setTimeout(() => this.open(), this.index ? 60 : this.delay);
        if (!this.index) { this.delay = Math.min(30000, this.delay * 2); }
    }

    private flush(immediate: boolean): void {
        clearTimeout(this.pending);
        if (!this.desired || !this.ready || !this.socket) { return; }
        const value = JSON.stringify(this.desired);
        if (value === this.lastValue) { return; }
        // Coalesce editor churn. Never queue an old value behind a privacy change.
        const wait = navigationInterval - (Date.now() - this.lastWrite);
        if (!immediate && wait > 0) {
            this.pending = setTimeout(() => this.flush(false), wait);
            return;
        }
        this.lastNonce = String(++this.seq);
        this.lastWrite = Date.now();
        this.lastValue = value;
        this.socket.write(activityFrame(this.desired, this.lastNonce));
        clearTimeout(this.ack);
        this.ack = setTimeout(() => this.socket?.destroy(), 15000);
    }

    private reset(): void {
        clearTimeout(this.ack);
        clearTimeout(this.pending);
        clearTimeout(this.timer);
        this.timer = undefined;
        this.socket = undefined;
        this.ready = false;
        this.lastValue = '';
        this.lastNonce = undefined;
    }

    stop(status: 'Off' | 'Paused' = 'Off'): void {
        const socket = this.socket;
        const clear = this.ready && socket?.writable;
        this.desired = undefined;
        this.reset();
        this.index = 0;
        this.delay = 1000;
        if (socket && clear) {
            const nonce = String(++this.seq);
            this.clearing.set(socket, nonce);
            socket.write(activityFrame(null, nonce));
            setTimeout(() => socket.destroy(), 1500).unref();
        } else { socket?.destroy(); }
        this.report(status);
    }
}
