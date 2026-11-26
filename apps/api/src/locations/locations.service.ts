import { Injectable, Logger } from '@nestjs/common';
import { searchCities } from '@astalakshimi/reference';

export interface LocationSuggestion {
  name: string;
  state: string;
  country: string;
  slug?: string;
  label: string;
  type?: string;
  source: 'catalog' | 'osm';
}

interface PhotonFeature {
  properties?: {
    name?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    osm_value?: string;
  };
}

interface NominatimItem {
  name?: string;
  display_name?: string;
  type?: string;
  address?: {
    village?: string;
    hamlet?: string;
    town?: string;
    city?: string;
    suburb?: string;
    state_district?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

const ALLOWED_OSM_VALUES = new Set([
  'city',
  'town',
  'village',
  'hamlet',
  'suburb',
  'locality',
  'quarter',
  'neighbourhood',
  'municipality',
  'administrative',
]);

@Injectable()
export class LocationsService {
  private readonly logger = new Logger(LocationsService.name);
  private readonly cache = new Map<string, { expiresAt: number; data: LocationSuggestion[] }>();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000;
  private readonly MAX_CACHE_ENTRIES = 500;

  async search(query: string, country?: string): Promise<LocationSuggestion[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const normalizedCountry = (country || 'IN').trim().toUpperCase();
    const cacheKey = `${normalizedCountry}:${trimmed.toLowerCase()}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const catalogMatches: LocationSuggestion[] = (searchCities(trimmed, { limit: 6 }) || []).map((c) => ({
      name: c.name,
      state: c.state,
      country: c.country,
      slug: c.slug,
      label: c.label,
      type: 'city',
      source: 'catalog' as const,
    }));

    let osmMatches = await this.searchPhoton(trimmed, normalizedCountry);
    if (osmMatches.length === 0) {
      osmMatches = await this.searchNominatim(trimmed, normalizedCountry);
    }

    const seen = new Set<string>();
    const merged: LocationSuggestion[] = [];

    for (const item of [...catalogMatches, ...osmMatches]) {
      const key = `${item.name.trim().toLowerCase()}|${item.state.trim().toLowerCase()}`;
      if (!item.name.trim() || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= 12) break;
    }

    if (this.cache.size >= this.MAX_CACHE_ENTRIES) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(cacheKey, { expiresAt: Date.now() + this.CACHE_TTL_MS, data: merged });

    return merged;
  }

  private async searchPhoton(query: string, countryCode: string): Promise<LocationSuggestion[]> {
    try {
      const url = new URL('https://photon.komoot.io/api/');
      url.searchParams.set('q', query);
      url.searchParams.set('lang', 'en');
      url.searchParams.set('limit', '10');
      // Bias results toward India so local villages/towns rank first.
      if (countryCode === 'IN') {
        url.searchParams.set('lat', '20.5937');
        url.searchParams.set('lon', '78.9629');
      }

      const res = await fetch(url.toString(), {
        headers: { Accept: 'application/json', 'User-Agent': 'AstalakshimiMatrimony/1.0' },
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) return [];

      const json = (await res.json()) as { features?: PhotonFeature[] };
      const features = json?.features ?? [];
      const out: LocationSuggestion[] = [];

      for (const f of features) {
        const p = f.properties;
        if (!p) continue;
        if (countryCode === 'IN' && p.countrycode && p.countrycode.toUpperCase() !== 'IN') {
          continue;
        }
        if (p.osm_value && !ALLOWED_OSM_VALUES.has(p.osm_value)) {
          continue;
        }
        const name = (p.name || p.village || p.town || p.city || '').trim();
        if (!name) continue;
        const state = (p.state || p.county || '').trim();
        const country = (p.country || 'India').trim();
        const district = p.county && p.county.toLowerCase() !== name.toLowerCase() ? p.county.trim() : '';
        const labelParts = [name, district, state].filter(Boolean);
        out.push({
          name,
          state: state || 'Tamil Nadu',
          country,
          label: labelParts.join(', '),
          type: p.osm_value,
          source: 'osm',
        });
      }
      return out;
    } catch (err) {
      this.logger.debug(`Photon lookup failed: ${err instanceof Error ? err.message : String(err)}`);
      return [];
    }
  }

  private async searchNominatim(query: string, countryCode: string): Promise<LocationSuggestion[]> {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', query);
      url.searchParams.set('format', 'json');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('limit', '8');
      if (countryCode === 'IN') {
        url.searchParams.set('countrycodes', 'in');
      }

      const res = await fetch(url.toString(), {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'en',
          'User-Agent': 'AstalakshimiMatrimony/1.0',
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return [];

      const items = (await res.json()) as NominatimItem[];
      const out: LocationSuggestion[] = [];

      for (const item of items) {
        const addr = item.address || {};
        const name = (
          addr.village ||
          addr.hamlet ||
          addr.town ||
          addr.city ||
          addr.suburb ||
          item.name ||
          ''
        ).trim();
        if (!name) continue;
        const state = (addr.state || addr.state_district || addr.county || '').trim();
        const district =
          addr.state_district && addr.state_district.toLowerCase() !== name.toLowerCase()
            ? addr.state_district.trim()
            : '';
        const country = (addr.country || 'India').trim();
        out.push({
          name,
          state: state || 'Tamil Nadu',
          country,
          label: [name, district, state].filter(Boolean).join(', '),
          type: item.type || 'village',
          source: 'osm',
        });
      }
      return out;
    } catch (err) {
      this.logger.debug(`Nominatim lookup failed: ${err instanceof Error ? err.message : String(err)}`);
      return [];
    }
  }
}
