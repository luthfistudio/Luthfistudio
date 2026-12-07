export type GameType = 'pool' | 'chess' | 'ludo' | 'monopoly' | 'snakes';
export type PoolMode = '8ball' | '9ball' | 'tournament';
export type GraphicsQuality = 'hd' | 'sedang' | 'petato';
export type ThemePreset = 'obsidian' | 'emerald' | 'ivory' | 'crimson';

export const POOL_BET_OPTIONS = [0, 100, 500, 1000, 2500, 5000] as const;

export interface PoolCueItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  buttHex: string;
  shaftHex: string;
  tipHex: string;
}

export interface PoolTableItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  feltBaseHex: string;
  feltHiHex: string;
  cushionHex: number;
  woodHex: string;
  woodGrainHex: string;
}

export interface PoolDecalItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  accentHex: string;
}

export const POOL_CUES: PoolCueItem[] = [
  { id: 'classic', name: 'Maple Klasik', desc: 'Stik kayu maple turnamen standar.', price: 0, buttHex: '#3b1a0c', shaftHex: '#e6c89c', tipHex: '#2563eb' },
  { id: 'obsidian_gold', name: 'Obsidian Emas', desc: 'Gagang hitam mengilap dengan cincin emas.', price: 1500, buttHex: '#111827', shaftHex: '#f5e1bf', tipHex: '#f59e0b' },
  { id: 'dragon_crimson', name: 'Naga Merah', desc: 'Stik crimson elegan untuk break keras.', price: 3000, buttHex: '#7f1d1d', shaftHex: '#f3d8b6', tipHex: '#ef4444' },
  { id: 'royal_sapphire', name: 'Safir Turnamen', desc: 'Gagang biru safir presisi tinggi.', price: 5000, buttHex: '#1e3a8a', shaftHex: '#f8ead4', tipHex: '#38bdf8' },
  { id: 'cyber_carbon', name: 'Karbon Pro X', desc: 'Serat karbon hitam doff dengan tip neon.', price: 8500, buttHex: '#090d16', shaftHex: '#cbd5e1', tipHex: '#22d3ee' },
];

export const POOL_TABLES: PoolTableItem[] = [
  { id: 'emerald_classic', name: 'Zamrud Klasik', desc: 'Karpet hijau zamrud & kayu mahoni.', price: 0, feltBaseHex: '#084b2e', feltHiHex: '#0d633d', cushionHex: 0x063922, woodHex: '#3b1b0c', woodGrainHex: '#1e0b04' },
  { id: 'tournament_blue', name: 'Biru Kejuaraan', desc: 'Karpet biru liga profesional & kenari.', price: 2500, feltBaseHex: '#0c3b6e', feltHiHex: '#165294', cushionHex: 0x092c54, woodHex: '#362115', woodGrainHex: '#1a0f09' },
  { id: 'burgundy_vip', name: 'Beludru Merah VIP', desc: 'Karpet merah anggur lounge eksklusif.', price: 4500, feltBaseHex: '#5c1122', feltHiHex: '#7f1d34', cushionHex: 0x450b18, woodHex: '#29150e', woodGrainHex: '#120804' },
  { id: 'midnight_violet', name: 'Ungu Kerajaan', desc: 'Karpet ungu mewah berbingkai emas.', price: 6500, feltBaseHex: '#2c144e', feltHiHex: '#432075', cushionHex: 0x200d3b, woodHex: '#24142e', woodGrainHex: '#110818' },
  { id: 'obsidian_pro', name: 'Arang Sultan', desc: 'Karpet gelap kontras tinggi anti silau.', price: 9000, feltBaseHex: '#1a202c', feltHiHex: '#2d3748', cushionHex: 0x11151d, woodHex: '#1e1b18', woodGrainHex: '#0c0b09' },
];

