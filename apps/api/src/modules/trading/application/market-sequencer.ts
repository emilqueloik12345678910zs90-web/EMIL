import { Injectable } from '@nestjs/common';

/**
 * Cola FIFO por mercado: dentro de un proceso jamás se ejecutan dos matchings
 * simultáneos del mismo mercado; mercados distintos progresan en paralelo.
 * (docs/matching-engine.md — Concurrencia, nivel 1)
 */
@Injectable()
export class MarketSequencer {
  private readonly tails = new Map<string, Promise<void>>();

  run<T>(marketId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(marketId) ?? Promise.resolve();
    const result = previous.then(() => task());
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(marketId, tail);
    void tail.then(() => {
      if (this.tails.get(marketId) === tail) this.tails.delete(marketId);
    });
    return result;
  }
}
