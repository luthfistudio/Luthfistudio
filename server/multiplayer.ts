import { Chess } from 'chess.js';
import crypto from 'crypto';
import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ChatMessage,
  ChessMode,
  ChessState,
  EmoteEvent,
  GameType,
  LudoState,
  MONOPOLY_TILES,
  MonopolyState,
  MusicRequestItem,
  MusicSyncState,
  MusicTrackItem,
  PAWN_COLOR_OPTIONS,
  POOL_BET_OPTIONS,
  PoolBallState,
  PoolMode,
  PoolState,
  PoolTournamentBracket,
  RoomPlayer,
  RoomSnapshot,
  RoomSummary,
  SambungKataState,
  SnakesState,
  TournamentMatch,
} from '../shared/gameTypes.ts';
import { parseCookieValue } from './authRoutes.ts';
import {
  applyCangkulAction,
  applyGapleAction,
  applyQiuQiuAction,
  createInitialCangkul,
  createInitialGaple,
  createInitialQiuQiu,
  InternalCangkulState,
  InternalGapleState,
  InternalQiuQiuState,
  pickCangkulBotAction,
  pickGapleBotAction,
  pickQiuQiuBotAction,
  sanitizeCangkulState,
  sanitizeGapleState,
  sanitizeQiuQiuState,
} from './cardDominoEngine.ts';
import { addUserPlayTime, adjustUserPoints, getPublicUserById, getUserByToken, listMusicTracks, PublicUser } from './db.ts';
import {
  applySambungKataAction,
  applyTebakKataAction,
  applyTtsAction,
  createInitialSambungKata,
  createInitialTebakKata,
  createInitialTts,
  InternalTebakKataState,
  InternalTtsState,
  pickSambungKataBotAction,
  pickTebakKataBotAction,
  pickTtsBotAction,
  sanitizeTebakKataState,
  sanitizeTtsState,
} from './wordGameEngine.ts';

interface ClientConn {
  ws: WebSocket;
  clientId: string;
  user: PublicUser;
  roomId: string | null;
  playSessionStartMs?: number;
}

interface InternalRoom {
  id: string;
  name: string;
  gameType: GameType;
  poolMode: PoolMode;
  chessMode: ChessMode;
  betAmount: number;
  hostId: string;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
  chatMessages: ChatMessage[];
  poolState?: PoolState;
  chess?: Chess;
  chessState?: ChessState;
  ludoState?: LudoState;
  monopolyState?: MonopolyState;
  snakesState?: SnakesState;
  gapleState?: InternalGapleState;
  qiuqiuState?: InternalQiuQiuState;
  cangkulState?: InternalCangkulState;
  sambungkataState?: SambungKataState;
  tebakkataState?: InternalTebakKataState;
  ttsState?: InternalTtsState;
  botTimer?: NodeJS.Timeout;
  tournamentTimer?: NodeJS.Timeout;
}

const LUDO_SAFE_TILES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const LUDO_START_OFFSETS = [0, 13, 26, 39];

// ============================================================================
// POOL PHYSICS CONSTANTS (Standard 2:1 Tournament Table)
// ============================================================================
const POOL_HALF_W = 1.12;
const POOL_HALF_H = 0.56;
const BALL_RADIUS = 0.0285;
const POCKET_RADIUS = 0.056;
const POCKETS: Array<[number, number]> = [
  [-POOL_HALF_W + 0.015, -POOL_HALF_H + 0.015],
  [0, -POOL_HALF_H - 0.005],
  [POOL_HALF_W - 0.015, -POOL_HALF_H + 0.015],
  [-POOL_HALF_W + 0.015, POOL_HALF_H - 0.015],
  [0, POOL_HALF_H + 0.005],
  [POOL_HALF_W - 0.015, POOL_HALF_H - 0.015],
];

function createRackBalls(variant: '8ball' | '9ball'): PoolBallState[] {
  const balls: PoolBallState[] = [{ id: 0, x: -0.56, z: 0, pocketed: false }];
  const apexX = 0.52;
  const dx = BALL_RADIUS * 1.74;
  const dz = BALL_RADIUS * 2.02;

  if (variant === '9ball') {
    // 9-ball diamond rack: 1 at apex, 9 in center
    const slots: Array<[number, number, number]> = [
      [1, 0, 0],
      [2, 1, -0.5],
      [3, 1, 0.5],
      [4, 2, -1],
      [9, 2, 0],
      [5, 2, 1],
      [6, 3, -0.5],
      [7, 3, 0.5],
      [8, 4, 0],
    ];
    for (const [id, row, colOffset] of slots) {
      balls.push({
        id,
        x: apexX + row * dx,
        z: colOffset * dz,
        pocketed: false,
      });
    }
    return balls;
  }

  const rackOrder = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = rackOrder[idx++];
      const x = apexX + row * dx;
      const z = (col - row / 2) * dz;
      balls.push({ id, x, z, pocketed: false });
    }
  }
  return balls;
}

function getTournamentRoundName(activeCount: number): string {
  if (activeCount <= 2) return 'Final';
  if (activeCount <= 4) return 'Semifinal';
  if (activeCount <= 8) return 'Perempat Final';
  return `Babak ${activeCount} Besar`;
}

function buildRoundMatches(seats: number[]): TournamentMatch[] {
  const matches: TournamentMatch[] = [];
  let matchIndex = 0;
  for (let i = 0; i < seats.length; i += 2) {
    const seatA = seats[i];
    const seatB = i + 1 < seats.length ? seats[i + 1] : null;
    if (seatB === null) {
      matches.push({
        matchIndex,
        seatA,
        seatB: null,
        winnerSeat: seatA,
        status: 'finished',
      });
    } else {
      matches.push({
        matchIndex,
        seatA,
        seatB,
        winnerSeat: null,
        status: 'pending',
      });
    }
    matchIndex++;
  }
  const firstPlayable = matches.find((m) => m.status === 'pending');
  if (firstPlayable) firstPlayable.status = 'playing';
  return matches;
}

function createTournamentBracket(seats: number[]): PoolTournamentBracket {
  const sorted = [...seats].sort((a, b) => a - b);
  const matches = buildRoundMatches(sorted);
  const currentMatchIndex = Math.max(
    0,
    matches.findIndex((m) => m.status === 'playing')
  );
  return {
    roundIndex: 1,
    roundName: getTournamentRoundName(sorted.length),
    totalPlayers: sorted.length,
    matches,
    currentMatchIndex,
    eliminatedSeats: [],
    championSeat: null,
  };
}

function advanceTournamentBracket(
  bracket: PoolTournamentBracket,
  matchWinnerSeat: number
): {
  finished: boolean;
  nextPair: [number, number] | null;
  roundChanged: boolean;
} {
  const curMatch = bracket.matches[bracket.currentMatchIndex];
  if (curMatch) {
    curMatch.winnerSeat = matchWinnerSeat;
    curMatch.status = 'finished';
    if (curMatch.seatB !== null) {
      const loser = curMatch.seatA === matchWinnerSeat ? curMatch.seatB : curMatch.seatA;
      if (!bracket.eliminatedSeats.includes(loser)) {
        bracket.eliminatedSeats.push(loser);
      }
    }
  }

  const nextInRound = bracket.matches.find((m) => m.status === 'pending');
  if (nextInRound && nextInRound.seatB !== null) {
    nextInRound.status = 'playing';
    bracket.currentMatchIndex = nextInRound.matchIndex;
    return {
      finished: false,
      nextPair: [nextInRound.seatA, nextInRound.seatB],
      roundChanged: false,
    };
  }

  const survivors = bracket.matches
    .map((m) => m.winnerSeat)
    .filter((s): s is number => s !== null);

  if (survivors.length <= 1) {
    bracket.championSeat = survivors[0] ?? matchWinnerSeat;
    bracket.roundName = 'Selesai';
    return {
      finished: true,
      nextPair: null,
      roundChanged: true,
    };
  }

  bracket.roundIndex += 1;
  bracket.roundName = getTournamentRoundName(survivors.length);
  bracket.matches = buildRoundMatches(survivors);
  const firstIdx = bracket.matches.findIndex((m) => m.status === 'playing');
  bracket.currentMatchIndex = Math.max(0, firstIdx);
  const firstMatch = bracket.matches[bracket.currentMatchIndex];
  if (!firstMatch || firstMatch.seatB === null) {
    bracket.championSeat = firstMatch?.seatA ?? survivors[0];
    bracket.roundName = 'Selesai';
    return { finished: true, nextPair: null, roundChanged: true };
  }
  return {
    finished: false,
    nextPair: [firstMatch.seatA, firstMatch.seatB],
    roundChanged: true,
  };
}

function createInitialPoolState(
  players: RoomPlayer[],
  mode: PoolMode,
  betAmount: number,
  potAmount: number,
  tournament?: PoolTournamentBracket,
  matchSeats?: [number, number]
): PoolState {
  const allSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const activeSeats = matchSeats ? [...matchSeats] : allSeats.slice(0, 2);
  const variant = mode === '9ball' ? '9ball' : '8ball';
  const balls = createRackBalls(variant);
  const seatScores: Record<number, number> = {};
  for (const s of activeSeats) seatScores[s] = 0;

  const firstSeat = activeSeats[0] ?? 0;
  const roundLabel =
    mode === 'tournament' && tournament
      ? `${tournament.roundName} (${tournament.currentMatchIndex + 1}/${tournament.matches.filter((m) => m.seatB !== null).length || 1})`
      : mode === '9ball'
        ? '9 Ball'
        : '8 Ball';

  return {
    mode,
    betAmount,
    potAmount,
    tournament,
    balls,
    activeSeats,
    currentSeat: firstSeat,
    seatGroups: [],
    seatScores,
    ballInHand: false,
    shotCount: 0,
    lastShotAngle: 0,
    lastShotPower: 0,
    lastAnimationFrames: [],
    winnerSeat: null,
    statusMessage: `${roundLabel}: Giliran Pemain ${firstSeat + 1} Break!`,
  };
}

function findClearCueBallSpot(balls: PoolBallState[]): { x: number; z: number } {
  const candidates: Array<[number, number]> = [
    [-0.56, 0],
    [-0.56, -0.2],
    [-0.56, 0.2],
    [-0.75, 0],
    [-0.35, 0],
    [-0.56, -0.36],
    [-0.56, 0.36],
    [0, 0],
    [0.25, -0.25],
    [0.25, 0.25],
  ];
  for (const [cx, cz] of candidates) {
    const blocked = balls.some(
      (b) => b.id !== 0 && !b.pocketed && Math.hypot(b.x - cx, b.z - cz) < BALL_RADIUS * 2.25
    );
    if (!blocked) return { x: cx, z: cz };
  }
  return { x: -0.82, z: 0 };
}