export const POOL_DECALS: PoolDecalItem[] = [
  { id: 'crown_8', name: 'Mahkota Bola 8', desc: 'Lambang mahkota klasik & angka 8.', price: 0, accentHex: '#fbbf24' },
  { id: 'golden_dragon', name: 'Naga Emas', desc: 'Ornamen lingkaran naga emas di tengah meja.', price: 1800, accentHex: '#f59e0b' },
  { id: 'phoenix_crest', name: 'Sayap Garuda', desc: 'Lambang sayap simetris emas elegan.', price: 3500, accentHex: '#38bdf8' },
  { id: 'diamond_club', name: 'Klub Berlian VIP', desc: 'Pola berlian geometris & bintang mewah.', price: 5500, accentHex: '#a855f7' },
  { id: 'luthfi_champion', name: 'Trofi Juara Luthfi', desc: 'Gambar piala turnamen eksklusif.', price: 7500, accentHex: '#22c55e' },
];

export interface PublicUserInfo {
  id: string;
  username: string;
  display_name: string;
  provider: 'local' | 'whatsapp' | 'instagram' | 'tiktok' | 'owner';
  provider_handle: string | null;
  role: 'player' | 'owner';
  avatar_color: string;
  points: number;
  owned_cues: string[];
  owned_tables: string[];
  owned_decals: string[];
  equipped_cue: string;
  equipped_table: string;
  equipped_decal: string;
  created_at: string;
  last_login_at: string;
  login_count: number;
}

export interface RoomPlayer {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  seatIndex: number;
  micEnabled: boolean;
  isSpeaking: boolean;
  isBot: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor?: string;
  text: string;
  isEmote?: boolean;
  timestamp: string;
}

export interface EmoteEvent {
  id: string;
  senderId: string;
  senderName: string;
  emoji: string;
  label: string;
  timestamp: string;
}

export const GAME_EMOTES: Array<{ emoji: string; label: string }> = [
  { emoji: '😂', label: 'Ngakak' },
  { emoji: '🔥', label: 'GG!' },
  { emoji: '😎', label: 'Keren' },
  { emoji: '😭', label: 'Ampun' },
  { emoji: '👏', label: 'Mantap' },
  { emoji: '😤', label: 'Fokus' },
  { emoji: '🎉', label: 'Menang' },
  { emoji: '🤝', label: 'Respek' },
];

// ============================================================================
// 8 BALL / 9 BALL / TOURNAMENT POOL STATE
// ============================================================================
export interface PoolBallState {
  id: number; // 0 = cue, 1..7 = solids, 8 = eight, 9..15 = stripes
  x: number;
  z: number;
  pocketed: boolean;
}

export interface PoolTrailPoint {
  id: number;
  frames: Array<{ x: number; z: number; pocketed: boolean }>;
}

export interface PoolTournamentBracket {
  round: 'semifinal_1' | 'semifinal_2' | 'final' | 'finished';
  sf1: [number, number];
  sf2: [number, number];
  sf1Winner: number | null;
  sf2Winner: number | null;
  finalPair: [number, number] | null;
  championSeat: number | null;
}

export interface PoolState {
  mode: PoolMode;
  betAmount: number;
  potAmount: number;
  tournament?: PoolTournamentBracket;
  balls: PoolBallState[];
  activeSeats: number[]; // current match seats (2 players per match)
  currentSeat: number; // active seatIndex
  seatGroups: Array<null | 'solids' | 'stripes'>; // 4 slots
  seatScores: Record<number, number>;
  ballInHand: boolean;
  shotCount: number;
  lastShotAngle: number;
  lastShotPower: number;
  // Server sends 60fps sampled animation keyframes of the last shot
  lastAnimationFrames: Array<Array<{ id: number; x: number; z: number; pocketed: boolean }>>;
  winnerSeat: number | null;
  statusMessage: string;
}

// ============================================================================
// CHESS STATE (Strictly 2 Players)
// ============================================================================
export interface ChessState {
  fen: string;
  turn: 'w' | 'b';
  activeSeats: number[]; // 0 = Putih, 1 = Hitam
  activeSeat: number;
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  isCheckmate: boolean;
  isDraw: boolean;
  winnerSeat: number | null; // 0 = Tim Putih, 1 = Tim Hitam
  moveHistory: string[];
  statusMessage: string;
}

