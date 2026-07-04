import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

/**
 * Puerto del bus de eventos de dominio (ADR-0007).
 * Implementación actual: EventEmitter2 in-process.
 * Para escalar: sustituir por un publicador Kafka particionado por marketId
 * sin tocar productores ni consumidores (dependen de esta clase).
 */
@Injectable()
export class DomainEventBus {
  constructor(private readonly emitter: EventEmitter2) {}

  publish<T>(event: string, payload: T): void {
    this.emitter.emit(event, payload);
  }
}
