import type { MarketPriceRecord } from '../types';

export const COMMODITY_ALIASES: Record<string, string[]> = {
  Arecanut: ['Arecanut', 'Areca nut', 'Betelnut', 'Betelnuts', 'Betel nut', 'Supari', 'Chali', 'Arecanut(Betelnut/Supari)'],
  Coconut: ['Coconut'],
  Copra: ['Copra'],
  'Black Pepper': ['Black Pepper', 'Black pepper'],
  Banana: ['Banana', 'Banana (Ripe)', 'Banana (Raw)', 'Yelakki', 'Nendran', 'Robusta'],
  Coffee: ['Coffee', 'Coffee Raw', 'Coffee Arabica', 'Coffee Robusta', 'Parchment'],
  Cardamom: ['Cardamom', 'Small Cardamom', 'Green Cardamom'],
  Ginger: ['Ginger', 'Ginger (Green)', 'Fresh Ginger', 'Dry Ginger'],
  Turmeric: ['Turmeric', 'Turmeric (Raw)', 'Turmeric Finger', 'Curcuma'],
  Paddy: ['Paddy'],
  'Paddy(Dhan)(Common)': ['Paddy(Dhan)(Common)'],
  Ragi: ['Ragi'],
  Onion: ['Onion'],
  Potato: ['Potato'],
  Maize: ['Maize'],
  Tomato: ['Tomato'],
};

const VERIFIED_SOURCE_LABELS: Record<string, string[]> = {
  Arecanut: ['Arecanut', 'Arecanut(Betelnut/Supari)', 'Betelnuts'],
  Coconut: ['Coconut'],
  Copra: ['Copra'],
  'Black Pepper': ['Black Pepper', 'Black pepper'],
};

const SOURCE_TO_CANONICAL = new Map(
  Object.entries(VERIFIED_SOURCE_LABELS).flatMap(([canonical, sources]) =>
    sources.map((source) => [source.toLowerCase(), canonical] as const),
  ),
);

function normalizeDisplayState(rawState: unknown): string {
  const value = String(rawState ?? '').replace(/\s+/g, ' ').trim();
  if (value.toLowerCase() === 'keralam') return 'Kerala';
  return value;
}

export function getCommoditySearchTerms(cropName: string): string[] {
  const trimmed = cropName.trim();
  const normalized = trimmed.toLowerCase();

  for (const [standardName, aliases] of Object.entries(COMMODITY_ALIASES)) {
    if (standardName.toLowerCase() === normalized || aliases.some((alias) => alias.toLowerCase() === normalized)) {
      const verified = VERIFIED_SOURCE_LABELS[standardName];
      if (verified) return verified;
      // Single-identity sweep labels (Tomato, Ragi, ...) must not duplicate.
      if (aliases.length === 1 && aliases[0].toLowerCase() === standardName.toLowerCase()) {
        return [standardName];
      }
      return Array.from(new Set([standardName, ...aliases]));
    }
  }

  return [trimmed];
}

export function getCanonicalCommodityName(sourceCrop: string): string {
  return SOURCE_TO_CANONICAL.get(sourceCrop.trim().toLowerCase()) ?? sourceCrop;
}

export function mapMarketPriceRow(row: Record<string, unknown>): MarketPriceRecord {
  const crop = String(row.crop ?? '');

  return {
    id: String(row.id ?? ''),
    crop,
    canonical_crop: getCanonicalCommodityName(crop),
    state: normalizeDisplayState(row.state),
    district: String(row.district ?? ''),
    market: String(row.market ?? ''),
    price_date: String(row.price_date ?? ''),
    min_price: row.min_price != null ? Number(row.min_price) : undefined,
    max_price: row.max_price != null ? Number(row.max_price) : undefined,
    modal_price: Number(row.modal_price),
    unit: row.unit != null ? String(row.unit) : 'INR/quintal',
    source_name: row.source_name != null ? String(row.source_name) : 'AGMARKNET / DMI',
    source_url: row.source_url != null ? String(row.source_url) : null,
    variety: row.variety != null ? String(row.variety) : null,
    grade: row.grade != null ? String(row.grade) : null,
    fetched_at: row.fetched_at != null ? String(row.fetched_at) : null,
    created_at: row.created_at != null ? String(row.created_at) : undefined,
  };
}
