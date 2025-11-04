import assert from "node:assert";

/**
 * Helper class to bridge callback-based events to async generators.
 * Manages a queue and provides backpressure handling.
 */
export class AsyncQueue<T> {
  private queue: T[] = [];
  private resolver: (() => void) | null = null;
  private _completed = false;
  private _error: Error | null = null;

  /**
   * Push an item to the queue and wake up any waiting consumer.
   */
  push(item: T): void {
    this.queue.push(item);
    if (this.resolver) {
      this.resolver();
      this.resolver = null;
    }
  }

  /**
   * Signal that no more items will be pushed (successful completion).
   */
  complete(): void {
    this._completed = true;
    if (this.resolver) {
      this.resolver();
      this.resolver = null;
    }
  }

  /**
   * Signal that an error occurred.
   */
  error(err: Error): void {
    this._error = err;
    if (this.resolver) {
      this.resolver();
      this.resolver = null;
    }
  }

  /**
   * Async generator that yields items as they become available.
   */
  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      // Yield all available items
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        assert(item !== undefined);
        yield item;
      }

      // Check for error
      if (this._error) {
        throw this._error;
      }

      // Check for completion
      if (this._completed) {
        break;
      }

      // Wait for next item, error, or completion
      await new Promise<void>((resolve) => {
        this.resolver = resolve;
      });
    }
  }
}
