import { MonopolyTileDef } from '../../shared/gameTypes';

export interface CityArtwork {
  label: string;
  imageSrc: string;
  subtitle: string;
}

const SEMARANG_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#fef3c7"/>
    </linearGradient>
  </defs>
  <rect width="320" height="200" fill="url(#sky)"/>
  <circle cx="255" cy="48" r="24" fill="#fde047" opacity="0.9"/>
  <rect x="0" y="150" width="320" height="50" fill="#78350f"/>
  <rect x="26" y="72" width="268" height="82" fill="#fffbeb" stroke="#92400e" stroke-width="3"/>
  <polygon points="18,72 160,26 302,72" fill="#9a3412"/>
  <rect x="44" y="92" width="30" height="62" rx="15" fill="#7c2d12"/>
  <rect x="92" y="92" width="30" height="62" rx="15" fill="#7c2d12"/>
  <rect x="145" y="88" width="30" height="66" rx="15" fill="#451a03"/>
  <rect x="198" y="92" width="30" height="62" rx="15" fill="#7c2d12"/>
  <rect x="246" y="92" width="30" height="62" rx="15" fill="#7c2d12"/>
  <rect x="148" y="42" width="24" height="30" fill="#fffbeb"/>
</svg>`);

const MAKASSAR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <defs>
    <linearGradient id="sunset" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1e3a8a"/>
      <stop offset="55%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
  </defs>
  <rect width="320" height="135" fill="url(#sunset)"/>
  <circle cx="160" cy="108" r="32" fill="#fef08a"/>
  <rect x="0" y="130" width="320" height="70" fill="#0e7490"/>
  <path d="M0 148 Q80 138 160 148 T320 148 L320 200 L0 200 Z" fill="#155e75"/>
  <!-- Kapal Phinisi -->
  <path d="M90 134 L228 134 L205 154 L106 154 Z" fill="#451a03"/>
  <line x1="142" y1="44" x2="142" y2="134" stroke="#78350f" stroke-width="3.5"/>
  <line x1="186" y1="54" x2="186" y2="134" stroke="#78350f" stroke-width="3"/>
  <polygon points="142,48 104,126 142,126" fill="#fffbeb"/>
  <polygon points="145,52 182,126 145,126" fill="#fef3c7"/>
  <polygon points="188,60 220,126 188,126" fill="#fffbeb"/>
</svg>`);

const STATION_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <defs>
    <linearGradient id="stsky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e40af"/>
    </linearGradient>
  </defs>
  <rect width="320" height="200" fill="url(#stsky)"/>
  <rect x="0" y="148" width="320" height="52" fill="#334155"/>
  <path d="M30 85 H290 L300 138 H20 Z" fill="#e2e8f0"/>
  <rect x="36" y="76" width="248" height="16" rx="6" fill="#f97316"/>
  <rect x="44" y="96" width="52" height="24" rx="4" fill="#0f172a"/>
  <rect x="108" y="96" width="52" height="24" rx="4" fill="#0f172a"/>
  <rect x="172" y="96" width="52" height="24" rx="4" fill="#0f172a"/>
  <rect x="236" y="96" width="44" height="24" rx="4" fill="#38bdf8"/>
  <circle cx="72" cy="144" r="10" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
  <circle cx="136" cy="144" r="10" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
  <circle cx="200" cy="144" r="10" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
  <circle cx="256" cy="144" r="10" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
</svg>`);

const UTILITY_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <defs>
    <linearGradient id="utbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
  </defs>
  <rect width="320" height="200" fill="url(#utbg)"/>
  <circle cx="110" cy="100" r="46" fill="#fef08a" opacity="0.22"/>
  <polygon points="116,54 88,104 112,104 100,146 138,94 114,94" fill="#fde047"/>
  <path d="M214 54 C192 84, 180 104, 180 120 A34 34 0 0 0 248 120 C248 104, 236 84, 214 54 Z" fill="#bae6fd"/>
</svg>`);

export const MONOPOLY_CITY_IMAGES: Record<string, CityArtwork> = {
  jakarta: {
    label: 'Jakarta',
    imageSrc: '/src/assets/images/city_jakarta_monas_1796718274531.jpg',
    subtitle: 'Ibu Kota & Pusat Bisnis Nusantara',
  },
  bali: {
    label: 'Bali',
    imageSrc: '/src/assets/images/city_bali_uluwatu_1796718274546.jpg',
    subtitle: 'Pulau Dewata & Wisata Dunia',
  },
  yogya: {
    label: 'Yogyakarta',
    imageSrc: '/src/assets/images/city_yogya_tugu_1796718274772.jpg',
    subtitle: 'Kota Budaya & Keraton Istimewa',
  },
  bandung: {
    label: 'Bandung',
    imageSrc: '/src/assets/images/city_bandung_sate_1796718276779.jpg',
    subtitle: 'Paris van Java & Gedung Sate',
  },
  surabaya: {
    label: 'Surabaya',
    imageSrc: '/src/assets/images/city_surabaya_bridge_1796718275082.jpg',
    subtitle: 'Kota Pahlawan & Jembatan Suramadu',
  },
  raja_ampat: {
    label: 'Papua & NTT',
    imageSrc: '/src/assets/images/city_raja_ampat_1796718275100.jpg',
    subtitle: 'Kepulauan Zamrud Timur Indonesia',
  },
  semarang: {
    label: 'Semarang',
    imageSrc: SEMARANG_SVG,
    subtitle: 'Kota Lama & Lawang Sewu',
  },
  makassar: {
    label: 'Makassar',
    imageSrc: MAKASSAR_SVG,
    subtitle: 'Anging Mammiri & Pantai Losari',
  },
  station: {
    label: 'Stasiun Nusantara',
    imageSrc: STATION_SVG,
    subtitle: 'Jalur Kereta Api Cepat & Klasik',
  },
  utility: {
    label: 'Infrastruktur Nusantara',
    imageSrc: UTILITY_SVG,
    subtitle: 'Energi Listrik & Air Bersih',
  },
};

export function getMonopolyCityArt(tile?: MonopolyTileDef | null): CityArtwork | null {
  if (!tile) return null;
  if (tile.cityKey && MONOPOLY_CITY_IMAGES[tile.cityKey]) {
    return MONOPOLY_CITY_IMAGES[tile.cityKey];
  }
  if (tile.type === 'railroad') return MONOPOLY_CITY_IMAGES.station;
  if (tile.type === 'utility') return MONOPOLY_CITY_IMAGES.utility;
  return null;
}
