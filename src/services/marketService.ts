import { supabase } from '../lib/supabase';
import type { MarketPriceRecord } from '../types';
import {
  getCommoditySearchTerms,
  mapMarketPriceRow,
} from './marketCommodityMapping';
import {
  computeMarketPriceTrend,
  maxIsoTimestamp,
  type MarketPriceLoadStatus,
  type MarketPriceTrend,
} from './marketResultSummary';

export { COMMODITY_ALIASES, getCommoditySearchTerms } from './marketCommodityMapping';
export type { MarketPriceLoadStatus, MarketPriceTrend } from './marketResultSummary';

export interface CommodityMapping {
  standardName: string;
  aliases: string[];
}

export interface MarketQueryFilter {
  crop?: string;
  state?: string;
  district?: string;
  market?: string;
  limit?: number;
}

export interface MarketAnalysisResult {
  records: MarketPriceRecord[];
  averageModalPrice: number | null;
  minObservedPrice: number | null;
  maxObservedPrice: number | null;
  historyCount: number;
  trend: MarketPriceTrend;
  latestPrice: MarketPriceRecord | null;
  source: string;
  /**
   * Load outcome so callers can distinguish a genuine "no records" state from a
   * failed database read.
   */
  status: MarketPriceLoadStatus;
  /**
   * The newest source (arrival) price date present in the loaded records, or null.
   */
  latestSourcePriceDate: string | null;
  /**
   * The most recent fetch/import timestamp present in the loaded records, or null.
   */
  latestFetchedAt: string | null;
}

const DEFAULT_QUERY_LIMIT = 250;
const DISTINCT_PAGE_SIZE = 1000;
const DISTINCT_MAX_PAGES = 100;

function emptyResult(
  status: MarketPriceLoadStatus,
  source: string,
): MarketAnalysisResult {
  return {
    records: [],
    averageModalPrice: null,
    minObservedPrice: null,
    maxObservedPrice: null,
    historyCount: 0,
    trend: 'insufficient_data',
    latestPrice: null,
    source,
    status,
    latestSourcePriceDate: null,
    latestFetchedAt: null,
  };
}

/**
 * Fetch real market records from the authoritative database / AGMARKNET records
 */
export async function fetchMarketPrices(
  filters: MarketQueryFilter
): Promise<MarketAnalysisResult> {
  const limit = filters.limit || DEFAULT_QUERY_LIMIT;

  if (!supabase) {
    return emptyResult('unconfigured', 'Database not configured');
  }

  try {
    let query = supabase
      .from('market_prices')
      .select('*')
      .order('price_date', { ascending: false })
      .order('market', { ascending: true })
      .limit(limit);

    if (filters.crop && filters.crop !== 'all') {
      const aliases = getCommoditySearchTerms(filters.crop);
      query = query.in('crop', aliases);
    }

    if (filters.state && filters.state !== 'all') {
      const normalizedState = filters.state.trim();
      if (normalizedState.toLowerCase() === 'kerala' || normalizedState.toLowerCase() === 'keralam') {
        query = query.in('state', ['Kerala', 'Keralam']);
      } else {
        query = query.ilike('state', `%${normalizedState}%`);
      }
    }

    if (filters.district && filters.district !== 'all') {
      query = query.ilike('district', `%${filters.district}%`);
    }

    if (filters.market && filters.market !== 'all') {
      query = query.ilike('market', `%${filters.market}%`);
    }

    const { data, error } = await query;

    if (error) {
      console.warn('Error querying market_prices:', error.message);
      return emptyResult('error', 'AGMARKNET / DMI (database read failed)');
    }

    const records: MarketPriceRecord[] = (data || []).map((row: Record<string, unknown>) =>
      mapMarketPriceRow(row),
    );

    if (records.length === 0) {
      return emptyResult('empty', 'AGMARKNET / Directorate of Marketing & Inspection');
    }

    const validPrices = records.map(r => r.modal_price).filter(p => !isNaN(p) && p > 0);
    const averageModalPrice =
      validPrices.length > 0
        ? Math.round(validPrices.reduce((a, b) => a + b, 0) / validPrices.length)
        : null;

    const minObserved =
      records.length > 0
        ? Math.min(...records.map(r => r.min_price ?? r.modal_price))
        : null;

    const maxObserved =
      records.length > 0
        ? Math.max(...records.map(r => r.max_price ?? r.modal_price))
        : null;

    const trend = computeMarketPriceTrend(records);

    const latestSourcePriceDate = maxIsoTimestamp(
      records.map((r) => r.price_date),
    );
    const latestFetchedAt = maxIsoTimestamp(records.map((r) => r.fetched_at));

    return {
      records,
      averageModalPrice,
      minObservedPrice: minObserved,
      maxObservedPrice: maxObserved,
      historyCount: records.length,
      trend,
      latestPrice: records[0] || null,
      source: records[0]?.source_name || 'AGMARKNET / Directorate of Marketing & Inspection',
      status: 'ok',
      latestSourcePriceDate,
      latestFetchedAt,
    };
  } catch (err: unknown) {
    console.error('Failed to retrieve market records:', err);
    return emptyResult('error', 'Error loading market data');
  }
}

/**
 * Enumerate every distinct non-empty value of an indexed text column in
 * `market_prices` via lexicographic keyset jumps (`.gt(column, cursor)`).
 * Unlike a single `.limit(1000)` query, this never stops early when a single
 * commodity or state accumulates more than 1,000 rows.
 */
async function fetchDistinctColumnValues(
  column: 'crop' | 'state',
  normalize?: (value: string) => string,
): Promise<string[]> {
  if (!supabase) return [];

  const values = new Set<string>();
  let cursor: string | null = null;

  try {
    for (let page = 0; page < DISTINCT_MAX_PAGES; page += 1) {
      let query = supabase
        .from('market_prices')
        .select(column)
        .order(column, { ascending: true })
        .limit(DISTINCT_PAGE_SIZE);

      if (cursor !== null) {
        query = query.gt(column, cursor);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) break;

      let lastRaw: string | null = null;
      for (const row of data as Array<Record<string, unknown>>) {
        const raw = typeof row[column] === 'string' ? row[column].trim() : '';
        if (!raw) continue;
        lastRaw = raw;
        const normalized = normalize ? normalize(raw) : raw;
        if (normalized) values.add(normalized);
      }

      if (data.length < DISTINCT_PAGE_SIZE || lastRaw === null || lastRaw === cursor) {
        break;
      }
      cursor = lastRaw;
    }

    return Array.from(values).sort();
  } catch {
    return Array.from(values).sort();
  }
}

/**
 * Distinct commodity labels actually stored in `market_prices` (un-truncated).
 */
export async function fetchDistinctMarketCrops(): Promise<string[]> {
  return fetchDistinctColumnValues('crop');
}

/**
 * Distinct state names actually stored in `market_prices` (un-truncated,
 * with "Keralam" normalized to "Kerala").
 */
export async function fetchDistinctMarketStates(): Promise<string[]> {
  return fetchDistinctColumnValues('state', (raw) =>
    raw.toLowerCase() === 'keralam' ? 'Kerala' : raw,
  );
}
