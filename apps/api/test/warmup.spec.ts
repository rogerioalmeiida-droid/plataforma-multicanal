import { effectiveDailyLimit, warmupDailyCap } from '../src/modules/email/warmup';

describe('warm-up', () => {
  it('começa em 50 e dobra progressivamente', () => {
    expect(warmupDailyCap(1)).toBe(50);
    expect(warmupDailyCap(2)).toBe(100);
    expect(warmupDailyCap(5)).toBe(800);
    expect(warmupDailyCap(999)).toBe(50000);
  });

  it('nunca passa do limite configurado do provedor', () => {
    expect(effectiveDailyLimit(500, true, 1)).toBe(50);
    expect(effectiveDailyLimit(500, true, 10)).toBe(500);
    expect(effectiveDailyLimit(500, false, 1)).toBe(500);
  });
});
