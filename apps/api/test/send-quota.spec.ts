import { InMemoryCounterStore, SendQuota } from '../src/modules/email/send-quota';

describe('SendQuota', () => {
  let now: number;
  const clock = () => now;

  beforeEach(() => {
    now = Date.UTC(2026, 11, 1, 10, 0, 0);
  });

  it('libera até o limite por hora e depois pede para esperar a próxima hora', async () => {
    const quota = new SendQuota(new InMemoryCounterStore(clock), 'p1', clock);
    for (let i = 0; i < 3; i++) {
      expect(await quota.tryConsume({ hourly: 3, daily: 10 })).toEqual({ allowed: true });
    }
    now += 15 * 60_000;
    const blocked = await quota.tryConsume({ hourly: 3, daily: 10 });
    expect(blocked).toEqual({ allowed: false, window: 'hour', retryAfterMs: 45 * 60_000 });

    now += 45 * 60_000;
    expect(await quota.tryConsume({ hourly: 3, daily: 10 })).toEqual({ allowed: true });
  });

  it('respeita o limite diário mesmo com horas livres', async () => {
    const quota = new SendQuota(new InMemoryCounterStore(clock), 'p1', clock);
    for (let h = 0; h < 2; h++) {
      expect(await quota.tryConsume({ hourly: 5, daily: 6 }, 3)).toEqual({ allowed: true });
      now += 3_600_000;
    }
    const blocked = await quota.tryConsume({ hourly: 5, daily: 6 });
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) expect(blocked.window).toBe('day');
  });

  it('separa as cotas por provedor', async () => {
    const store = new InMemoryCounterStore(clock);
    const a = new SendQuota(store, 'a', clock);
    const b = new SendQuota(store, 'b', clock);
    expect(await a.tryConsume({ hourly: 1, daily: 1 })).toEqual({ allowed: true });
    expect(await b.tryConsume({ hourly: 1, daily: 1 })).toEqual({ allowed: true });
    expect((await a.tryConsume({ hourly: 1, daily: 1 })).allowed).toBe(false);
  });
});
