export type GameType =
  | 'pool'
  | 'chess'
  | 'ludo'
  | 'monopoly'
  | 'snakes'
  | 'gaple'
  | 'qiuqiu'
  | 'cangkul'
  | 'sambungkata'
  | 'tebakkata'
  | 'tts';
export type PoolMode = '8ball' | '9ball' | 'tournament';
export type GraphicsQuality = 'hd' | 'sedang' | 'petato';
export type ThemePreset = 'obsidian' | 'emerald' | 'ivory' | 'crimson';

export const POOL_BET_OPTIONS = [0, 100, 500, 1000, 2500, 5000] as const;

export const PAWN_COLOR_OPTIONS = [
  { id: 'ruby', name: 'Merah Delima', hex: '#dc2626' },
  { id: 'emerald', name: 'Hijau Zamrud', hex: '#16a34a' },
  { id: 'sapphire', name: 'Biru Safir', hex: '#2563eb' },
  { id: 'amber', name: 'Kuning Emas', hex: '#eab308' },
  { id: 'violet', name: 'Ungu Kerajaan', hex: '#8b5cf6' },
  { id: 'flame', name: 'Oranye Api', hex: '#f97316' },
  { id: 'rose', name: 'Pink Neon', hex: '#ec4899' },
  { id: 'cyan', name: 'Cyan Tropis', hex: '#06b6d4' },
] as const;

export interface PoolCueItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  buttHex: string;
  wrapHex: string;
  ringHex: string;
  shaftHex: string;
  tipHex: string;
  stylePattern: 'points' | 'flame' | 'rings' | 'carbon' | 'royal';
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
  pocketTrimHex: string;
}

export interface PoolDecalItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  accentHex: string;
}

export const POOL_CUES: PoolCueItem[] = [
  { id: 'classic', name: 'Maple Klasik', desc: 'Stik kayu maple turnamen dengan pegangan linen cokelat.', price: 0, buttHex: '#4a2010', wrapHex: '#1c1917', ringHex: '#e2e8f0', shaftHex: '#ebd1a7', tipHex: '#2563eb', stylePattern: 'points' },
  { id: 'obsidian_gold', name: 'Obsidian Emas', desc: 'Kayu eboni gelap berukir empat mata tombak emas 24K.', price: 1500, buttHex: '#111827', wrapHex: '#09090b', ringHex: '#f59e0b', shaftHex: '#f5e1bf', tipHex: '#d97706', stylePattern: 'points' },
  { id: 'dragon_crimson', name: 'Naga Merah', desc: 'Stik mahoni merah menyala dengan cincin perak presisi.', price: 3000, buttHex: '#7f1d1d', wrapHex: '#18181b', ringHex: '#fbbf24', shaftHex: '#f3d8b6', tipHex: '#dc2626', stylePattern: 'flame' },
  { id: 'royal_sapphire', name: 'Safir Turnamen', desc: 'Gagang biru safir berlapis pernis kaca mengilap.', price: 5000, buttHex: '#1e3a8a', wrapHex: '#0f172a', ringHex: '#38bdf8', shaftHex: '#f8ead4', tipHex: '#0284c7', stylePattern: 'rings' },
  { id: 'cyber_carbon', name: 'Karbon Pro X', desc: 'Serat karbon anyam hitam doff rendah defleksi.', price: 8500, buttHex: '#090d16', wrapHex: '#1e293b', ringHex: '#22d3ee', shaftHex: '#334155', tipHex: '#06b6d4', stylePattern: 'carbon' },
  { id: 'rosewood_crown', name: 'Rosewood Mahkota', desc: 'Kayu sonokeling eksotis dengan tatah mutiara putih.', price: 4200, buttHex: '#5b1f18', wrapHex: '#292524', ringHex: '#fef3c7', shaftHex: '#eed5b0', tipHex: '#1d4ed8', stylePattern: 'royal' },
  { id: 'emerald_viper', name: 'Zamrud Viper', desc: 'Lapisan hijau zamrud metalik dengan pegangan kulit.', price: 6000, buttHex: '#064e3b', wrapHex: '#0c0a09', ringHex: '#34d399', shaftHex: '#f1dec0', tipHex: '#10b981', stylePattern: 'flame' },
  { id: 'pearl_platinum', name: 'Platinum Mutiara', desc: 'Bodi putih gading dengan sambungan baja tahan karat.', price: 7200, buttHex: '#cbd5e1', wrapHex: '#334155', ringHex: '#94a3b8', shaftHex: '#f8fafc', tipHex: '#3b82f6', stylePattern: 'rings' },
  { id: 'tiger_maple', name: 'Harimau Maple', desc: 'Serat kayu belang alami dengan keseimbangan pro.', price: 9500, buttHex: '#92400e', wrapHex: '#1c1917', ringHex: '#fde68a', shaftHex: '#f5dcb8', tipHex: '#ea580c', stylePattern: 'points' },
  { id: 'sultan_master', name: 'Sultan Masterpiece', desc: 'Edisi kolektor ukiran emas & berlian penuh.', price: 12000, buttHex: '#1e1b4b', wrapHex: '#09090b', ringHex: '#fbbf24', shaftHex: '#f7e6c9', tipHex: '#f59e0b', stylePattern: 'royal' },
];

