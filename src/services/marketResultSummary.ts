// Pure, dependency-free helpers for summarizing market-price result sets.
// Kept separate from marketService.ts so they can be unit-tested in plain Node
// without importing the Vite/Supabase client (which reads import.meta.env).

import { parseMarketPriceDate } from './marketFreshness.ts';

/** Load outcome for a market-price query. */
export type MarketPriceLoadStatus =
  | 'ok' // records were returned
  | 'empty' // the query succeeded but matched no rows
  | 'error' // the database read failed
  | 'unconfigured'; // Supabase client is not configured

export type MarketPriceTrend = 'up' | 'down' | 'stable' | 'insufficient_data';

export interface MarketTrendInputRecord {
  price_date: string;
  modal_price: number;
  market?: string;
  crop?: string;
  variety?: string | null;
  grade?: string | null;
}

/**
 * Returns the maximum (latest) ISO date/timestamp string from a list, or null.
 * Invalid or missing values are ignored. If every value is invalid, returns null.
 */
export function maxIsoTimestamp(
  values: Array<string | null | undefined>,
): string | null {
  let latest: string | null = null;
  let latestTime = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const time = new Date(value).getTime();
    if (!Number.isFinite(time)) continue;
    if (time > latestTime) {
      latestTime = time;
      latest = value;
    }
  }
  return latest;
}

function seriesKey(record: MarketTrendInputRecord): string {
  return JSON.stringify([
    (record.market ?? '').trim().toLowerCase(),
    (record.variety ?? '').trim().toLowerCase(),
    (record.grade ?? '').trim().toLowerCase(),
  ]);
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Compute price trend by comparing the latest reporting date against the
 * previous distinct reporting date (never across different markets/varieties
 * on the same date). Prefers matching (market, variety, grade) entries across
 * both dates, falling back to daily average modal prices when markets differ.
 */
export function computeMarketPriceTrend(
  records: MarketTrendInputRecord[],
): MarketPriceTrend {
  const byDate = new Map<string, MarketTrendInputRecord[]>();
  for (const record of records) {
    if (!parseMarketPriceDate(record.price_date)) continue;
    if (!Number.isFinite(record.modal_price) || record.modal_price <= 0) continue;
    const list = byDate.get(record.price_date);
    if (list) list.push(record);
    else byDate.set(record.price_date, [record]);
  }

  const dates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
  if (dates.length < 2) return 'insufficient_data';

  const latestRows = byDate.get(dates[0])!;
  const previousRows = byDate.get(dates[1])!;

  const prevByKey = new Map<string, number[]>();
  for (const row of previousRows) {
    const k = seriesKey(row);
    const arr = prevByKey.get(k);
    if (arr) arr.push(row.modal_price);
    else prevByKey.set(k, [row.modal_price]);
  }

  const pairedLatest: number[] = [];
  const pairedPrevious: number[] = [];
  for (const row of latestRows) {
    const prevVals = prevByKey.get(seriesKey(row));
    if (prevVals && prevVals.length > 0) {
      pairedLatest.push(row.modal_price);
      pairedPrevious.push(mean(prevVals));
    }
  }

  const latestAvg = pairedLatest.length > 0
    ? mean(pairedLatest)
    : mean(latestRows.map((r) => r.modal_price));
  const previousAvg = pairedPrevious.length > 0
    ? mean(pairedPrevious)
    : mean(previousRows.map((r) => r.modal_price));

  if (previousAvg <= 0) return 'insufficient_data';
  if (latestAvg > previousAvg * 1.02) return 'up';
  if (latestAvg < previousAvg * 0.98) return 'down';
  return 'stable';
}