function simulatePoolShot(
  pool: PoolState,
  seatIndex: number,
  angle: number,
  power: number,
  cuePos?: { x: number; z: number }
): PoolState {
  const clampedPower = Math.max(0.15, Math.min(1.0, power));
  const sim = pool.balls.map((b) => ({
    ...b,
    vx: 0,
    vz: 0,
  }));

  const cue = sim.find((b) => b.id === 0)!;
  if (pool.ballInHand && cuePos) {
    const cx = Math.max(-POOL_HALF_W + BALL_RADIUS * 1.2, Math.min(POOL_HALF_W - BALL_RADIUS * 1.2, cuePos.x));
    const cz = Math.max(-POOL_HALF_H + BALL_RADIUS * 1.2, Math.min(POOL_HALF_H - BALL_RADIUS * 1.2, cuePos.z));
    const blocked = sim.some((b) => b.id !== 0 && !b.pocketed && Math.hypot(b.x - cx, b.z - cz) < BALL_RADIUS * 2.05);
    if (blocked) {
      const clear = findClearCueBallSpot(sim);
      cue.x = clear.x;
      cue.z = clear.z;
    } else {
      cue.x = cx;
      cue.z = cz;
    }
    cue.pocketed = false;
  } else if (cue.pocketed) {
    const clear = findClearCueBallSpot(sim);
    cue.x = clear.x;
    cue.z = clear.z;
    cue.pocketed = false;
  }

  const speed = clampedPower * 4.25;
  cue.vx = Math.cos(angle) * speed;
  cue.vz = Math.sin(angle) * speed;

  const minRemainingBeforeShot =
    pool.mode === '9ball'
      ? Math.min(...pool.balls.filter((b) => b.id > 0 && !b.pocketed).map((b) => b.id))
      : 0;

  const pocketedThisTurn: number[] = [];
  let firstHitBallId: number | null = null;
  const frames: Array<Array<{ id: number; x: number; z: number; pocketed: boolean }>> = [];

  const dt = 1 / 120;
  const maxSteps = 1200;

  for (let step = 0; step < maxSteps; step++) {
    let anyMoving = false;

    for (const b of sim) {
      if (b.pocketed) continue;
      b.x += b.vx * dt;
      b.z += b.vz * dt;

      const spd = Math.hypot(b.vx, b.vz);
      if (spd > 0.003) {
        anyMoving = true;
        // Perlambatan kain wol beludru 2-fase agar bola menggelinding halus panjang tanpa jeda/tersentak
        const viscous = Math.exp(-0.28 * dt);
        const rollingDecel = (0.26 + 0.34 * Math.min(1, spd / 1.45)) * dt;
        const nextSpd = Math.max(0, spd * viscous - rollingDecel);
        if (nextSpd <= 0.003) {
          b.vx = 0;
          b.vz = 0;
        } else {
          const factor = nextSpd / spd;
          b.vx *= factor;
          b.vz *= factor;
        }
      } else {
        b.vx = 0;
        b.vz = 0;
      }

      let fell = false;
      for (const [px, pz] of POCKETS) {
        if (Math.hypot(b.x - px, b.z - pz) < POCKET_RADIUS) {
          b.pocketed = true;
          b.vx = 0;
          b.vz = 0;
          pocketedThisTurn.push(b.id);
          fell = true;
          break;
        }
      }
      if (fell) continue;

      const minX = -POOL_HALF_W + BALL_RADIUS;
      const maxX = POOL_HALF_W - BALL_RADIUS;
      const minZ = -POOL_HALF_H + BALL_RADIUS;
      const maxZ = POOL_HALF_H - BALL_RADIUS;

      if (b.x < minX) {
        b.x = minX;
        b.vx = Math.abs(b.vx) * 0.87;
      } else if (b.x > maxX) {
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * 0.87;
      }
      if (b.z < minZ) {
        b.z = minZ;
        b.vz = Math.abs(b.vz) * 0.87;
      } else if (b.z > maxZ) {
        b.z = maxZ;
        b.vz = -Math.abs(b.vz) * 0.87;
      }
    }

    const minDist = BALL_RADIUS * 2;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < sim.length; i++) {
        const a = sim[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < sim.length; j++) {
          const b = sim[j];
          if (b.pocketed) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const rawDist = Math.hypot(dx, dz);
          if (rawDist < minDist) {
            if (firstHitBallId === null && (a.id === 0 || b.id === 0)) {
              firstHitBallId = a.id === 0 ? b.id : a.id;
            }
            const nx = rawDist > 0.0001 ? dx / rawDist : 1;
            const nz = rawDist > 0.0001 ? dz / rawDist : 0;
            const overlap = (minDist - rawDist) * 0.5;
            a.x -= nx * overlap;
            a.z -= nz * overlap;
            b.x += nx * overlap;
            b.z += nz * overlap;

            const rvx = a.vx - b.vx;
            const rvz = a.vz - b.vz;
            const velAlongNormal = rvx * nx + rvz * nz;
            if (velAlongNormal > 0) {
              const restitution = 0.95;
              const impulse = velAlongNormal * restitution;
              a.vx -= impulse * nx;
              a.vz -= impulse * nz;
              b.vx += impulse * nx;
              b.vz += impulse * nz;
            }
          }
        }
      }
    }

    if (step % 2 === 0) {
      frames.push(sim.map((b) => ({ id: b.id, x: b.x, z: b.z, pocketed: b.pocketed })));
    }
    if (!anyMoving && step > 10) break;
  }

  const finalBalls: PoolBallState[] = sim.map((b) => ({
    id: b.id,
    x: b.x,
    z: b.z,
    pocketed: b.pocketed,
  }));
  frames.push(finalBalls.map((b) => ({ ...b })));

  const activeSeats = pool.activeSeats?.length >= 2 ? pool.activeSeats : [0, 1];
  const otherSeat = activeSeats.find((s) => s !== seatIndex) ?? activeSeats[0];
  const cueScratched = pocketedThisTurn.includes(0);
  const nextSeatGroups: Array<null | 'solids' | 'stripes'> = [...(pool.seatGroups || [])];
  while (nextSeatGroups.length <= Math.max(seatIndex, otherSeat, 3)) {
    nextSeatGroups.push(null);
  }
  const nextScores: Record<number, number> = { ...(pool.seatScores || {}) };
  let nextSeat = seatIndex;
  let ballInHand = false;
  let winnerSeat: number | null = null;
  let statusMessage = '';

  const objectPocketed = pocketedThisTurn.filter((id) => id !== 0);
  if (objectPocketed.length > 0 && !cueScratched) {
    nextScores[seatIndex] = (nextScores[seatIndex] || 0) + objectPocketed.length * 10;
  }

  if (pool.mode === '9ball') {
    const ninePocketed = pocketedThisTurn.includes(9);
    const foulHit = firstHitBallId === null || firstHitBallId !== minRemainingBeforeShot;
    const isFoul = cueScratched || foulHit;

    if (cueScratched) {
      const cueOut = finalBalls.find((b) => b.id === 0)!;
      cueOut.pocketed = false;
      const clear = findClearCueBallSpot(finalBalls);
      cueOut.x = clear.x;
      cueOut.z = clear.z;
    }

    if (ninePocketed && !isFoul) {
      winnerSeat = seatIndex;
      statusMessage = `Bola 9 masuk sah! Pemain ${seatIndex + 1} menang!`;
    } else if (isFoul) {
      if (ninePocketed) {
        const nineBall = finalBalls.find((b) => b.id === 9)!;
        nineBall.pocketed = false;
        nineBall.x = 0.62;
        nineBall.z = 0;
      }
      nextSeat = otherSeat;
      ballInHand = true;
      statusMessage = cueScratched
        ? `Scratch! Bola putih di tangan Pemain ${nextSeat + 1}.`
        : `Foul (harus sentuh Bola #${minRemainingBeforeShot} dulu)! Bola di tangan Pemain ${nextSeat + 1}.`;
    } else if (objectPocketed.length > 0) {
      nextSeat = seatIndex;
      statusMessage = `Bola masuk! Pemain ${seatIndex + 1} lanjut menembak.`;
    } else {
      nextSeat = otherSeat;
      statusMessage = `Giliran Pemain ${nextSeat + 1}.`;
    }
  } else {
    // 8-Ball / Tournament 1v1 rules
    const eightPocketed = pocketedThisTurn.includes(8);
    const myGroup = nextSeatGroups[seatIndex];
    const solidsRemaining = finalBalls.some((b) => b.id >= 1 && b.id <= 7 && !b.pocketed);
    const stripesRemaining = finalBalls.some((b) => b.id >= 9 && b.id <= 15 && !b.pocketed);
    const nonEightPocketed = pocketedThisTurn.filter((id) => id !== 0 && id !== 8);

    if (eightPocketed) {
      const clearedGroup =
        myGroup === 'solids' ? !solidsRemaining : myGroup === 'stripes' ? !stripesRemaining : false;
      if (cueScratched || !clearedGroup) {
        winnerSeat = otherSeat;
        statusMessage = `Bola 8 masuk lebih awal / scratch! Pemain ${winnerSeat + 1} menang!`;
      } else {
        winnerSeat = seatIndex;
        statusMessage = `Bola 8 masuk sempurna! Pemain ${seatIndex + 1} menang!`;
      }
    } else {
      if (!myGroup && nonEightPocketed.length > 0 && pool.shotCount > 0 && !cueScratched) {
        const firstObj = nonEightPocketed[0];
        const assigned = firstObj <= 7 ? 'solids' : 'stripes';
        nextSeatGroups[seatIndex] = assigned;
        nextSeatGroups[otherSeat] = assigned === 'solids' ? 'stripes' : 'solids';
      }

      const activeGroup = nextSeatGroups[seatIndex];
      const foulNoHit = firstHitBallId === null;
      const hitOwnGroup =
        !activeGroup ||
        (activeGroup === 'solids' && firstHitBallId !== null && firstHitBallId >= 1 && firstHitBallId <= 7) ||
        (activeGroup === 'stripes' && firstHitBallId !== null && firstHitBallId >= 9 && firstHitBallId <= 15) ||
        (firstHitBallId === 8 &&
          ((activeGroup === 'solids' && !solidsRemaining) ||
            (activeGroup === 'stripes' && !stripesRemaining)));

      if (cueScratched || foulNoHit || !hitOwnGroup) {
        nextSeat = otherSeat;
        ballInHand = true;
        if (cueScratched) {
          const cueOut = finalBalls.find((b) => b.id === 0)!;
          cueOut.pocketed = false;
          const clear = findClearCueBallSpot(finalBalls);
          cueOut.x = clear.x;
          cueOut.z = clear.z;
          statusMessage = `Scratch! Bola putih di tangan Pemain ${nextSeat + 1}.`;
        } else {
          statusMessage = `Pelanggaran! Giliran & bola di tangan Pemain ${nextSeat + 1}.`;
        }
      } else {
        const pocketedOwn = nonEightPocketed.some((id) =>
          !activeGroup ? true : activeGroup === 'solids' ? id <= 7 : id >= 9
        );
        if (pocketedOwn) {
          nextSeat = seatIndex;
          statusMessage = `Masuk! Pemain ${seatIndex + 1} lanjut menembak.`;
        } else {
          nextSeat = otherSeat;
          statusMessage = `Giliran Pemain ${nextSeat + 1}.`;
        }
      }
    }
  }

  return {
    mode: pool.mode,
    betAmount: pool.betAmount,
    potAmount: pool.potAmount,
    tournament: pool.tournament,
    balls: finalBalls,
    activeSeats,
    currentSeat: nextSeat,
    seatGroups: nextSeatGroups,
    seatScores: nextScores,
    ballInHand,
    shotCount: pool.shotCount + 1,
    lastShotAngle: angle,
    lastShotPower: clampedPower,
    lastAnimationFrames: frames,
    winnerSeat,
    statusMessage,
  };
}

// ============================================================================
// CHESS HELPERS (1v1 or Custom Multi-Player Tournament)
// ============================================================================
function createInitialChess(
  chess: Chess,
  players: RoomPlayer[],
  mode: ChessMode = '1v1',
  tournament?: PoolTournamentBracket,
  matchSeats?: [number, number]
): ChessState {
  const sorted = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const activeSeats = matchSeats ? [...matchSeats] : sorted.slice(0, 2);
  const whiteSeat = activeSeats[0] ?? 0;
  const roundPrefix =
    mode === 'tournament' && tournament
      ? `${tournament.roundName} (${tournament.currentMatchIndex + 1}/${tournament.matches.filter((m) => m.seatB !== null).length || 1}): `
      : '';
  return {
    mode,
    tournament,
    fen: chess.fen(),
    turn: chess.turn(),
    activeSeats,
    activeSeat: whiteSeat,
    lastMove: null,
    inCheck: chess.inCheck(),
    isCheckmate: chess.isCheckmate(),
    isDraw: chess.isDraw(),
    winnerSeat: null,
    moveHistory: [],
    statusMessage: `${roundPrefix}Giliran Tim Putih (Pemain ${whiteSeat + 1}) memulai langkah.`,
  };
}

function buildChessState(
  chess: Chess,
  activeSeats: number[],
  lastMove: { from: string; to: string } | null,
  mode: ChessMode = '1v1',
  tournament?: PoolTournamentBracket
): ChessState {
  const whiteSeat = activeSeats[0] ?? 0;
  const blackSeat = activeSeats[1] ?? 1;
  const nextTurn = chess.turn();
  const nextActiveSeat = nextTurn === 'w' ? whiteSeat : blackSeat;
  let winnerSeat: number | null = null;
  let statusMessage = `${nextTurn === 'w' ? `Putih (P${whiteSeat + 1})` : `Hitam (P${blackSeat + 1})`} melangkah.`;

  if (chess.isCheckmate()) {
    winnerSeat = nextTurn === 'w' ? blackSeat : whiteSeat;
    statusMessage = `Skakmat! Pemain ${winnerSeat + 1} menang!`;
  } else if (chess.isDraw()) {
    statusMessage = 'Permainan berakhir Seri (Remis).';
  } else if (chess.inCheck()) {
    statusMessage = `Skak! Giliran ${nextTurn === 'w' ? `Putih (P${whiteSeat + 1})` : `Hitam (P${blackSeat + 1})`}.`;
  }

  return {
    mode,
    tournament,
    fen: chess.fen(),
    turn: nextTurn,
    activeSeats,
    activeSeat: nextActiveSeat,
    lastMove,
    inCheck: chess.inCheck(),
    isCheckmate: chess.isCheckmate(),
    isDraw: chess.isDraw(),
    winnerSeat,
    moveHistory: chess.history(),
    statusMessage,
  };
}