// ============================================================================
// LUDO STATE
// ============================================================================
export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export interface LudoToken {
  id: number; // 0..3
  step: number; // -1 = home base, 0..50 = outer ring relative, 51..55 = home stretch, 56 = finished
}

export interface LudoState {
  activeSeats: number[];
  tokens: Record<number, LudoToken[]>;
  currentSeat: number;
  diceValue: number | null;
  hasRolled: boolean;
  validTokenIds: number[];
  consecutiveSixes: number;
  winnerSeat: number | null;
  statusMessage: string;
}

// ============================================================================
// MONOPOLY STATE (Strictly 2 Players)
// ============================================================================
export type MonopolyTileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'chest'
  | 'jail'
  | 'parking'
  | 'gotojail';

export interface MonopolyTileDef {
  index: number;
  name: string;
  type: MonopolyTileType;
  price?: number;
  rent?: number[];
  color?: string;
  group?: string;
}

export interface MonopolyPlayerState {
  seat: number;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  bankrupt: boolean;
}

export interface MonopolyState {
  players: MonopolyPlayerState[];
  owners: Record<number, number>;
  houses: Record<number, number>;
  currentSeat: number;
  dice: [number, number] | null;
  hasRolled: boolean;
  awaitingBuyTile: number | null;
  winnerSeat: number | null;
  statusMessage: string;
}

// ============================================================================
// SNAKES & LADDERS STATE
// ============================================================================
export interface SnakesJump {
  from: number;
  to: number;
}

export interface SnakesState {
  activeSeats: number[];
  positions: Record<number, number>;
  currentSeat: number;
  diceValue: number | null;
  consecutiveSixes: number;
  snakes: SnakesJump[];
  ladders: SnakesJump[];
  lastEvent: 'move' | 'ladder' | 'snake' | 'bonus6' | 'win' | null;
  winnerSeat: number | null;
  statusMessage: string;
}

