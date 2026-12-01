/**
 * Plano de aquecimento (warm-up) progressivo de domínio/IP.
 * Dia 1 = 50 envios, dobrando até alcançar o limite configurado do provedor.
 */
export const WARMUP_SCHEDULE = [50, 100, 200, 400, 800, 1500, 3000, 6000, 12000, 25000, 50000] as const;

export function warmupDailyCap(dayIndex: number): number {
  if (dayIndex < 1) return WARMUP_SCHEDULE[0];
  return WARMUP_SCHEDULE[Math.min(dayIndex, WARMUP_SCHEDULE.length) - 1];
}

export function effectiveDailyLimit(configuredDailyLimit: number, warmupEnabled: boolean, warmupDay: number): number {
  if (!warmupEnabled) return configuredDailyLimit;
  return Math.min(configuredDailyLimit, warmupDailyCap(warmupDay));
}