function pickChessBotMove(chess: Chess) {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  const pieceValue: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  let best = moves[0];
  let bestScore = -999;
  for (const m of moves) {
    let score = Math.random() * 0.4;
    if (m.captured) score += (pieceValue[m.captured] || 1) * 10;
    if (m.san.includes('+')) score += 4;
    if (m.san.includes('#')) score += 1000;
    if (['d4', 'd5', 'e4', 'e5'].includes(m.to)) score += 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// ============================================================================
// LUDO HELPERS
// ============================================================================
function createInitialLudo(players: RoomPlayer[]): LudoState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const tokens: Record<number, Array<{ id: number; step: number }>> = {};
  for (const s of activeSeats) {
    tokens[s] = [0, 1, 2, 3].map((id) => ({ id, step: -1 }));
  }
  return {
    activeSeats,
    tokens,
    currentSeat: activeSeats[0] ?? 0,
    diceValue: null,
    hasRolled: false,
    validTokenIds: [],
    consecutiveSixes: 0,
    winnerSeat: null,
    statusMessage: `Giliran Pemain ${(activeSeats[0] ?? 0) + 1} melempar dadu!`,
  };
}

function getValidLudoTokens(ludo: LudoState, seat: number, roll: number): number[] {
  const list = ludo.tokens[seat] || [];
  const valid: number[] = [];
  for (const t of list) {
    if (t.step === -1 && roll === 6) {
      valid.push(t.id);
    } else if (t.step >= 0 && t.step + roll <= 56) {
      valid.push(t.id);
    }
  }
  return valid;
}

function nextActiveSeat(seats: number[], current: number): number {
  const idx = seats.indexOf(current);
  return seats[(idx + 1) % seats.length];
}

// ============================================================================
// MONOPOLY HELPERS (Strictly 2 Players)
// ============================================================================
function createInitialMonopoly(players: RoomPlayer[]): MonopolyState {
  const seats = players.map((p) => p.seatIndex).sort((a, b) => a - b).slice(0, 2);
  return {
    players: seats.map((seat) => ({
      seat,
      cash: 1500,
      position: 0,
      inJail: false,
      jailTurns: 0,
      bankrupt: false,
    })),
    owners: {},
    houses: {},
    currentSeat: seats[0] ?? 0,
    dice: null,
    hasRolled: false,
    awaitingBuyTile: null,
    winnerSeat: null,
    statusMessage: `Giliran Pemain ${(seats[0] ?? 0) + 1} melempar dadu!`,
  };
}

function nextMonopolySeat(state: MonopolyState): number {
  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length <= 1) return alive[0]?.seat ?? state.currentSeat;
  const idx = alive.findIndex((p) => p.seat === state.currentSeat);
  return alive[(idx + 1) % alive.length].seat;
}

// ============================================================================
// SNAKES & LADDERS HELPERS
// ============================================================================
const SNAKES_DEFAULT = [
  { from: 17, to: 7 },
  { from: 47, to: 26 },
  { from: 62, to: 19 },
  { from: 64, to: 44 },
  { from: 87, to: 24 },
  { from: 93, to: 73 },
  { from: 95, to: 75 },
  { from: 98, to: 79 },
];

const LADDERS_DEFAULT = [
  { from: 4, to: 14 },
  { from: 9, to: 31 },
  { from: 21, to: 42 },
  { from: 28, to: 76 },
  { from: 51, to: 67 },
  { from: 71, to: 91 },
  { from: 80, to: 99 },
];

function createInitialSnakes(players: RoomPlayer[]): SnakesState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const positions: Record<number, number> = {};
  for (const s of activeSeats) positions[s] = 1;
  return {
    activeSeats,
    positions,
    currentSeat: activeSeats[0] ?? 0,
    diceValue: null,
    consecutiveSixes: 0,
    snakes: SNAKES_DEFAULT,
    ladders: LADDERS_DEFAULT,
    lastEvent: null,
    winnerSeat: null,
    statusMessage: `Giliran Pemain ${(activeSeats[0] ?? 0) + 1} melempar dadu!`,
  };
}