export const MONOPOLY_TILES: MonopolyTileDef[] = [
  { index: 0, name: 'MULAI (GO)', type: 'go' },
  { index: 1, name: 'Jl. Sabang', type: 'property', price: 60, rent: [2, 10, 30, 90, 160, 250], color: '#8B5A2B', group: 'brown' },
  { index: 2, name: 'Dana Umum', type: 'chest' },
  { index: 3, name: 'Jl. Braga', type: 'property', price: 60, rent: [4, 20, 60, 180, 320, 450], color: '#8B5A2B', group: 'brown' },
  { index: 4, name: 'Pajak Kota', type: 'tax', price: 200 },
  { index: 5, name: 'St. Gambir', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 6, name: 'Jl. Dago', type: 'property', price: 100, rent: [6, 30, 90, 270, 400, 550], color: '#38BDF8', group: 'lightblue' },
  { index: 7, name: 'Kesempatan', type: 'chance' },
  { index: 8, name: 'Jl. Riau', type: 'property', price: 100, rent: [6, 30, 90, 270, 400, 550], color: '#38BDF8', group: 'lightblue' },
  { index: 9, name: 'Jl. Asia Afrika', type: 'property', price: 120, rent: [8, 40, 100, 300, 450, 600], color: '#38BDF8', group: 'lightblue' },
  { index: 10, name: 'Penjara', type: 'jail' },
  { index: 11, name: 'Jl. Malioboro', type: 'property', price: 140, rent: [10, 50, 150, 450, 625, 750], color: '#EC4899', group: 'pink' },
  { index: 12, name: 'PLN Energi', type: 'utility', price: 150, group: 'utility' },
  { index: 13, name: 'Jl. Prawirotaman', type: 'property', price: 140, rent: [10, 50, 150, 450, 625, 750], color: '#EC4899', group: 'pink' },
  { index: 14, name: 'Jl. Tugu', type: 'property', price: 160, rent: [12, 60, 180, 500, 700, 900], color: '#EC4899', group: 'pink' },
  { index: 15, name: 'St. Bandung', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 16, name: 'Jl. Tunjungan', type: 'property', price: 180, rent: [14, 70, 200, 550, 750, 950], color: '#F97316', group: 'orange' },
  { index: 17, name: 'Dana Umum', type: 'chest' },
  { index: 18, name: 'Jl. Darmo', type: 'property', price: 180, rent: [14, 70, 200, 550, 750, 950], color: '#F97316', group: 'orange' },
  { index: 19, name: 'Jl. Pemuda', type: 'property', price: 200, rent: [16, 80, 220, 600, 800, 1000], color: '#F97316', group: 'orange' },
  { index: 20, name: 'Parkir Bebas', type: 'parking' },
  { index: 21, name: 'Jl. Seminyak', type: 'property', price: 220, rent: [18, 90, 250, 700, 875, 1050], color: '#EF4444', group: 'red' },
  { index: 22, name: 'Kesempatan', type: 'chance' },
  { index: 23, name: 'Jl. Canggu', type: 'property', price: 220, rent: [18, 90, 250, 700, 875, 1050], color: '#EF4444', group: 'red' },
  { index: 24, name: 'Jl. Uluwatu', type: 'property', price: 240, rent: [20, 100, 300, 750, 925, 1100], color: '#EF4444', group: 'red' },
  { index: 25, name: 'St. Tugu', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 26, name: 'Jl. Thamrin', type: 'property', price: 260, rent: [22, 110, 330, 800, 975, 1150], color: '#EAB308', group: 'yellow' },
  { index: 27, name: 'Jl. Sudirman', type: 'property', price: 260, rent: [22, 110, 330, 800, 975, 1150], color: '#EAB308', group: 'yellow' },
  { index: 28, name: 'PDAM Air', type: 'utility', price: 150, group: 'utility' },
  { index: 29, name: 'SCBD District', type: 'property', price: 280, rent: [24, 120, 360, 850, 1025, 1200], color: '#EAB308', group: 'yellow' },
  { index: 30, name: 'Masuk Penjara', type: 'gotojail' },
  { index: 31, name: 'Kemang Raya', type: 'property', price: 300, rent: [26, 130, 390, 900, 1100, 1275], color: '#22C55E', group: 'green' },
  { index: 32, name: 'Senopati', type: 'property', price: 300, rent: [26, 130, 390, 900, 1100, 1275], color: '#22C55E', group: 'green' },
  { index: 33, name: 'Dana Umum', type: 'chest' },
  { index: 34, name: 'Menteng', type: 'property', price: 320, rent: [28, 150, 450, 1000, 1200, 1400], color: '#22C55E', group: 'green' },
  { index: 35, name: 'St. Gubeng', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 36, name: 'Kesempatan', type: 'chance' },
  { index: 37, name: 'PIK Boulevard', type: 'property', price: 350, rent: [35, 175, 500, 1100, 1300, 1500], color: '#2563EB', group: 'darkblue' },
  { index: 38, name: 'Pajak Mewah', type: 'tax', price: 100 },
  { index: 39, name: 'Pondok Indah', type: 'property', price: 400, rent: [50, 200, 600, 1400, 1700, 2000], color: '#2563EB', group: 'darkblue' },
];

export interface RoomSummary {
  id: string;
  name: string;
  gameType: GameType;
  poolMode?: PoolMode;
  betAmount?: number;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

export interface RoomSnapshot {
  id: string;
  name: string;
  gameType: GameType;
  poolMode?: PoolMode;
  betAmount?: number;
  hostId: string;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
  chatMessages: ChatMessage[];
  poolState?: PoolState;
  chessState?: ChessState;
  ludoState?: LudoState;
  monopolyState?: MonopolyState;
  snakesState?: SnakesState;
}
