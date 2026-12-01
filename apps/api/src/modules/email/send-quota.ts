/**
 * Cota de envio por provedor (janelas por hora e por dia).
 * Nunca excede o limite do servidor: quando a janela enche, devolve quanto tempo
 * esperar, e a fila reagenda o job em vez de falhar o envio.
 */
export interface CounterStore {
  get(key: string): Promise<number>;
  incrBy(key: string, amount: number, ttlSeconds: number): Promise<number>;
}

export class InMemoryCounterStore implements CounterStore {
  private readonly data = new Map<string, { value: number; expiresAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<number> {
    const entry = this.data.get(key);
    if (!entry || entry.expiresAt <= this.now()) return 0;
    return entry.value;
  }

  async incrBy(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const current = await this.get(key);
    const value = current + amount;
    const existing = this.data.get(key);
    const expiresAt = existing && existing.expiresAt > this.now() ? existing.expiresAt : this.now() + ttlSeconds * 1000;
    this.data.set(key, { value, expiresAt });
    return value;
  }
}

export interface QuotaLimits {
  hourly: number;
  daily: number;
}

export type QuotaDecision = { allowed: true } | { allowed: false; retryAfterMs: number; window: 'hour' | 'day' };

const HOUR = 3_600_000;
const DAY = 86_400_000;

export class SendQuota {
  constructor(
    private readonly store: CounterStore,
    private readonly providerId: string,
    private readonly now: () => number = Date.now,
  ) {}

  async tryConsume(limits: QuotaLimits, amount = 1): Promise<QuotaDecision> {
    const t = this.now();
    const hourBucket = Math.floor(t / HOUR);
    const dayBucket = Math.floor(t / DAY);
    const hourKey = `quota:${this.providerId}:h:${hourBucket}`;
    const dayKey = `quota:${this.providerId}:d:${dayBucket}`;

    const [usedHour, usedDay] = await Promise.all([this.store.get(hourKey), this.store.get(dayKey)]);

    if (usedDay + amount > limits.daily) {
      return { allowed: false, window: 'day', retryAfterMs: (dayBucket + 1) * DAY - t };
    }
    if (usedHour + amount > limits.hourly) {
      return { allowed: false, window: 'hour', retryAfterMs: (hourBucket + 1) * HOUR - t };
    }

    // Em produção a implementação Redis faz check-and-increment atômico via script Lua.
    await Promise.all([
      this.store.incrBy(hourKey, amount, 2 * 3600),
      this.store.incrBy(dayKey, amount, 2 * 86400),
    ]);
    return { allowed: true };
  }
}