// ============================================================================
// MULTIPLAYER WEBSOCKET SERVER
// ============================================================================
export function setupMultiplayerServer(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Map<string, ClientConn>();
  const rooms = new Map<string, InternalRoom>();
  const lobbyChatMessages: ChatMessage[] = [];

  // Shared server-synced uploaded music DJ & vote-skip state (auto-shuffle + request queue)
  let musicTracks: MusicTrackItem[] = listMusicTracks();
  const recentShuffleIds: string[] = [];

  function pickRandomTrackId(tracks: MusicTrackItem[], excludeId: string | null): string | null {
    if (tracks.length === 0) return null;
    if (tracks.length === 1) return tracks[0].id;
    const recentLimit = Math.max(1, Math.min(tracks.length - 1, Math.floor(tracks.length / 2)));
    const recentSet = new Set(recentShuffleIds.slice(-recentLimit));
    if (excludeId) recentSet.add(excludeId);
    let pool = tracks.filter((t) => !recentSet.has(t.id));
    if (pool.length === 0) {
      pool = tracks.filter((t) => t.id !== excludeId);
    }
    if (pool.length === 0) pool = tracks;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    recentShuffleIds.push(chosen.id);
    if (recentShuffleIds.length > 30) recentShuffleIds.splice(0, recentShuffleIds.length - 30);
    return chosen.id;
  }

  let currentTrackId: string | null = pickRandomTrackId(musicTracks, null);
  let musicStartedAtMs = Date.now();
  const musicRequestQueue: MusicRequestItem[] = [];
  const musicSkipVotes = new Set<string>();

  function getSkipThreshold(onlineCount: number): number {
    return Math.min(20, Math.max(2, Math.ceil(Math.max(1, onlineCount) * 0.5)));
  }

  function getMusicSyncState(): MusicSyncState {
    if (musicTracks.length === 0) {
      currentTrackId = null;
    } else if (!currentTrackId || !musicTracks.some((t) => t.id === currentTrackId)) {
      currentTrackId = pickRandomTrackId(musicTracks, null);
    }
    for (const voterId of Array.from(musicSkipVotes)) {
      if (!clients.has(voterId)) {
        musicSkipVotes.delete(voterId);
      }
    }
    const idx = currentTrackId ? musicTracks.findIndex((t) => t.id === currentTrackId) : 0;
    const onlineCount = clients.size;
    return {
      tracks: musicTracks,
      currentTrackId,
      currentTrackIndex: Math.max(0, idx),
      startedAtMs: musicStartedAtMs,
      requestQueue: [...musicRequestQueue],
      skipVotes: Array.from(musicSkipVotes),
      skipThreshold: getSkipThreshold(onlineCount),
      onlineCount,
    };
  }

  function broadcastMusicState() {
    broadcastAll({ type: 'music:state', musicState: getMusicSyncState() });
  }

  function advanceMusicTrack(preferredTrackId?: string) {
    musicSkipVotes.clear();
    if (musicTracks.length === 0) {
      currentTrackId = null;
      musicStartedAtMs = Date.now();
      broadcastMusicState();
      return;
    }
    if (preferredTrackId && musicTracks.some((t) => t.id === preferredTrackId)) {
      currentTrackId = preferredTrackId;
      recentShuffleIds.push(preferredTrackId);
      musicStartedAtMs = Date.now();
      broadcastMusicState();
      return;
    }
    while (musicRequestQueue.length > 0) {
      const nextReq = musicRequestQueue.shift()!;
      if (musicTracks.some((t) => t.id === nextReq.trackId)) {
        currentTrackId = nextReq.trackId;
        recentShuffleIds.push(nextReq.trackId);
        musicStartedAtMs = Date.now();
        broadcastMusicState();
        return;
      }
    }
    currentTrackId = pickRandomTrackId(musicTracks, currentTrackId);
    musicStartedAtMs = Date.now();
    broadcastMusicState();
  }

  function send(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastAll(payload: unknown) {
    const str = JSON.stringify(payload);
    for (const c of clients.values()) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(str);
      }
    }
  }

  function syncPointsForRoom(room: InternalRoom) {
    for (const c of clients.values()) {
      if (c.roomId === room.id) {
        const fresh = getPublicUserById(c.user.id);
        if (fresh) c.user = fresh;
        send(c.ws, { type: 'points:sync', user: fresh });
      }
    }
  }

  function flushClientPlayTime(conn: ClientConn, broadcastLeaderboard = false): boolean {
    if (!conn.playSessionStartMs) return false;
    const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
    const now = Date.now();
    if (!room || room.status !== 'playing') {
      conn.playSessionStartMs = undefined;
      return false;
    }
    const elapsedSec = Math.floor((now - conn.playSessionStartMs) / 1000);
    if (elapsedSec <= 0) return false;
    addUserPlayTime(conn.user.id, elapsedSec);
    conn.playSessionStartMs = now;
    if (broadcastLeaderboard) {
      broadcastAll({ type: 'leaderboard:updated' });
    }
    return true;
  }

  function startRoomPlayTimers(room: InternalRoom) {
    const now = Date.now();
    for (const c of clients.values()) {
      if (c.roomId === room.id) {
        c.playSessionStartMs = now;
      }
    }
  }

  function flushRoomPlayTime(room: InternalRoom, broadcastLeaderboard = true) {
    let updated = false;
    for (const c of clients.values()) {
      if (c.roomId === room.id && c.playSessionStartMs) {
        const elapsedSec = Math.floor((Date.now() - c.playSessionStartMs) / 1000);
        if (elapsedSec > 0) {
          addUserPlayTime(c.user.id, elapsedSec);
          updated = true;
        }
        c.playSessionStartMs = undefined;
      }
    }
    if (updated && broadcastLeaderboard) {
      broadcastAll({ type: 'leaderboard:updated' });
    }
  }

  const playTimeFlushTimer = setInterval(() => {
    let anyUpdated = false;
    for (const c of clients.values()) {
      if (c.roomId && c.playSessionStartMs) {
        const r = rooms.get(c.roomId);
        if (r && r.status === 'playing') {
          if (flushClientPlayTime(c, false)) {
            anyUpdated = true;
          }
        } else {
          c.playSessionStartMs = undefined;
        }
      }
    }
    if (anyUpdated) {
      broadcastAll({ type: 'leaderboard:updated' });
    }
  }, 15000);

  wss.on('close', () => {
    clearInterval(playTimeFlushTimer);
  });

  function getRoomSummaries(): RoomSummary[] {
    return Array.from(rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      gameType: r.gameType,
      poolMode: r.gameType === 'pool' ? r.poolMode : undefined,
      chessMode: r.gameType === 'chess' ? r.chessMode : undefined,
      betAmount:
        r.gameType === 'pool' || r.gameType === 'gaple' || r.gameType === 'qiuqiu' || r.gameType === 'cangkul'
          ? r.betAmount
          : undefined,
      status: r.status,
      playerCount: r.players.length,
      maxPlayers: r.maxPlayers,
      hostName: r.players.find((p) => p.id === r.hostId)?.displayName || 'Host',
    }));
  }

  function broadcastLobbyList() {
    broadcastAll({ type: 'room:list', rooms: getRoomSummaries() });
  }

  function toSnapshot(room: InternalRoom, viewerUserId?: string): RoomSnapshot {
    const viewerSeat = viewerUserId
      ? (room.players.find((p) => p.id === viewerUserId)?.seatIndex ?? null)
      : null;
    return {
      id: room.id,
      name: room.name,
      gameType: room.gameType,
      poolMode: room.gameType === 'pool' ? room.poolMode : undefined,
      chessMode: room.gameType === 'chess' ? room.chessMode : undefined,
      betAmount:
        room.gameType === 'pool' ||
        room.gameType === 'gaple' ||
        room.gameType === 'qiuqiu' ||
        room.gameType === 'cangkul'
          ? room.betAmount
          : undefined,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      status: room.status,
      players: room.players,
      chatMessages: room.chatMessages.slice(-40),
      poolState: room.poolState,
      chessState: room.chessState,
      ludoState: room.ludoState,
      monopolyState: room.monopolyState,
      snakesState: room.snakesState,
      gapleState: room.gapleState ? sanitizeGapleState(room.gapleState, viewerSeat) : undefined,
      qiuqiuState: room.qiuqiuState ? sanitizeQiuQiuState(room.qiuqiuState, viewerSeat) : undefined,
      cangkulState: room.cangkulState ? sanitizeCangkulState(room.cangkulState, viewerSeat) : undefined,
      sambungkataState: room.sambungkataState,
      tebakkataState: room.tebakkataState ? sanitizeTebakKataState(room.tebakkataState) : undefined,
      ttsState: room.ttsState ? sanitizeTtsState(room.ttsState) : undefined,
    };
  }

  function broadcastRoom(room: InternalRoom) {
    for (const c of clients.values()) {
      if (c.roomId === room.id) {
        send(c.ws, { type: 'room:state', room: toSnapshot(room, c.user.id) });
      }
    }
  }

  function handlePoolMatchFinished(room: InternalRoom) {
    const pool = room.poolState;
    if (!pool || pool.winnerSeat === null) return;

    const lastShotAnimMs = Math.max(
      600,
      Math.round(((pool.lastAnimationFrames?.length || 0) / 60) * 1000)
    );

    if (pool.mode === 'tournament' && pool.tournament) {
      const t = pool.tournament;
      const winSeat = pool.winnerSeat;
      const stepRes = advanceTournamentBracket(t, winSeat);

      if (!stepRes.finished && stepRes.nextPair) {
        const nextPair = stepRes.nextPair;
        pool.statusMessage = `Pemain ${winSeat + 1} lolos! Menyiapkan ${t.roundName} berikutnya...`;
        broadcastRoom(room);

        room.tournamentTimer = setTimeout(() => {
          if (!rooms.has(room.id) || room.status !== 'playing' || !room.poolState) return;
          room.poolState = createInitialPoolState(
            room.players,
            'tournament',
            pool.betAmount,
            pool.potAmount,
            t,
            nextPair
          );
          broadcastRoom(room);
          scheduleBotTurn(room, 1100);
        }, lastShotAnimMs + 1100);
        return;
      }

      const champSeat = t.championSeat ?? winSeat;
      room.status = 'finished';
      flushRoomPlayTime(room, true);
      if (pool.potAmount > 0) {
        const champ = room.players.find((p) => p.seatIndex === champSeat);
        if (champ && !champ.isBot) {
          adjustUserPoints(champ.id, pool.potAmount);
          syncPointsForRoom(room);
        }
        pool.statusMessage = `JUARA TURNAMEN: Pemain ${champSeat + 1} memenangkan ${pool.potAmount.toLocaleString('id-ID')} Poin!`;
      } else {
        pool.statusMessage = `JUARA TURNAMEN: Pemain ${champSeat + 1} memenangi Final!`;
      }
      broadcastRoom(room);
      return;
    }

    // Standard 8-Ball or 9-Ball match end
    room.status = 'finished';
    flushRoomPlayTime(room, true);
    if (pool.potAmount > 0) {
      const winner = room.players.find((p) => p.seatIndex === pool.winnerSeat);
      if (winner && !winner.isBot) {
        adjustUserPoints(winner.id, pool.potAmount);
        syncPointsForRoom(room);
      }
      pool.statusMessage = `Pemain ${(pool.winnerSeat ?? 0) + 1} menang & meraih ${pool.potAmount.toLocaleString('id-ID')} Poin!`;
    }
    broadcastRoom(room);
  }

  function handleChessMatchFinished(room: InternalRoom) {
    const cs = room.chessState;
    if (!cs || (!cs.isCheckmate && !cs.isDraw)) return;

    if (cs.mode === 'tournament' && cs.tournament) {
      const t = cs.tournament;
      const winSeat = cs.winnerSeat ?? cs.activeSeats[0] ?? 0;
      const stepRes = advanceTournamentBracket(t, winSeat);

      if (!stepRes.finished && stepRes.nextPair) {
        const nextPair = stepRes.nextPair;
        cs.statusMessage = cs.isDraw
          ? `Seri! Pemain ${winSeat + 1} maju ke ${t.roundName} berikutnya...`
          : `Pemain ${winSeat + 1} lolos! Menyiapkan ${t.roundName} berikutnya...`;
        broadcastRoom(room);

        room.tournamentTimer = setTimeout(() => {
          if (!rooms.has(room.id) || room.status !== 'playing') return;
          room.chess = new Chess();
          room.chessState = createInitialChess(
            room.chess,
            room.players,
            'tournament',
            t,
            nextPair
          );
          broadcastRoom(room);
          scheduleBotTurn(room, 1100);
        }, 1450);
        return;
      }

      const champSeat = t.championSeat ?? winSeat;
      cs.winnerSeat = champSeat;
      cs.statusMessage = `JUARA TURNAMEN CATUR: Pemain ${champSeat + 1} memenangi Final!`;
      room.status = 'finished';
      flushRoomPlayTime(room, true);
      broadcastRoom(room);
      return;
    }

    room.status = 'finished';
    flushRoomPlayTime(room, true);
    broadcastRoom(room);
  }

  function handleTableMatchFinished(room: InternalRoom, winnerSeat: number) {
    room.status = 'finished';
    flushRoomPlayTime(room, true);
    const pot = room.betAmount * room.players.length;
    if (pot > 0) {
      const winner = room.players.find((p) => p.seatIndex === winnerSeat);
      if (winner && !winner.isBot) {
        adjustUserPoints(winner.id, pot);
        syncPointsForRoom(room);
      }
      const winMsg = ` (+${pot.toLocaleString('id-ID')} Poin Pot!)`;
      if (room.gapleState) room.gapleState.statusMessage += winMsg;
      if (room.qiuqiuState) room.qiuqiuState.statusMessage += winMsg;
      if (room.cangkulState) room.cangkulState.statusMessage += winMsg;
    }
  }

  function scheduleBotTurn(room: InternalRoom, customDelayMs?: number) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = undefined;
    }
    if (room.status !== 'playing') return;

    const currentSeat =
      room.gameType === 'pool'
        ? room.poolState?.winnerSeat !== null
          ? undefined
          : room.poolState?.currentSeat
        : room.gameType === 'chess'
          ? room.chessState?.activeSeat
          : room.gameType === 'ludo'
            ? room.ludoState?.currentSeat
            : room.gameType === 'monopoly'
              ? room.monopolyState?.currentSeat
              : room.gameType === 'snakes'
                ? room.snakesState?.currentSeat
                : room.gameType === 'gaple'
                  ? room.gapleState?.winnerSeat !== null
                    ? undefined
                    : room.gapleState?.currentSeat
                  : room.gameType === 'qiuqiu'
                    ? room.qiuqiuState?.phase === 'bet_3' || room.qiuqiuState?.phase === 'bet_4'
                      ? room.qiuqiuState?.currentSeat
                      : undefined
                    : room.gameType === 'cangkul'
                      ? room.cangkulState?.winnerSeat !== null
                        ? undefined
                        : room.cangkulState?.currentSeat
                      : room.gameType === 'sambungkata'
                        ? room.sambungkataState?.winnerSeat !== null
                          ? undefined
                          : room.sambungkataState?.currentSeat
                        : room.gameType === 'tebakkata'
                          ? room.tebakkataState?.winnerSeat !== null
                            ? undefined
                            : room.tebakkataState?.currentSeat
                          : room.gameType === 'tts'
                            ? room.ttsState?.winnerSeat !== null
                              ? undefined
                              : room.ttsState?.currentSeat
                            : undefined;

    if (currentSeat === undefined) return;
    const activePlayer = room.players.find((p) => p.seatIndex === currentSeat);
    if (!activePlayer || !activePlayer.isBot) return;

    let delayMs = customDelayMs;
    if (delayMs === undefined) {
      if (room.gameType === 'pool' && room.poolState) {
        const animFrames = room.poolState.lastAnimationFrames?.length || 0;
        const animMs = animFrames > 0 ? Math.max(500, Math.round((animFrames / 60) * 1000)) : 0;
        delayMs = animMs > 0 ? animMs + 1350 : 1050;
      } else if (room.gameType === 'chess') {
        delayMs = 1250;
      } else if (room.gameType === 'ludo') {
        delayMs = room.ludoState?.hasRolled ? 1050 : 1250;
      } else if (room.gameType === 'monopoly') {
        delayMs = room.monopolyState?.awaitingBuyTile !== null
          ? 1350
          : room.monopolyState?.hasRolled
            ? 1150
            : 1250;
      } else if (room.gameType === 'gaple') {
        delayMs = 1150;
      } else if (room.gameType === 'qiuqiu') {
        delayMs = 1250;
      } else if (room.gameType === 'cangkul') {
        delayMs = 1100;
      } else if (room.gameType === 'sambungkata' || room.gameType === 'tebakkata' || room.gameType === 'tts') {
        delayMs = 1150;
      } else {
        delayMs = 1250;
      }
    }

    room.botTimer = setTimeout(() => {
      if (room.status !== 'playing') return;
      if (room.gameType === 'chess' && room.chess && room.chessState) {
        const move = pickChessBotMove(room.chess);
        if (move) {
          room.chess.move(move);
          room.chessState = buildChessState(
            room.chess,
            room.chessState.activeSeats,
            { from: move.from, to: move.to },
            room.chessState.mode || '1v1',
            room.chessState.tournament
          );
          if (room.chessState.isCheckmate || room.chessState.isDraw) {
            handleChessMatchFinished(room);
          } else {
            broadcastRoom(room);
            scheduleBotTurn(room);
          }
        }
      } else if (room.gameType === 'pool' && room.poolState && room.poolState.winnerSeat === null) {
        const cueSpot = room.poolState.ballInHand
          ? findClearCueBallSpot(room.poolState.balls)
          : undefined;
        const cue = cueSpot || room.poolState.balls.find((b) => b.id === 0)!;
        let target: PoolBallState | undefined;
        if (room.poolState.mode === '9ball') {
          const remaining = room.poolState.balls.filter((b) => !b.pocketed && b.id > 0).sort((a, b) => a.id - b.id);
          target = remaining[0];
        } else {
          const grp = room.poolState.seatGroups[activePlayer.seatIndex];
          const legalTargets = room.poolState.balls.filter(
            (b) =>
              !b.pocketed &&
              b.id !== 0 &&
              b.id !== 8 &&
              (grp === null || (grp === 'solids' ? b.id <= 7 : b.id >= 9))
          );
          if (legalTargets.length > 0) {
            // Pilih bola paling dekat ke salah satu lubang untuk bidikan realistis
            let bestScore = Infinity;
            for (const cand of legalTargets) {
              for (const [px, pz] of POCKETS) {
                const distPocket = Math.hypot(px - cand.x, pz - cand.z);
                const distCue = Math.hypot(cand.x - cue.x, cand.z - cue.z);
                const score = distPocket + distCue * 0.45;
                if (score < bestScore) {
                  bestScore = score;
                  target = cand;
                }
              }
            }
          } else {
            target = room.poolState.balls.find((b) => !b.pocketed && b.id === 8);
          }
        }
        const angle = target
          ? Math.atan2(target.z - cue.z, target.x - cue.x) + (Math.random() - 0.5) * 0.055
          : Math.random() * Math.PI * 2;
        room.poolState = simulatePoolShot(room.poolState, activePlayer.seatIndex, angle, 0.72, cueSpot);
        if (room.poolState.winnerSeat !== null) {
          handlePoolMatchFinished(room);
        } else {
          broadcastRoom(room);
          scheduleBotTurn(room);
        }
      } else if (room.gameType === 'ludo' && room.ludoState) {
        if (!room.ludoState.hasRolled) {
          applyLudoAction(room, activePlayer.seatIndex, { type: 'roll' });
        } else if (room.ludoState.validTokenIds.length > 0) {
          const pick =
            room.ludoState.validTokenIds[Math.floor(Math.random() * room.ludoState.validTokenIds.length)];
          applyLudoAction(room, activePlayer.seatIndex, { type: 'move', tokenId: pick });
        }
      } else if (room.gameType === 'monopoly' && room.monopolyState) {
        const m = room.monopolyState;
        if (!m.hasRolled) {
          applyMonopolyAction(room, activePlayer.seatIndex, { type: 'roll' });
        } else if (m.awaitingBuyTile !== null) {
          const tile = MONOPOLY_TILES[m.awaitingBuyTile];
          const botP = m.players.find((p) => p.seat === activePlayer.seatIndex)!;
          if (tile?.price && botP.cash >= tile.price + 120) {
            applyMonopolyAction(room, activePlayer.seatIndex, { type: 'buy' });
          } else {
            applyMonopolyAction(room, activePlayer.seatIndex, { type: 'skip_buy' });
          }
        } else {
          applyMonopolyAction(room, activePlayer.seatIndex, { type: 'end_turn' });
        }
      } else if (room.gameType === 'snakes' && room.snakesState) {
        applySnakesAction(room, activePlayer.seatIndex, { type: 'roll' });
      } else if (room.gameType === 'gaple' && room.gapleState && room.gapleState.winnerSeat === null) {
        const botAct = pickGapleBotAction(room.gapleState, activePlayer.seatIndex);
        if (applyGapleAction(room.gapleState, activePlayer.seatIndex, botAct)) {
          if (room.gapleState.winnerSeat !== null) {
            handleTableMatchFinished(room, room.gapleState.winnerSeat);
          }
          broadcastRoom(room);
          scheduleBotTurn(room, botAct.type === 'draw' ? 950 : undefined);
        }
      } else if (room.gameType === 'qiuqiu' && room.qiuqiuState && room.qiuqiuState.winnerSeat === null) {
        const botAct = pickQiuQiuBotAction(room.qiuqiuState, activePlayer.seatIndex);
        if (applyQiuQiuAction(room.qiuqiuState, activePlayer.seatIndex, botAct, room.players)) {
          if (room.qiuqiuState.winnerSeat !== null) {
            handleTableMatchFinished(room, room.qiuqiuState.winnerSeat);
          }
          broadcastRoom(room);
          scheduleBotTurn(room);
        }
      } else if (room.gameType === 'cangkul' && room.cangkulState && room.cangkulState.winnerSeat === null) {
        const botAct = pickCangkulBotAction(room.cangkulState, activePlayer.seatIndex);
        if (applyCangkulAction(room.cangkulState, activePlayer.seatIndex, botAct)) {
          if (room.cangkulState.winnerSeat !== null) {
            handleTableMatchFinished(room, room.cangkulState.winnerSeat);
          }
          broadcastRoom(room);
          scheduleBotTurn(room, botAct.type === 'draw' ? 880 : undefined);
        }
      } else if (
        room.gameType === 'sambungkata' &&
        room.sambungkataState &&
        room.sambungkataState.winnerSeat === null
      ) {
        const botAct = pickSambungKataBotAction(room.sambungkataState);
        if (applySambungKataAction(room.sambungkataState, activePlayer.seatIndex, botAct)) {
          if (room.sambungkataState.winnerSeat !== null) {
            room.status = 'finished';
            flushRoomPlayTime(room, true);
          }
          broadcastRoom(room);
          scheduleBotTurn(room);
        }
      } else if (
        room.gameType === 'tebakkata' &&
        room.tebakkataState &&
        room.tebakkataState.winnerSeat === null
      ) {
        const botAct = pickTebakKataBotAction(room.tebakkataState);
        if (applyTebakKataAction(room.tebakkataState, activePlayer.seatIndex, botAct)) {
          if (room.tebakkataState.winnerSeat !== null) {
            room.status = 'finished';
            flushRoomPlayTime(room, true);
          }
          broadcastRoom(room);
          scheduleBotTurn(room);
        }
      } else if (room.gameType === 'tts' && room.ttsState && room.ttsState.winnerSeat === null) {
        const botAct = pickTtsBotAction(room.ttsState);
        if (applyTtsAction(room.ttsState, activePlayer.seatIndex, botAct)) {
          if (room.ttsState.winnerSeat !== null) {
            room.status = 'finished';
            flushRoomPlayTime(room, true);
          }
          broadcastRoom(room);
          scheduleBotTurn(room);
        }
      }
    }, delayMs);
  }

  function applyLudoAction(room: InternalRoom, seat: number, action: { type: string; tokenId?: number }) {
    const ludo = room.ludoState;
    if (!ludo || ludo.winnerSeat !== null || ludo.currentSeat !== seat) return;

    if (action.type === 'roll' && !ludo.hasRolled) {
      const roll = Math.floor(Math.random() * 6) + 1;
      ludo.diceValue = roll;
      ludo.hasRolled = true;
      ludo.consecutiveSixes = roll === 6 ? ludo.consecutiveSixes + 1 : 0;

      if (ludo.consecutiveSixes >= 3) {
        ludo.consecutiveSixes = 0;
        ludo.hasRolled = false;
        ludo.validTokenIds = [];
        ludo.currentSeat = nextActiveSeat(ludo.activeSeats, seat);
        ludo.statusMessage = `Tiga kali angka 6! Giliran pindah ke Pemain ${ludo.currentSeat + 1}.`;
        broadcastRoom(room);
        scheduleBotTurn(room, 1250);
        return;
      }

      const valid = getValidLudoTokens(ludo, seat, roll);
      ludo.validTokenIds = valid;
      if (valid.length === 0) {
        ludo.hasRolled = false;
        ludo.currentSeat = nextActiveSeat(ludo.activeSeats, seat);
        ludo.statusMessage = `Dadu ${roll} — Tidak ada bidak bisa jalan. Giliran Pemain ${ludo.currentSeat + 1}.`;
        broadcastRoom(room);
        scheduleBotTurn(room, 1250);
      } else {
        ludo.statusMessage = `Pemain ${seat + 1} melempar dadu ${roll}! Pilih bidak untuk maju.`;
        broadcastRoom(room);
        scheduleBotTurn(room, 1050);
      }
      return;
    }

    if (action.type === 'move' && ludo.hasRolled && ludo.diceValue !== null) {
      const tokenId = Number(action.tokenId);
      if (!ludo.validTokenIds.includes(tokenId)) return;
      const token = ludo.tokens[seat].find((t) => t.id === tokenId)!;
      const roll = ludo.diceValue;
      const stepsMoved = token.step === -1 && roll === 6 ? 2 : roll;

      if (token.step === -1 && roll === 6) {
        token.step = 0;
      } else {
        token.step += roll;
      }

      let captured = false;
      if (token.step >= 0 && token.step <= 50) {
        const globalTile = (token.step + LUDO_START_OFFSETS[seat]) % 52;
        if (!LUDO_SAFE_TILES.has(globalTile)) {
          for (const otherSeat of ludo.activeSeats) {
            if (otherSeat === seat) continue;
            for (const otherTok of ludo.tokens[otherSeat]) {
              if (otherTok.step >= 0 && otherTok.step <= 50) {
                const otherGlobal = (otherTok.step + LUDO_START_OFFSETS[otherSeat]) % 52;
                if (otherGlobal === globalTile) {
                  otherTok.step = -1;
                  captured = true;
                }
              }
            }
          }
        }
      }

      const allHome = ludo.tokens[seat].every((t) => t.step === 56);
      ludo.hasRolled = false;
      ludo.validTokenIds = [];

      if (allHome) {
        ludo.winnerSeat = seat;
        ludo.statusMessage = `Pemain ${seat + 1} memasukkan semua bidak! Menang!`;
        room.status = 'finished';
        flushRoomPlayTime(room, true);
      } else if (roll === 6 || captured || token.step === 56) {
        ludo.statusMessage = captured
          ? `Bidak lawan tertangkap! Pemain ${seat + 1} dapat lemparan bonus.`
          : `Pemain ${seat + 1} dapat bonus lempar dadu!`;
      } else {
        ludo.currentSeat = nextActiveSeat(ludo.activeSeats, seat);
        ludo.statusMessage = `Giliran Pemain ${ludo.currentSeat + 1}.`;
      }
      broadcastRoom(room);
      scheduleBotTurn(room, Math.max(1250, stepsMoved * 120 + 1050));
    }
  }

  function applyMonopolyAction(
    room: InternalRoom,
    seat: number,
    action: { type: string; tileIndex?: number }
  ) {
    const m = room.monopolyState;
    if (!m || m.winnerSeat !== null || m.currentSeat !== seat) return;
    const player = m.players.find((p) => p.seat === seat);
    if (!player || player.bankrupt) return;

    if (action.type === 'pay_jail' && player.inJail && !m.hasRolled) {
      if (player.cash >= 50) {
        player.cash -= 50;
        player.inJail = false;
        player.jailTurns = 0;
        m.statusMessage = `Pemain ${seat + 1} membayar $50 keluar dari penjara.`;
        broadcastRoom(room);
      }
      return;
    }

    if (action.type === 'roll' && !m.hasRolled) {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      m.dice = [d1, d2];
      m.hasRolled = true;

      if (player.inJail) {
        if (d1 === d2 || player.jailTurns >= 2) {
          player.inJail = false;
          player.jailTurns = 0;
        } else {
          player.jailTurns += 1;
          m.statusMessage = `Pemain ${seat + 1} melempar ${d1}+${d2} dan masih di Penjara.`;
          broadcastRoom(room);
          scheduleBotTurn(room);
          return;
        }
      }

      const oldPos = player.position;
      const newPos = (oldPos + d1 + d2) % 40;
      if (newPos < oldPos) {
        player.cash += 200;
      }
      player.position = newPos;
      const tile = MONOPOLY_TILES[newPos];

      if (tile.type === 'gotojail') {
        player.position = 10;
        player.inJail = true;
        player.jailTurns = 0;
        m.statusMessage = `Pemain ${seat + 1} masuk Penjara!`;
      } else if (tile.type === 'tax') {
        player.cash -= tile.price || 100;
        m.statusMessage = `Pemain ${seat + 1} mendarat di ${tile.name} (-$${tile.price || 100}).`;
      } else if (tile.type === 'chance' || tile.type === 'chest') {
        const delta = Math.random() > 0.45 ? 100 : -50;
        player.cash += delta;
        m.statusMessage = `${tile.name}: Pemain ${seat + 1} ${delta > 0 ? 'menerima +$100' : 'membayar -$50'}.`;
      } else if (
        (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility') &&
        tile.price
      ) {
        const owner = m.owners[tile.index];
        if (owner === undefined) {
          m.awaitingBuyTile = tile.index;
          m.statusMessage = `${tile.name} kosong ($${tile.price}). Beli atau lewati?`;
        } else if (owner !== seat) {
          let rent = 25;
          if (tile.type === 'property' && tile.rent) {
            const houses = m.houses[tile.index] || 0;
            rent = tile.rent[houses] || tile.rent[0];
          } else if (tile.type === 'railroad') {
            const ownedCount = MONOPOLY_TILES.filter(
              (t) => t.type === 'railroad' && m.owners[t.index] === owner
            ).length;
            rent = 25 * Math.pow(2, Math.max(0, ownedCount - 1));
          } else if (tile.type === 'utility') {
            rent = (d1 + d2) * 8;
          }
          player.cash -= rent;
          const ownerPlayer = m.players.find((p) => p.seat === owner);
          if (ownerPlayer && !ownerPlayer.bankrupt) ownerPlayer.cash += rent;
          m.statusMessage = `Pemain ${seat + 1} membayar sewa $${rent} ke Pemain ${owner + 1} di ${tile.name}.`;
        } else {
          m.statusMessage = `Pemain ${seat + 1} mendarat di properti sendiri (${tile.name}).`;
        }
      } else {
        m.statusMessage = `Pemain ${seat + 1} melempar ${d1}+${d2} dan mendarat di ${tile.name}.`;
      }

      if (player.cash < 0) {
        player.bankrupt = true;
        for (const [k, v] of Object.entries(m.owners)) {
          if (v === seat) delete m.owners[Number(k)];
        }
        m.awaitingBuyTile = null;
        m.statusMessage = `Pemain ${seat + 1} bangkrut!`;
        const alive = m.players.filter((p) => !p.bankrupt);
        if (alive.length === 1) {
          m.winnerSeat = alive[0].seat;
          m.statusMessage = `Pemain ${alive[0].seat + 1} memenangkan Monopoly!`;
          room.status = 'finished';
          flushRoomPlayTime(room, true);
        }
      }

      broadcastRoom(room);
      scheduleBotTurn(room, Math.max(1300, (d1 + d2) * 115 + 1150));
      return;
    }

    if (action.type === 'buy' && m.awaitingBuyTile !== null) {
      const tile = MONOPOLY_TILES[m.awaitingBuyTile];
      if (tile?.price && player.cash >= tile.price && m.owners[tile.index] === undefined) {
        player.cash -= tile.price;
        m.owners[tile.index] = seat;
        m.awaitingBuyTile = null;
        m.statusMessage = `Pemain ${seat + 1} membeli ${tile.name} seharga $${tile.price}!`;
        broadcastRoom(room);
        scheduleBotTurn(room, 1150);
      }
      return;
    }

    if (action.type === 'skip_buy' && m.awaitingBuyTile !== null) {
      m.awaitingBuyTile = null;
      m.statusMessage = `Pemain ${seat + 1} melewati pembelian.`;
      broadcastRoom(room);
      scheduleBotTurn(room, 1000);
      return;
    }

    if (action.type === 'build' && typeof action.tileIndex === 'number') {
      const tile = MONOPOLY_TILES[action.tileIndex];
      if (tile && tile.type === 'property' && m.owners[tile.index] === seat) {
        const currentH = m.houses[tile.index] || 0;
        const buildCost = 50;
        if (currentH < 5 && player.cash >= buildCost) {
          player.cash -= buildCost;
          m.houses[tile.index] = currentH + 1;
          m.statusMessage = `Pemain ${seat + 1} membangun ${currentH + 1 === 5 ? 'Hotel' : 'Rumah'} di ${tile.name}.`;
          broadcastRoom(room);
        }
      }
      return;
    }

    if (action.type === 'end_turn' && m.hasRolled && m.awaitingBuyTile === null) {
      m.hasRolled = false;
      m.currentSeat = nextMonopolySeat(m);
      m.statusMessage = `Giliran Pemain ${m.currentSeat + 1}.`;
      broadcastRoom(room);
      scheduleBotTurn(room, 1200);
    }
  }

  function applySnakesAction(room: InternalRoom, seat: number, action: { type: string }) {
    const s = room.snakesState;
    if (!s || s.winnerSeat !== null || s.currentSeat !== seat || action.type !== 'roll') return;

    const roll = Math.floor(Math.random() * 6) + 1;
    s.diceValue = roll;
    const prevPos = s.positions[seat] ?? 1;
    let nextPos = Math.min(100, prevPos + roll);
    let eventKind: SnakesState['lastEvent'] = 'move';
    let detail = `Pemain ${seat + 1} melempar ${roll} → Petak ${nextPos}.`;

    const ladder = s.ladders.find((l) => l.from === nextPos);
    const snake = s.snakes.find((sn) => sn.from === nextPos);
    if (ladder) {
      nextPos = ladder.to;
      eventKind = 'ladder';
      detail = `Pemain ${seat + 1} naik tangga ke Petak ${nextPos}!`;
    } else if (snake) {
      nextPos = snake.to;
      eventKind = 'snake';
      detail = `Awas ular! Pemain ${seat + 1} turun ke Petak ${nextPos}.`;
    }

    s.positions[seat] = nextPos;

    if (nextPos >= 100) {
      s.winnerSeat = seat;
      s.lastEvent = 'win';
      s.statusMessage = `Pemain ${seat + 1} mencapai Petak 100 dan Menang!`;
      room.status = 'finished';
      flushRoomPlayTime(room, true);
    } else if (roll === 6 && s.consecutiveSixes < 2) {
      s.consecutiveSixes += 1;
      s.lastEvent = eventKind === 'move' ? 'bonus6' : eventKind;
      s.statusMessage = `${detail} Dapat angka 6, lempar lagi!`;
    } else {
      s.consecutiveSixes = 0;
      s.lastEvent = eventKind;
      s.currentSeat = nextActiveSeat(s.activeSeats, seat);
      s.statusMessage = `${detail} Giliran Pemain ${s.currentSeat + 1}.`;
    }

    broadcastRoom(room);
    const hadSpecial = eventKind === 'ladder' || eventKind === 'snake';
    scheduleBotTurn(room, Math.max(1250, roll * 115 + (hadSpecial ? 620 : 0) + 1050));
  }

  function startMatchInRoom(room: InternalRoom) {
    if (room.botTimer) clearTimeout(room.botTimer);
    if (room.tournamentTimer) clearTimeout(room.tournamentTimer);

    if (room.gameType === 'pool') {
      const requiredPlayers = room.poolMode === 'tournament' ? Math.max(3, room.maxPlayers) : 2;
      if (room.players.length < requiredPlayers) {
        sendErrorToHost(
          room,
          room.poolMode === 'tournament'
            ? `Turnamen butuh ${requiredPlayers} pemain (tambahkan Bot, tunggu pemain, atau atur jumlah pemain).`
            : 'Butuh 2 pemain (atau tambah Bot) untuk mulai.'
        );
        return false;
      }

      if (room.betAmount > 0) {
        const humans = room.players.filter((p) => !p.isBot);
        for (const h of humans) {
          const fresh = getPublicUserById(h.id);
          if (!fresh || fresh.points < room.betAmount) {
            sendErrorToHost(
              room,
              `Poin ${h.displayName} tidak cukup untuk taruhan ${room.betAmount.toLocaleString('id-ID')} poin.`
            );
            return false;
          }
        }
        for (const h of humans) {
          adjustUserPoints(h.id, -room.betAmount);
        }
        syncPointsForRoom(room);
      }

      const potAmount = room.betAmount * room.players.length;
      const seats = room.players.map((p) => p.seatIndex).sort((a, b) => a - b);
      const tournamentBracket: PoolTournamentBracket | undefined =
        room.poolMode === 'tournament' ? createTournamentBracket(seats) : undefined;
      const firstMatch = tournamentBracket?.matches[tournamentBracket.currentMatchIndex];
      const firstPair: [number, number] | undefined =
        firstMatch && firstMatch.seatB !== null ? [firstMatch.seatA, firstMatch.seatB] : undefined;

      room.status = 'playing';
      startRoomPlayTimers(room);
      room.poolState = createInitialPoolState(
        room.players,
        room.poolMode,
        room.betAmount,
        potAmount,
        tournamentBracket,
        firstPair
      );
      broadcastRoom(room);
      broadcastLobbyList();
      scheduleBotTurn(room);
      return true;
    }

    const minPlayersNeeded =
      room.gameType === 'chess' && room.chessMode === 'tournament' ? Math.max(3, room.maxPlayers) : 2;
    if (room.players.length < minPlayersNeeded) {
      sendErrorToHost(
        room,
        minPlayersNeeded > 2
          ? `Turnamen Catur butuh ${minPlayersNeeded} pemain (tambahkan Bot atau tunggu pemain lain).`
          : 'Butuh minimal 2 pemain (atau tambah Bot) untuk mulai.'
      );
      return false;
    }

    const isTableBetGame =
      room.gameType === 'gaple' || room.gameType === 'qiuqiu' || room.gameType === 'cangkul';
    if (isTableBetGame && room.betAmount > 0) {
      const humans = room.players.filter((p) => !p.isBot);
      for (const h of humans) {
        const fresh = getPublicUserById(h.id);
        if (!fresh || fresh.points < room.betAmount) {
          sendErrorToHost(
            room,
            `Poin ${h.displayName} tidak cukup untuk taruhan ${room.betAmount.toLocaleString('id-ID')} poin.`
          );
          return false;
        }
      }
      for (const h of humans) {
        adjustUserPoints(h.id, -room.betAmount);
      }
      syncPointsForRoom(room);
    }

    const tablePot = isTableBetGame ? room.betAmount * room.players.length : 0;

    room.status = 'playing';
    startRoomPlayTimers(room);
    if (room.gameType === 'chess') {
      room.chess = new Chess();
      const seats = room.players.map((p) => p.seatIndex).sort((a, b) => a - b);
      const tournamentBracket: PoolTournamentBracket | undefined =
        room.chessMode === 'tournament' ? createTournamentBracket(seats) : undefined;
      const firstMatch = tournamentBracket?.matches[tournamentBracket.currentMatchIndex];
      const firstPair: [number, number] | undefined =
        firstMatch && firstMatch.seatB !== null ? [firstMatch.seatA, firstMatch.seatB] : undefined;
      room.chessState = createInitialChess(
        room.chess,
        room.players,
        room.chessMode,
        tournamentBracket,
        firstPair
      );
    } else if (room.gameType === 'ludo') {
      room.ludoState = createInitialLudo(room.players);
    } else if (room.gameType === 'monopoly') {
      room.monopolyState = createInitialMonopoly(room.players);
    } else if (room.gameType === 'snakes') {
      room.snakesState = createInitialSnakes(room.players);
    } else if (room.gameType === 'gaple') {
      room.gapleState = createInitialGaple(room.players, room.maxPlayers === 2 ? 2 : 4);
      room.gapleState.betAmount = room.betAmount;
      room.gapleState.potAmount = tablePot;
    } else if (room.gameType === 'qiuqiu') {
      room.qiuqiuState = createInitialQiuQiu(room.players);
      room.qiuqiuState.betAmount = room.betAmount;
      room.qiuqiuState.potAmount = tablePot;
    } else if (room.gameType === 'cangkul') {
      room.cangkulState = createInitialCangkul(room.players, room.maxPlayers);
      room.cangkulState.betAmount = room.betAmount;
      room.cangkulState.potAmount = tablePot;
    } else if (room.gameType === 'sambungkata') {
      const slots: 2 | 3 | 4 = room.maxPlayers === 2 ? 2 : room.maxPlayers === 3 ? 3 : 4;
      room.sambungkataState = createInitialSambungKata(room.players, slots);
    } else if (room.gameType === 'tebakkata') {
      const slots: 2 | 3 | 4 = room.maxPlayers === 3 ? 3 : room.maxPlayers === 4 ? 4 : 2;
      room.tebakkataState = createInitialTebakKata(room.players, slots);
    } else if (room.gameType === 'tts') {
      const slots: 2 | 3 | 4 = room.maxPlayers === 3 ? 3 : room.maxPlayers === 4 ? 4 : 2;
      room.ttsState = createInitialTts(room.players, slots);
    }
    broadcastRoom(room);
    broadcastLobbyList();
    scheduleBotTurn(room);
    return true;
  }

  function notifyOwnersSync(reason = 'update') {
    const stats = {
      activeRooms: rooms.size,
      onlinePlayers: clients.size,
    };
    for (const c of clients.values()) {
      if (c.user.role === 'owner') {
        send(c.ws, { type: 'owner:sync', reason, stats });
      }
    }
  }

  function sendErrorToHost(room: InternalRoom, message: string) {
    for (const c of clients.values()) {
      if (c.roomId === room.id && c.user.id === room.hostId) {
        send(c.ws, { type: 'error', message });
      }
    }
  }

  function removeClientFromRoom(conn: ClientConn) {
    flushClientPlayTime(conn, true);
    if (!conn.roomId) return;
    const room = rooms.get(conn.roomId);
    conn.roomId = null;
    conn.playSessionStartMs = undefined;
    if (!room) return;

    room.players = room.players.filter((p) => p.id !== conn.user.id);
    for (const c of clients.values()) {
      if (c.roomId === room.id) {
        send(c.ws, { type: 'rtc:peer_left', peerId: conn.user.id });
      }
    }

    const humanPlayers = room.players.filter((p) => !p.isBot);
    if (humanPlayers.length === 0) {
      if (room.botTimer) clearTimeout(room.botTimer);
      if (room.tournamentTimer) clearTimeout(room.tournamentTimer);
      rooms.delete(room.id);
    } else {
      if (room.hostId === conn.user.id) {
        room.hostId = humanPlayers[0].id;
      }
      broadcastRoom(room);
    }
    broadcastLobbyList();
  }

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const queryToken = url.searchParams.get('token') || undefined;
    const cookieToken = parseCookieValue(req.headers.cookie, 'luthfi_session');
    const user = getUserByToken(queryToken || cookieToken);
    if (!user) {
      send(ws, { type: 'error', message: 'Autentikasi WebSocket gagal.' });
      ws.close();
      return;
    }

    const clientId = user.id;
    const conn: ClientConn = { ws, clientId, user, roomId: null };
    clients.set(clientId, conn);

    send(ws, { type: 'room:list', rooms: getRoomSummaries() });
    send(ws, { type: 'lobby:chat_history', messages: lobbyChatMessages.slice(-50) });
    broadcastMusicState();
    notifyOwnersSync('player_connected');

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        switch (msg.type) {
          case 'room:list': {
            send(ws, { type: 'room:list', rooms: getRoomSummaries() });
            break;
          }

          case 'room:create': {
            removeClientFromRoom(conn);
            const gameType: GameType = [
              'pool',
              'chess',
              'ludo',
              'monopoly',
              'snakes',
              'gaple',
              'qiuqiu',
              'cangkul',
              'sambungkata',
              'tebakkata',
              'tts',
            ].includes(msg.gameType)
              ? msg.gameType
              : 'pool';
            const poolMode: PoolMode =
              msg.poolMode === '9ball'
                ? '9ball'
                : msg.poolMode === 'tournament'
                  ? 'tournament'
                  : '8ball';
            const chessMode: ChessMode = msg.chessMode === 'tournament' ? 'tournament' : '1v1';
            const rawBet = Number(msg.betAmount || 0);
            const supportsBet =
              gameType === 'pool' ||
              gameType === 'gaple' ||
              gameType === 'qiuqiu' ||
              gameType === 'cangkul';
            const betAmount =
              supportsBet && (POOL_BET_OPTIONS as readonly number[]).includes(rawBet)
                ? rawBet
                : 0;

            if (supportsBet && betAmount > 0) {
              const freshUser = getPublicUserById(user.id);
              if (!freshUser || freshUser.points < betAmount) {
                send(ws, {
                  type: 'error',
                  message: `Poin Anda tidak mencukupi untuk taruhan ${betAmount.toLocaleString('id-ID')} poin.`,
                });
                break;
              }
            }

            const requestedSlots = Number(msg.maxPlayers);
            const customTournamentSlots = Math.max(
              3,
              Math.min(16, Number.isFinite(requestedSlots) ? Math.round(requestedSlots) : 4)
            );
            const maxPlayers =
              gameType === 'monopoly'
                ? 2
                : gameType === 'chess'
                  ? chessMode === 'tournament'
                    ? customTournamentSlots
                    : 2
                  : gameType === 'pool'
                    ? poolMode === 'tournament'
                      ? customTournamentSlots
                      : 2
                    : gameType === 'ludo' || gameType === 'snakes' || gameType === 'sambungkata'
                      ? [2, 3, 4].includes(requestedSlots)
                        ? requestedSlots
                        : 4
                      : gameType === 'tebakkata' || gameType === 'tts'
                        ? [2, 3, 4].includes(requestedSlots)
                          ? requestedSlots
                          : 2
                        : gameType === 'gaple'
                          ? requestedSlots === 2
                            ? 2
                            : 4
                          : gameType === 'qiuqiu'
                            ? requestedSlots === 2 || requestedSlots === 6
                              ? requestedSlots
                              : 4
                            : gameType === 'cangkul'
                              ? Math.max(2, Math.min(8, Number.isFinite(requestedSlots) ? requestedSlots : 8))
                              : 4;

            const roomId = crypto.randomBytes(3).toString('hex').toUpperCase();
            const modeTag =
              gameType === 'pool'
                ? poolMode === '9ball'
                  ? '9 BALL'
                  : poolMode === 'tournament'
                    ? `TURNAMEN ${maxPlayers}P`
                    : '8 BALL'
                : gameType === 'chess'
                  ? chessMode === 'tournament'
                    ? `TURNAMEN CATUR ${maxPlayers}P`
                    : 'CATUR'
                  : gameType === 'qiuqiu'
                    ? 'QIU QIU'
                    : gameType === 'sambungkata'
                      ? 'SAMBUNG KATA'
                      : gameType === 'tebakkata'
                        ? 'TEBAK KATA'
                        : gameType.toUpperCase();
            const cleanName =
              typeof msg.name === 'string' && msg.name.trim().length > 0
                ? msg.name.trim().slice(0, 32)
                : `Meja ${modeTag} #${roomId}`;

            const room: InternalRoom = {
              id: roomId,
              name: cleanName,
              gameType,
              poolMode,
              chessMode,
              betAmount,
              hostId: user.id,
              maxPlayers,
              status: 'waiting',
              players: [
                {
                  id: conn.user.id,
                  username: conn.user.username,
                  displayName: conn.user.display_name,
                  avatarColor: conn.user.avatar_color,
                  avatarUrl: conn.user.avatar_url ?? null,
                  seatIndex: 0,
                  micEnabled: false,
                  isSpeaking: false,
                  isBot: false,
                },
              ],
              chatMessages: [],
            };

            if (msg.withBot) {
              const botsToAdd =
                (gameType === 'pool' && poolMode === 'tournament') ||
                (gameType === 'chess' && chessMode === 'tournament') ||
                gameType === 'ludo' ||
                gameType === 'snakes' ||
                gameType === 'gaple' ||
                gameType === 'qiuqiu' ||
                gameType === 'cangkul' ||
                gameType === 'sambungkata' ||
                gameType === 'tebakkata' ||
                gameType === 'tts'
                  ? Math.max(1, maxPlayers - 1)
                  : 1;
              for (let b = 1; b <= botsToAdd; b++) {
                room.players.push({
                  id: `bot_${crypto.randomBytes(3).toString('hex')}`,
                  username: `bot_${b}`,
                  displayName: botsToAdd > 1 ? `Bot Arena ${b}` : 'Bot Arena',
                  avatarColor: '#64748B',
                  avatarUrl: 'bot:arena',
                  seatIndex: b,
                  micEnabled: false,
                  isSpeaking: false,
                  isBot: true,
                });
              }
            }

            rooms.set(roomId, room);
            conn.roomId = roomId;
            if (msg.withBot) {
              const started = startMatchInRoom(room);
              if (!started) {
                broadcastRoom(room);
                broadcastLobbyList();
              }
            } else {
              broadcastRoom(room);
              broadcastLobbyList();
            }
            break;
          }

          case 'room:join': {
            const room = rooms.get(String(msg.roomId || '').toUpperCase());
            if (!room) {
              send(ws, { type: 'error', message: 'Room tidak ditemukan.' });
              break;
            }
            if (room.players.some((p) => p.id === user.id)) {
              conn.roomId = room.id;
              broadcastRoom(room);
              break;
            }
            if (room.players.length >= room.maxPlayers) {
              send(ws, { type: 'error', message: 'Room sudah penuh.' });
              break;
            }
            const joinSupportsBet =
              room.gameType === 'pool' ||
              room.gameType === 'gaple' ||
              room.gameType === 'qiuqiu' ||
              room.gameType === 'cangkul';
            if (joinSupportsBet && room.betAmount > 0) {
              const freshUser = getPublicUserById(user.id);
              if (!freshUser || freshUser.points < room.betAmount) {
                send(ws, {
                  type: 'error',
                  message: `Butuh minimal ${room.betAmount.toLocaleString('id-ID')} poin untuk ikut meja taruhan ini.`,
                });
                break;
              }
            }
            removeClientFromRoom(conn);

            const takenSeats = new Set(room.players.map((p) => p.seatIndex));
            let freeSeat = 0;
            while (takenSeats.has(freeSeat) && freeSeat < room.maxPlayers) freeSeat++;

            room.players.push({
              id: conn.user.id,
              username: conn.user.username,
              displayName: conn.user.display_name,
              avatarColor: conn.user.avatar_color,
              avatarUrl: conn.user.avatar_url ?? null,
              seatIndex: freeSeat,
              micEnabled: false,
              isSpeaking: false,
              isBot: false,
            });
            conn.roomId = room.id;
            broadcastRoom(room);
            broadcastLobbyList();
            break;
          }

          case 'room:config_pool': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.gameType !== 'pool' || room.hostId !== user.id || room.status === 'playing') break;
            if (msg.poolMode === '8ball' || msg.poolMode === '9ball' || msg.poolMode === 'tournament') {
              room.poolMode = msg.poolMode;
            }
            const reqMax = Number(msg.maxPlayers);
            if (room.poolMode === 'tournament') {
              const targetMax = Number.isFinite(reqMax)
                ? Math.max(3, Math.min(16, Math.round(reqMax)))
                : room.maxPlayers >= 3
                  ? room.maxPlayers
                  : 4;
              if (targetMax < room.players.length) {
                while (room.players.length > targetMax) {
                  const botIdx = [...room.players].reverse().findIndex((p) => p.isBot);
                  if (botIdx === -1) break;
                  room.players.splice(room.players.length - 1 - botIdx, 1);
                }
              }
              room.maxPlayers = Math.max(room.players.length, targetMax);
            } else {
              room.maxPlayers = 2;
              if (room.players.length > 2) {
                room.players = room.players.filter((p) => !p.isBot || p.seatIndex < 2).slice(0, 2);
              }
            }
            if (typeof msg.betAmount === 'number' && (POOL_BET_OPTIONS as readonly number[]).includes(msg.betAmount)) {
              room.betAmount = msg.betAmount;
            }
            broadcastRoom(room);
            broadcastLobbyList();
            break;
          }

          case 'room:config_chess': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.gameType !== 'chess' || room.hostId !== user.id || room.status === 'playing') break;
            if (msg.chessMode === '1v1' || msg.chessMode === 'tournament') {
              room.chessMode = msg.chessMode;
            }
            const reqMax = Number(msg.maxPlayers);
            if (room.chessMode === 'tournament') {
              const targetMax = Number.isFinite(reqMax)
                ? Math.max(3, Math.min(16, Math.round(reqMax)))
                : room.maxPlayers >= 3
                  ? room.maxPlayers
                  : 4;
              if (targetMax < room.players.length) {
                while (room.players.length > targetMax) {
                  const botIdx = [...room.players].reverse().findIndex((p) => p.isBot);
                  if (botIdx === -1) break;
                  room.players.splice(room.players.length - 1 - botIdx, 1);
                }
              }
              room.maxPlayers = Math.max(room.players.length, targetMax);
            } else {
              room.maxPlayers = 2;
              if (room.players.length > 2) {
                room.players = room.players.filter((p) => !p.isBot || p.seatIndex < 2).slice(0, 2);
              }
            }
            broadcastRoom(room);
            broadcastLobbyList();
            break;
          }

          case 'room:config_slots': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.hostId !== user.id || room.status !== 'waiting') break;
            if (typeof msg.maxPlayers === 'number') {
              const reqSlots = Number(msg.maxPlayers);
              let nextMax = room.maxPlayers;
              if (
                room.gameType === 'ludo' ||
                room.gameType === 'snakes' ||
                room.gameType === 'sambungkata' ||
                room.gameType === 'tebakkata' ||
                room.gameType === 'tts'
              ) {
                nextMax = [2, 3, 4].includes(reqSlots) ? reqSlots : 4;
              } else if (room.gameType === 'gaple') {
                nextMax = reqSlots === 2 ? 2 : 4;
              } else if (room.gameType === 'qiuqiu') {
                nextMax = reqSlots === 2 || reqSlots === 4 || reqSlots === 6 ? reqSlots : 4;
              } else if (room.gameType === 'cangkul') {
                nextMax = Math.max(2, Math.min(8, Number.isFinite(reqSlots) ? reqSlots : 8));
              } else if (
                (room.gameType === 'pool' && room.poolMode === 'tournament') ||
                (room.gameType === 'chess' && room.chessMode === 'tournament')
              ) {
                nextMax = Math.max(3, Math.min(16, Number.isFinite(reqSlots) ? Math.round(reqSlots) : 4));
              }
              if (nextMax < room.players.length) {
                while (room.players.length > nextMax) {
                  const botIdx = [...room.players].reverse().findIndex((p) => p.isBot);
                  if (botIdx === -1) break;
                  const realIdx = room.players.length - 1 - botIdx;
                  room.players.splice(realIdx, 1);
                }
              }
              room.maxPlayers = Math.max(room.players.length, nextMax);
            }
            if (
              typeof msg.betAmount === 'number' &&
              (room.gameType === 'gaple' || room.gameType === 'qiuqiu' || room.gameType === 'cangkul') &&
              (POOL_BET_OPTIONS as readonly number[]).includes(msg.betAmount)
            ) {
              room.betAmount = msg.betAmount;
            }
            broadcastRoom(room);
            broadcastLobbyList();
            break;
          }

          case 'room:leave': {
            removeClientFromRoom(conn);
            send(ws, { type: 'room:left' });
            break;
          }

          case 'room:add_bot': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.hostId !== user.id || room.status !== 'waiting') break;
            if (room.players.length >= room.maxPlayers) break;
            const taken = new Set(room.players.map((p) => p.seatIndex));
            let seat = 0;
            while (taken.has(seat) && seat < room.maxPlayers) seat++;
            room.players.push({
              id: `bot_${crypto.randomBytes(3).toString('hex')}`,
              username: `bot_${seat + 1}`,
              displayName: `Bot ${seat + 1}`,
              avatarColor: '#64748B',
              avatarUrl: 'bot:arena',
              seatIndex: seat,
              micEnabled: false,
              isSpeaking: false,
              isBot: true,
            });
            broadcastRoom(room);
            broadcastLobbyList();
            break;
          }

          case 'room:set_pawn_color': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.gameType === 'pool' || room.gameType === 'chess') break;
            const rawColor = typeof msg.color === 'string' ? msg.color.trim().toLowerCase() : '';
            const validOpt = PAWN_COLOR_OPTIONS.find((c) => c.hex.toLowerCase() === rawColor);
            if (!validOpt) break;
            const player = room.players.find((p) => p.id === user.id);
            if (!player) break;
            player.pawnColor = validOpt.hex;
            broadcastRoom(room);
            break;
          }

          case 'room:start': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.hostId !== user.id) break;
            startMatchInRoom(room);
            break;
          }

          case 'room:resync': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room) break;
            if (room.status === 'playing') {
              flushClientPlayTime(conn, true);
              if (!conn.playSessionStartMs) {
                conn.playSessionStartMs = Date.now();
              }
              if (!room.botTimer && !room.tournamentTimer) {
                scheduleBotTurn(room, 350);
              }
            }
            const fresh = getPublicUserById(user.id);
            if (fresh) {
              conn.user = fresh;
              send(ws, { type: 'points:sync', user: fresh });
            }
            send(ws, { type: 'room:state', room: toSnapshot(room, user.id) });
            break;
          }

          case 'game:action': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room || room.status !== 'playing') break;
            const player = room.players.find((p) => p.id === user.id);
            if (!player) break;

            const action = msg.action || {};
            if (room.gameType === 'pool' && room.poolState) {
              if (room.poolState.currentSeat !== player.seatIndex || room.poolState.winnerSeat !== null) {
                break;
              }
              if (action.type === 'shot') {
                room.poolState = simulatePoolShot(
                  room.poolState,
                  player.seatIndex,
                  Number(action.angle || 0),
                  Number(action.power || 0.5),
                  action.cuePos
                );
                if (room.poolState.winnerSeat !== null) {
                  handlePoolMatchFinished(room);
                } else {
                  broadcastRoom(room);
                  scheduleBotTurn(room);
                }
              }
            } else if (room.gameType === 'chess' && room.chess && room.chessState) {
              if (room.chessState.activeSeat !== player.seatIndex) break;
              if (action.type === 'move') {
                try {
                  const moveObj: { from: string; to: string; promotion?: string } = {
                    from: String(action.from),
                    to: String(action.to),
                  };
                  if (action.promotion) {
                    moveObj.promotion = String(action.promotion);
                  }
                  const resMove = room.chess.move(moveObj);
                  if (resMove) {
                    room.chessState = buildChessState(
                      room.chess,
                      room.chessState.activeSeats,
                      {
                        from: resMove.from,
                        to: resMove.to,
                      },
                      room.chessState.mode || '1v1',
                      room.chessState.tournament
                    );
                    if (room.chessState.isCheckmate || room.chessState.isDraw) {
                      handleChessMatchFinished(room);
                    } else {
                      broadcastRoom(room);
                      scheduleBotTurn(room);
                    }
                  }
                } catch {
                  // Illegal chess move ignored safely
                }
              }
            } else if (room.gameType === 'ludo' && room.ludoState) {
              applyLudoAction(room, player.seatIndex, action);
            } else if (room.gameType === 'monopoly' && room.monopolyState) {
              applyMonopolyAction(room, player.seatIndex, action);
            } else if (room.gameType === 'snakes' && room.snakesState) {
              applySnakesAction(room, player.seatIndex, action);
            } else if (room.gameType === 'gaple' && room.gapleState) {
              if (applyGapleAction(room.gapleState, player.seatIndex, action)) {
                if (room.gapleState.winnerSeat !== null) {
                  handleTableMatchFinished(room, room.gapleState.winnerSeat);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              }
            } else if (room.gameType === 'qiuqiu' && room.qiuqiuState) {
              if (applyQiuQiuAction(room.qiuqiuState, player.seatIndex, action, room.players)) {
                if (room.qiuqiuState.winnerSeat !== null) {
                  handleTableMatchFinished(room, room.qiuqiuState.winnerSeat);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              }
            } else if (room.gameType === 'cangkul' && room.cangkulState) {
              if (applyCangkulAction(room.cangkulState, player.seatIndex, action)) {
                if (room.cangkulState.winnerSeat !== null) {
                  handleTableMatchFinished(room, room.cangkulState.winnerSeat);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              }
            } else if (room.gameType === 'sambungkata' && room.sambungkataState) {
              if (applySambungKataAction(room.sambungkataState, player.seatIndex, action)) {
                if (room.sambungkataState.winnerSeat !== null) {
                  room.status = 'finished';
                  flushRoomPlayTime(room, true);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              } else if (room.sambungkataState.statusMessage) {
                send(ws, { type: 'room:state', room: toSnapshot(room, user.id) });
              }
            } else if (room.gameType === 'tebakkata' && room.tebakkataState) {
              if (applyTebakKataAction(room.tebakkataState, player.seatIndex, action)) {
                if (room.tebakkataState.winnerSeat !== null) {
                  room.status = 'finished';
                  flushRoomPlayTime(room, true);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              }
            } else if (room.gameType === 'tts' && room.ttsState) {
              if (applyTtsAction(room.ttsState, player.seatIndex, action)) {
                if (room.ttsState.winnerSeat !== null) {
                  room.status = 'finished';
                  flushRoomPlayTime(room, true);
                }
                broadcastRoom(room);
                scheduleBotTurn(room);
              }
            }
            break;
          }

          case 'chat:send': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room) break;
            const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 260) : '';
            if (!text) break;
            room.chatMessages.push({
              id: crypto.randomUUID(),
              senderId: conn.user.id,
              senderName: conn.user.display_name,
              senderColor: conn.user.avatar_color,
              senderAvatar: conn.user.avatar_url ?? null,
              senderIsBot: false,
              text,
              isEmote: Boolean(msg.isEmote),
              timestamp: new Date().toISOString(),
            });
            if (room.chatMessages.length > 80) {
              room.chatMessages = room.chatMessages.slice(-80);
            }
            broadcastRoom(room);
            break;
          }

          case 'emote:send': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room) break;
            const emoji = typeof msg.emoji === 'string' ? msg.emoji.trim().slice(0, 8) : '';
            const label = typeof msg.label === 'string' ? msg.label.trim().slice(0, 24) : '';
            if (!emoji) break;
            const emote: EmoteEvent = {
              id: crypto.randomUUID(),
              senderId: conn.user.id,
              senderName: conn.user.display_name,
              emoji,
              label,
              timestamp: new Date().toISOString(),
            };
            room.chatMessages.push({
              id: crypto.randomUUID(),
              senderId: conn.user.id,
              senderName: conn.user.display_name,
              senderColor: conn.user.avatar_color,
              senderAvatar: conn.user.avatar_url ?? null,
              senderIsBot: false,
              text: `${emoji} ${label}`.trim(),
              isEmote: true,
              timestamp: emote.timestamp,
            });
            if (room.chatMessages.length > 80) {
              room.chatMessages = room.chatMessages.slice(-80);
            }
            for (const c of clients.values()) {
              if (c.roomId === room.id) {
                send(c.ws, { type: 'emote:burst', emote });
              }
            }
            broadcastRoom(room);
            break;
          }

          case 'lobby_chat:send': {
            const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 260) : '';
            if (!text) break;
            const entry: ChatMessage = {
              id: crypto.randomUUID(),
              senderId: conn.user.id,
              senderName: conn.user.display_name,
              senderColor: conn.user.avatar_color,
              senderAvatar: conn.user.avatar_url ?? null,
              senderIsBot: false,
              text,
              isEmote: Boolean(msg.isEmote),
              timestamp: new Date().toISOString(),
            };
            lobbyChatMessages.push(entry);
            if (lobbyChatMessages.length > 60) {
              lobbyChatMessages.splice(0, lobbyChatMessages.length - 60);
            }
            broadcastAll({ type: 'lobby:chat_message', message: entry });
            break;
          }

          // WebRTC Open Mic Signaling
          case 'rtc:mic_state': {
            if (!conn.roomId) break;
            const room = rooms.get(conn.roomId);
            if (!room) break;
            const p = room.players.find((pl) => pl.id === user.id);
            if (p) {
              if (typeof msg.micEnabled === 'boolean') p.micEnabled = msg.micEnabled;
              if (typeof msg.isSpeaking === 'boolean') p.isSpeaking = msg.isSpeaking;
              broadcastRoom(room);
            }
            break;
          }

          case 'rtc:offer':
          case 'rtc:answer':
          case 'rtc:ice': {
            if (!conn.roomId || !msg.targetId) break;
            const target = clients.get(String(msg.targetId));
            if (target && target.roomId === conn.roomId) {
              send(target.ws, {
                ...msg,
                fromId: user.id,
              });
            }
            break;
          }

          case 'music:request': {
            const trackId = typeof msg.trackId === 'string' ? msg.trackId.trim() : '';
            const track = musicTracks.find((t) => t.id === trackId);
            if (!track) {
              send(ws, { type: 'error', message: 'Lagu tidak ditemukan di daftar upload.' });
              break;
            }
            const userPending = musicRequestQueue.filter((r) => r.requestedById === user.id).length;
            if (userPending >= 3) {
              send(ws, { type: 'error', message: 'Maksimal 3 antrean request lagu aktif per pemain.' });
              break;
            }
            const lastReq = musicRequestQueue[musicRequestQueue.length - 1];
            if (lastReq && lastReq.trackId === track.id) {
              send(ws, { type: 'error', message: 'Lagu tersebut sudah berada di antrean terakhir.' });
              break;
            }
            musicRequestQueue.push({
              id: crypto.randomUUID(),
              trackId: track.id,
              trackTitle: track.title,
              requestedById: user.id,
              requestedByName: user.display_name,
              createdAt: new Date().toISOString(),
            });
            broadcastMusicState();
            break;
          }

          case 'music:vote_skip': {
            if (!currentTrackId || musicTracks.length === 0) break;
            if (musicSkipVotes.has(user.id)) {
              musicSkipVotes.delete(user.id);
            } else {
              musicSkipVotes.add(user.id);
            }
            if (musicSkipVotes.size >= getSkipThreshold(clients.size)) {
              advanceMusicTrack();
            } else {
              broadcastMusicState();
            }
            break;
          }

          case 'music:owner_select': {
            if (user.role !== 'owner') {
              send(ws, { type: 'error', message: 'Hanya Owner yang dapat mengganti lagu langsung.' });
              break;
            }
            const trackId = typeof msg.trackId === 'string' ? msg.trackId.trim() : undefined;
            advanceMusicTrack(trackId);
            break;
          }

          case 'music:track_ended': {
            const trackId = typeof msg.trackId === 'string' ? msg.trackId.trim() : '';
            if (trackId && trackId === currentTrackId && Date.now() - musicStartedAtMs > 1500) {
              advanceMusicTrack();
            }
            break;
          }
        }
      } catch (err) {
        console.error('WS message error:', err);
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(conn);
      clients.delete(clientId);
      musicSkipVotes.delete(clientId);
      if (musicTracks.length > 0 && currentTrackId && musicSkipVotes.size >= getSkipThreshold(clients.size)) {
        advanceMusicTrack();
      } else {
        broadcastMusicState();
      }
      notifyOwnersSync('player_disconnected');
    });
  });

  return {
    broadcastThemeUpdated: (settings: Record<string, string>) => {
      broadcastAll({ type: 'theme:updated', settings });
    },
    broadcastMusicUpdated: (tracks: MusicTrackItem[]) => {
      musicTracks = tracks;
      for (let i = musicRequestQueue.length - 1; i >= 0; i--) {
        if (!tracks.some((t) => t.id === musicRequestQueue[i].trackId)) {
          musicRequestQueue.splice(i, 1);
        }
      }
      if (tracks.length === 0) {
        currentTrackId = null;
        musicSkipVotes.clear();
      } else if (!currentTrackId || !tracks.some((t) => t.id === currentTrackId)) {
        currentTrackId = pickRandomTrackId(tracks, null);
        musicStartedAtMs = Date.now();
        musicSkipVotes.clear();
      }
      broadcastMusicState();
    },
    syncUserProfile: (updated: PublicUser) => {
      const conn = clients.get(updated.id);
      if (conn) {
        conn.user = updated;
      }
      for (const room of rooms.values()) {
        let changed = false;
        for (const p of room.players) {
          if (p.id === updated.id) {
            p.avatarUrl = updated.avatar_url ?? null;
            p.displayName = updated.display_name;
            changed = true;
          }
        }
        if (changed) {
          broadcastRoom(room);
        }
      }
      notifyOwnersSync('profile_updated');
    },
    notifyOwnersSync,
    getLiveLobbyStats: () => ({
      activeRooms: rooms.size,
      onlinePlayers: clients.size,
    }),
  };
}
