import type { MapProvider, MapProviderName } from '@/types';

/**
 * Map tile abstraction. Swapping providers later only means adding an entry here
 * and a value to MapProviderName — pages never hardcode tile URLs.
 */
export const mapProviders: Record<MapProviderName, MapProvider> = {
  osm: {
    name: 'osm',
    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  'esri-dark': {
    name: 'esri-dark',
    tileUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
  },
  google: {
    name: 'google',
    tileUrl: '',
    attribution: '&copy; Google',
  },
};

export function getMapProvider(name: MapProviderName = 'osm'): MapProvider {
  return mapProviders[name];
}

export const MAP_DEFAULT_ZOOM = 14;
export const MAP_CITY_ZOOM = 13;
