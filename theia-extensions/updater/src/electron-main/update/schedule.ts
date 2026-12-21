// SPDX-License-Identifier: MIT
// At most one retry per automatic check. Never retry acceptance failures or
// rate limits early. A settings change invalidates callbacks already in flight.
export class CheckSchedule {
    private timer?: NodeJS.Timeout;
    private generation = 0;

    stop(): void {
        clearTimeout(this.timer);
        this.timer = undefined;
        ++this.generation;
    }

    start(intervalMinutes: number, check: () => Promise<boolean>): void {
        this.stop();
        const generation = this.generation;
        const schedule = (delay: number, retry: boolean) => {
            if (generation !== this.generation) { return; }
            this.timer = setTimeout(async () => {
                let transient = false;
                try { transient = await check(); }
                catch { /* Keep the next scheduled check without a tight retry loop. */ }
                finally {
                    const retryNext = transient && !retry;
                    schedule(retryNext ? 30000 : intervalMinutes * 60000, retryNext);
                }
            }, delay);
            this.timer.unref();
        };
        schedule(10000, false);
    }
}
