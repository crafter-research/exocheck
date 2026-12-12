import type { RuntimeAdapter } from "../oracle/types.ts";

export interface MutantSiteInfo {
  index: number;
  operator: string;
  lineno: number;
  description: string;
  source: string;
}

export interface BrowserMutantOutcome {
  index: number;
  operator: string;
  lineno: number;
  description: string;
  outcome: "KILLED" | "KILLED_TIMEOUT" | "SURVIVED" | "ERROR";
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout> | null;
}

/**
 * Single-live-worker Pyodide implementation of RuntimeAdapter with a main-thread
 * watchdog timer (`worker.terminate()` on timeout, no SharedArrayBuffer required).
 */
export class PyodideWorkerAdapter implements RuntimeAdapter {
  readonly id = "pyodide" as const;

  private worker: Worker | null = null;
  private workerFactory: () => Worker;
  private nextId = 1;
  private pending = new Map<number, PendingCall>();
  private lastLoadOpts: { assetBase: string; packages: string[] } | null = null;
  private syncedFiles: Record<string, Uint8Array> = {};
  private liveWorkerCount = 0;

  constructor(workerFactory: () => Worker) {
    this.workerFactory = workerFactory;
  }

  get activeWorkers(): number {
    return this.liveWorkerCount;
  }

  private spawnWorker(): Worker {
    if (this.worker) return this.worker;
    // Hard invariant #4: at most one live interpreter worker at a time.
    const w = this.workerFactory();
    this.liveWorkerCount = 1;
    w.onmessage = (
      event: MessageEvent<{
        id: number;
        ok: boolean;
        result?: unknown;
        error?: string;
      }>,
    ) => {
      const { id, ok, result, error } = event.data;
      const entry = this.pending.get(id);
      if (!entry) return;
      if (entry.timer !== null) clearTimeout(entry.timer);
      this.pending.delete(id);
      if (ok) {
        entry.resolve(result);
      } else {
        entry.reject(new Error(error ?? "Worker call failed"));
      }
    };
    w.onerror = (ev) => {
      this.failAllPending(new Error(ev.message || "Pyodide worker crashed"));
      this.terminateNow();
    };
    this.worker = w;
    return w;
  }

  private failAllPending(err: Error): void {
    for (const [, entry] of this.pending) {
      if (entry.timer !== null) clearTimeout(entry.timer);
      entry.reject(err);
    }
    this.pending.clear();
  }

  private terminateNow(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.liveWorkerCount = 0;
    }
  }

  private call<T>(
    payload: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<T> {
    const w = this.spawnWorker();
    const id = this.nextId;
    this.nextId += 1;

    return new Promise<T>((resolve, reject) => {
      const timer =
        timeoutMs > 0
          ? setTimeout(() => {
              this.pending.delete(id);
              this.terminateNow();
              reject(new Error(`WATCHDOG_TIMEOUT after ${timeoutMs}ms`));
            }, timeoutMs)
          : null;

      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });
      w.postMessage({ id, ...payload });
    });
  }

  async load(opts: { assetBase: string; packages: string[] }): Promise<void> {
    this.lastLoadOpts = opts;
    await this.call<null>(
      {
        type: "load",
        assetBase: opts.assetBase,
        wheels: opts.packages,
      },
      120_000,
    );
  }

  private async ensureReady(): Promise<void> {
    if (this.worker) return;
    if (!this.lastLoadOpts) {
      throw new Error("PyodideWorkerAdapter.load() must be called first");
    }
    await this.load(this.lastLoadOpts);
    if (Object.keys(this.syncedFiles).length > 0) {
      await this.writeFiles(this.syncedFiles);
    }
  }

  async writeFiles(files: Record<string, Uint8Array>): Promise<void> {
    for (const [k, v] of Object.entries(files)) {
      this.syncedFiles[k] = v;
    }
    await this.ensureReady();
    await this.call<null>({ type: "writeFiles", files }, 15_000);
  }

  async run(cmd: {
    argv: string[];
    cwd: string;
    timeoutMs: number;
  }): Promise<{ exitCode: number; stdout: string; stderr: string }> {
    await this.ensureReady();
    return this.call<{ exitCode: number; stdout: string; stderr: string }>(
      { type: "run", argv: cmd.argv, cwd: cmd.cwd },
      cmd.timeoutMs,
    );
  }

  async readFiles(paths: string[]): Promise<Record<string, Uint8Array>> {
    await this.ensureReady();
    return this.call<Record<string, Uint8Array>>(
      { type: "readFiles", paths },
      15_000,
    );
  }

  async listMutants(source: string): Promise<MutantSiteInfo[]> {
    await this.ensureReady();
    return this.call<MutantSiteInfo[]>({ type: "listMutants", source }, 15_000);
  }

  async runMutant(
    site: MutantSiteInfo,
    targetPath: string,
    testPath: string,
    timeoutMs: number,
  ): Promise<BrowserMutantOutcome> {
    await this.ensureReady();
    try {
      const res = await this.call<{ exitCode: number }>(
        {
          type: "runMutant",
          targetPath,
          testPath,
          mutatedSource: site.source,
        },
        timeoutMs,
      );
      const outcome =
        res.exitCode === 0
          ? "SURVIVED"
          : res.exitCode === 1
            ? "KILLED"
            : "ERROR";
      return {
        index: site.index,
        operator: site.operator,
        lineno: site.lineno,
        description: site.description,
        outcome,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("WATCHDOG_TIMEOUT")) {
        return {
          index: site.index,
          operator: site.operator,
          lineno: site.lineno,
          description: site.description,
          outcome: "KILLED_TIMEOUT",
        };
      }
      throw err;
    }
  }

  async dispose(): Promise<void> {
    this.failAllPending(new Error("Adapter disposed"));
    this.terminateNow();
  }
}