export const POOL_TABLES: PoolTableItem[] = [
  { id: 'emerald_classic', name: 'Zamrud Klasik', desc: 'Karpet hijau zamrud, rel mahoni, & siku krom.', price: 0, feltBaseHex: '#084b2e', feltHiHex: '#0d633d', cushionHex: 0x063922, woodHex: '#5c2c16', woodGrainHex: '#2a1005', pocketTrimHex: '#d1d5db' },
  { id: 'tournament_blue', name: 'Biru Liga Dunia', desc: 'Karpet biru turnamen cerah, kayu kenari, & siku krom.', price: 2500, feltBaseHex: '#0c57b8', feltHiHex: '#1870db', cushionHex: 0x093e85, woodHex: '#6e3218', woodGrainHex: '#311408', pocketTrimHex: '#e2e8f0' },
  { id: 'burgundy_vip', name: 'Beludru Merah VIP', desc: 'Karpet merah anggur lounge mewah & siku emas.', price: 4500, feltBaseHex: '#691225', feltHiHex: '#8d1c35', cushionHex: 0x4a0b19, woodHex: '#3d1c12', woodGrainHex: '#1a0a05', pocketTrimHex: '#eab308' },
  { id: 'midnight_violet', name: 'Ungu Kerajaan', desc: 'Karpet ungu pekat dengan lis logam perak mengilap.', price: 6500, feltBaseHex: '#2c144e', feltHiHex: '#432075', cushionHex: 0x200d3b, woodHex: '#2c1836', woodGrainHex: '#13091a', pocketTrimHex: '#cbd5e1' },
  { id: 'obsidian_pro', name: 'Arang Sultan', desc: 'Karpet gelap kontras tinggi anti silau dengan emas.', price: 9000, feltBaseHex: '#1a202c', feltHiHex: '#2d3748', cushionHex: 0x11151d, woodHex: '#27221d', woodGrainHex: '#0d0b09', pocketTrimHex: '#fbbf24' },
  { id: 'teak_nusantara', name: 'Jati Nusantara', desc: 'Karpet biru laut & bingkai kayu jati cokelat madu.', price: 5200, feltBaseHex: '#0e4d64', feltHiHex: '#156987', cushionHex: 0x093748, woodHex: '#7c431e', woodGrainHex: '#3b1e0a', pocketTrimHex: '#e2e8f0' },
  { id: 'slate_championship', name: 'Abu Kejuaraan', desc: 'Karpet abu-abu slate modern standar TV turnamen.', price: 7800, feltBaseHex: '#334155', feltHiHex: '#475569', cushionHex: 0x1e293b, woodHex: '#1e1b18', woodGrainHex: '#09090b', pocketTrimHex: '#f1f5f9' },
  { id: 'royal_gold_club', name: 'Klub Emas 24K', desc: 'Karpet hijau tua eksklusif dengan siku kuningan emas.', price: 11000, feltBaseHex: '#063d2b', feltHiHex: '#0a5c41', cushionHex: 0x042b1e, woodHex: '#4a210f', woodGrainHex: '#1f0b04', pocketTrimHex: '#f59e0b' },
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
  avatar_url: string | null;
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
  play_seconds?: number;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  display_name: string;
  avatar_color: string;
  avatar_url: string | null;
  points: number;
  play_seconds: number;
}

export interface LeaderboardData {
  topPlayTime: LeaderboardEntry[];
  topPoints: LeaderboardEntry[];
}

export interface MusicTrackItem {
  id: string;
  title: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  source_type?: 'file' | 'youtube';
  youtube_id?: string | null;
  uploaded_by_id?: string | null;
  uploaded_by_name?: string | null;
  created_at: string;
}

export interface MusicRequestItem {
  id: string;
  trackId: string;
  trackTitle: string;
  requestedById: string;
  requestedByName: string;
  createdAt: string;
}

export interface MusicSyncState {
  tracks: MusicTrackItem[];
  currentTrackId: string | null;
  currentTrackIndex: number;
  startedAtMs: number;
  requestQueue: MusicRequestItem[];
  skipVotes: string[];
  skipThreshold: number;
  onlineCount: number;
}

export interface RoomPlayer {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  avatarUrl?: string | null;
  pawnColor?: string;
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
  senderAvatar?: string | null;
  senderIsBot?: boolean;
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

export type ChessMode = '1v1' | 'tournament';

export interface TournamentMatch {
  matchIndex: number;
  seatA: number;
  seatB: number | null; // null = BYE (lolos otomatis ke babak berikutnya)
  winnerSeat: number | null;
  status: 'pending' | 'playing' | 'finished';
}

export interface PoolTournamentBracket {
  roundIndex: number;
  roundName: string;
  totalPlayers: number;
  matches: TournamentMatch[];
  currentMatchIndex: number;
  eliminatedSeats: number[];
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
// CHESS STATE (1v1 or Custom Multi-Player Tournament)
// ============================================================================
export interface ChessState {
  mode?: ChessMode;
  tournament?: PoolTournamentBracket;
  fen: string;
  turn: 'w' | 'b';
  activeSeats: number[]; // [whiteSeat, blackSeat]
  activeSeat: number;
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  isCheckmate: boolean;
  isDraw: boolean;
  winnerSeat: number | null;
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
  city?: string;
  cityKey?:
    | 'semarang'
    | 'bandung'
    | 'yogya'
    | 'surabaya'
    | 'bali'
    | 'jakarta'
    | 'makassar'
    | 'raja_ampat'
    | 'station'
    | 'utility';
  landmarkDesc?: string;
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

// ============================================================================
// GAPLE (DOMINO 2 OR 4 PLAYERS)
// ============================================================================
export interface DominoTile {
  id: number;
  a: number;
  b: number;
}

export interface GapleChainTile {
  id: number;
  left: number;
  right: number;
  isDouble: boolean;
  playedBySeat: number;
}

export interface GapleState {
  activeSeats: number[];
  maxSlots: 2 | 4;
  currentSeat: number;
  hands: Record<number, DominoTile[]>;
  handCounts: Record<number, number>;
  boneyardCount: number;
  chain: GapleChainTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  consecutivePasses: number;
  lastPlayedTileId: number | null;
  winnerSeat: number | null;
  winReason: 'gaple' | 'deadlock' | null;
  scores: Record<number, number>;
  betAmount?: number;
  potAmount?: number;
  statusMessage: string;
}

// ============================================================================
// DOMINO QIU QIU (2–6 PLAYERS)
// ============================================================================
export interface QiuQiuHandRank {
  category: number; // 7=Enam Dewa, 6=Balak, 5=Murni Besar, 4=Murni Kecil, 3=QiuQiu(9-9), 2=Qiu+X, 1=Biasa
  categoryLabel: string;
  pairA: number;
  pairB: number;
  description: string;
  orderedIndices: [number, number, number, number];
}

export interface QiuQiuPlayerState {
  seat: number;
  chips: number;
  roundBet: number;
  folded: boolean;
  allIn: boolean;
  actedThisPhase: boolean;
  hand: DominoTile[];
  handCount: number;
  evalResult?: QiuQiuHandRank | null;
}

export interface QiuQiuState {
  activeSeats: number[];
  roundNumber: number;
  maxRounds: number;
  phase: 'bet_3' | 'bet_4' | 'showdown' | 'finished';
  dealerSeat: number;
  currentSeat: number;
  pot: number;
  currentBet: number;
  minRaise: number;
  players: QiuQiuPlayerState[];
  roundWinnerSeats: number[];
  winnerSeat: number | null;
  betAmount?: number;
  potAmount?: number;
  statusMessage: string;
}

// ============================================================================
// KARTU REMI CANGKUL (UP TO 8 PLAYERS)
// ============================================================================
export type RemiSuit = 'S' | 'H' | 'D' | 'C';

export interface RemiCard {
  id: string;
  suit: RemiSuit;
  rank: number; // 2..14 (11=J, 12=Q, 13=K, 14=A)
}

export interface CangkulTrickCard {
  seat: number;
  card: RemiCard;
}

export interface CangkulState {
  activeSeats: number[];
  maxSlots: number;
  hands: Record<number, RemiCard[]>;
  handCounts: Record<number, number>;
  drawPileCount: number;
  discardCount: number;
  trickLeadSeat: number;
  currentSeat: number;
  leadSuit: RemiSuit | null;
  trickCards: CangkulTrickCard[];
  playedHistory: CangkulTrickCard[];
  passedSeatsInTrick: number[];
  lastTrickWinnerSeat: number | null;
  trickNumber: number;
  winnerSeat: number | null;
  betAmount?: number;
  potAmount?: number;
  statusMessage: string;
}

// ============================================================================
// SAMBUNG KATA (2, 3, OR 4 PLAYERS)
// ============================================================================
export interface SambungKataEntry {
  seat: number;
  word: string;
  points: number;
}

export interface SambungKataState {
  activeSeats: number[];
  maxSlots: 2 | 3 | 4;
  currentSeat: number;
  eliminatedSeats: number[];
  lives: Record<number, number>;
  scores: Record<number, number>;
  requiredStart: string;
  currentWord: string;
  usedWords: string[];
  history: SambungKataEntry[];
  roundCount: number;
  winnerSeat: number | null;
  statusMessage: string;
}

// ============================================================================
// TEBAK KATA (2, 3, OR 4 PLAYERS)
// ============================================================================
export interface TebakKataState {
  activeSeats: number[];
  maxSlots: 2 | 3 | 4;
  currentSeat: number;
  roundNumber: number;
  maxRounds: number;
  category: string;
  clue: string;
  secretLength: number;
  revealedMask: string[];
  guessedLetters: string[];
  wrongLetters: string[];
  maxWrong: number;
  scores: Record<number, number>;
  solvedWord: string | null;
  roundFinished: boolean;
  winnerSeat: number | null;
  statusMessage: string;
}

// ============================================================================
// TTS / TEKA-TEKI SILANG (2, 3, OR 4 PLAYERS)
// ============================================================================
export interface TtsClueItem {
  id: string;
  number: number;
  direction: 'across' | 'down';
  row: number;
  col: number;
  length: number;
  clue: string;
  solved: boolean;
  solvedBySeat: number | null;
}

export interface TtsState {
  activeSeats: number[];
  maxSlots: 2 | 3 | 4;
  currentSeat: number;
  puzzleIndex: number;
  puzzleTitle: string;
  rows: number;
  cols: number;
  layout: string[]; // '#' = blok hitam, '.' = kotak huruf
  numbers: Record<string, number>; // "r,c" -> clue number
  filledGrid: Record<string, string>; // "r,c" -> huruf benar yang sudah terisi
  clues: TtsClueItem[];
  scores: Record<number, number>;
  winnerSeat: number | null;
  statusMessage: string;
}

export const MONOPOLY_TILES: MonopolyTileDef[] = [
  { index: 0, name: 'MULAI (GO)', type: 'go' },
  { index: 1, name: 'Kota Lama', city: 'Semarang', cityKey: 'semarang', landmarkDesc: 'Kawasan cagar budaya kolonial Jawa Tengah', type: 'property', price: 60, rent: [2, 10, 30, 90, 160, 250], color: '#8B5A2B', group: 'brown' },
  { index: 2, name: 'Dana Umum', type: 'chest' },
  { index: 3, name: 'Lawang Sewu', city: 'Semarang', cityKey: 'semarang', landmarkDesc: 'Ikon bersejarah seribu pintu di Semarang', type: 'property', price: 60, rent: [4, 20, 60, 180, 320, 450], color: '#8B5A2B', group: 'brown' },
  { index: 4, name: 'Pajak Kota', type: 'tax', price: 200 },
  { index: 5, name: 'St. Gambir', city: 'Jakarta', cityKey: 'station', landmarkDesc: 'Stasiun kereta api utama ibu kota', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 6, name: 'Jl. Braga', city: 'Bandung', cityKey: 'bandung', landmarkDesc: 'Jalan heritage seni & kafe kota Bandung', type: 'property', price: 100, rent: [6, 30, 90, 270, 400, 550], color: '#38BDF8', group: 'lightblue' },
  { index: 7, name: 'Kesempatan', type: 'chance' },
  { index: 8, name: 'Jl. Dago', city: 'Bandung', cityKey: 'bandung', landmarkDesc: 'Koridor asri perbukitan utara Bandung', type: 'property', price: 100, rent: [6, 30, 90, 270, 400, 550], color: '#38BDF8', group: 'lightblue' },
  { index: 9, name: 'Gedung Sate', city: 'Bandung', cityKey: 'bandung', landmarkDesc: 'Landmark kebanggaan Jawa Barat di Bandung', type: 'property', price: 120, rent: [8, 40, 100, 300, 450, 600], color: '#38BDF8', group: 'lightblue' },
  { index: 10, name: 'Penjara', type: 'jail' },
  { index: 11, name: 'Malioboro', city: 'Yogyakarta', cityKey: 'yogya', landmarkDesc: 'Pusat budaya & belanja legendaris Jogja', type: 'property', price: 140, rent: [10, 50, 150, 450, 625, 750], color: '#EC4899', group: 'pink' },
  { index: 12, name: 'PLN Energi', city: 'Nusantara', cityKey: 'utility', landmarkDesc: 'Jaringan listrik nasional Indonesia', type: 'utility', price: 150, group: 'utility' },
  { index: 13, name: 'Tugu Jogja', city: 'Yogyakarta', cityKey: 'yogya', landmarkDesc: 'Monumen bersejarah jantung Kota Yogyakarta', type: 'property', price: 140, rent: [10, 50, 150, 450, 625, 750], color: '#EC4899', group: 'pink' },
  { index: 14, name: 'Keraton Jogja', city: 'Yogyakarta', cityKey: 'yogya', landmarkDesc: 'Istana kesultanan berbudaya luhur di Jogja', type: 'property', price: 160, rent: [12, 60, 180, 500, 700, 900], color: '#EC4899', group: 'pink' },
  { index: 15, name: 'St. Bandung', city: 'Bandung', cityKey: 'station', landmarkDesc: 'Stasiun besar lintas selatan Jawa Barat', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 16, name: 'Jl. Tunjungan', city: 'Surabaya', cityKey: 'surabaya', landmarkDesc: 'Jalan bersejarah pusat niaga Kota Pahlawan', type: 'property', price: 180, rent: [14, 70, 200, 550, 750, 950], color: '#F97316', group: 'orange' },
  { index: 17, name: 'Dana Umum', type: 'chest' },
  { index: 18, name: 'Tugu Pahlawan', city: 'Surabaya', cityKey: 'surabaya', landmarkDesc: 'Monumen perjuangan rakyat Surabaya', type: 'property', price: 180, rent: [14, 70, 200, 550, 750, 950], color: '#F97316', group: 'orange' },
  { index: 19, name: 'Suramadu', city: 'Surabaya', cityKey: 'surabaya', landmarkDesc: 'Jembatan megah penghubung Surabaya & Madura', type: 'property', price: 200, rent: [16, 80, 220, 600, 800, 1000], color: '#F97316', group: 'orange' },
  { index: 20, name: 'Parkir Bebas', type: 'parking' },
  { index: 21, name: 'Seminyak', city: 'Bali', cityKey: 'bali', landmarkDesc: 'Pesisir sunset & resor mewah di Pulau Bali', type: 'property', price: 220, rent: [18, 90, 250, 700, 875, 1050], color: '#EF4444', group: 'red' },
  { index: 22, name: 'Kesempatan', type: 'chance' },
  { index: 23, name: 'Canggu', city: 'Bali', cityKey: 'bali', landmarkDesc: 'Pantai selancar tropis favorit wisatawan Bali', type: 'property', price: 220, rent: [18, 90, 250, 700, 875, 1050], color: '#EF4444', group: 'red' },
  { index: 24, name: 'Pura Uluwatu', city: 'Bali', cityKey: 'bali', landmarkDesc: 'Pura suci di atas tebing samudra Bali', type: 'property', price: 240, rent: [20, 100, 300, 750, 925, 1100], color: '#EF4444', group: 'red' },
  { index: 25, name: 'St. Tugu', city: 'Yogyakarta', cityKey: 'station', landmarkDesc: 'Stasiun ikonik pusat Kota Yogyakarta', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 26, name: 'Jl. Thamrin', city: 'Jakarta', cityKey: 'jakarta', landmarkDesc: 'Poros bisnis utama jantung Jakarta', type: 'property', price: 260, rent: [22, 110, 330, 800, 975, 1150], color: '#EAB308', group: 'yellow' },
  { index: 27, name: 'Bundaran HI', city: 'Jakarta', cityKey: 'jakarta', landmarkDesc: 'Landmark air mancur metropolitan Jakarta', type: 'property', price: 260, rent: [22, 110, 330, 800, 975, 1150], color: '#EAB308', group: 'yellow' },
  { index: 28, name: 'PDAM Tirta', city: 'Nusantara', cityKey: 'utility', landmarkDesc: 'Perusahaan air bersih kota Indonesia', type: 'utility', price: 150, group: 'utility' },
  { index: 29, name: 'Monas Jakarta', city: 'Jakarta', cityKey: 'jakarta', landmarkDesc: 'Monumen Nasional kebanggaan Indonesia', type: 'property', price: 280, rent: [24, 120, 360, 850, 1025, 1200], color: '#EAB308', group: 'yellow' },
  { index: 30, name: 'Masuk Penjara', type: 'gotojail' },
  { index: 31, name: 'Pantai Losari', city: 'Makassar', cityKey: 'makassar', landmarkDesc: 'Anjungan tepi laut terkenal di Makassar', type: 'property', price: 300, rent: [26, 130, 390, 900, 1100, 1275], color: '#22C55E', group: 'green' },
  { index: 32, name: 'Fort Rotterdam', city: 'Makassar', cityKey: 'makassar', landmarkDesc: 'Benteng maritim bersejarah Sulawesi Selatan', type: 'property', price: 300, rent: [26, 130, 390, 900, 1100, 1275], color: '#22C55E', group: 'green' },
  { index: 33, name: 'Dana Umum', type: 'chest' },
  { index: 34, name: 'Tanjung Bira', city: 'Makassar', cityKey: 'makassar', landmarkDesc: 'Pantai pasir putih eksotis Sulawesi Selatan', type: 'property', price: 320, rent: [28, 150, 450, 1000, 1200, 1400], color: '#22C55E', group: 'green' },
  { index: 35, name: 'St. Gubeng', city: 'Surabaya', cityKey: 'station', landmarkDesc: 'Stasiun sentral Jawa Timur di Surabaya', type: 'railroad', price: 200, rent: [25, 50, 100, 200], group: 'railroad' },
  { index: 36, name: 'Kesempatan', type: 'chance' },
  { index: 37, name: 'Labuan Bajo', city: 'Flores NTT', cityKey: 'raja_ampat', landmarkDesc: 'Gerbang kepulauan Komodo & Pulau Padar', type: 'property', price: 350, rent: [35, 175, 500, 1100, 1300, 1500], color: '#2563EB', group: 'darkblue' },
  { index: 38, name: 'Pajak Mewah', type: 'tax', price: 100 },
  { index: 39, name: 'Raja Ampat', city: 'Papua Barat', cityKey: 'raja_ampat', landmarkDesc: 'Surga gugusan pulau zamrud timur Indonesia', type: 'property', price: 400, rent: [50, 200, 600, 1400, 1700, 2000], color: '#2563EB', group: 'darkblue' },
];

export interface RoomSummary {
  id: string;
  name: string;
  gameType: GameType;
  poolMode?: PoolMode;
  chessMode?: ChessMode;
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
  chessMode?: ChessMode;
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
  gapleState?: GapleState;
  qiuqiuState?: QiuQiuState;
  cangkulState?: CangkulState;
  sambungkataState?: SambungKataState;
  tebakkataState?: TebakKataState;
  ttsState?: TtsState;
}
