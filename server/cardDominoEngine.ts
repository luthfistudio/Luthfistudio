import {
  CangkulState,
  DominoTile,
  GapleState,
  QiuQiuHandRank,
  QiuQiuState,
  RemiCard,
  RemiSuit,
  RoomPlayer,
} from '../shared/gameTypes.ts';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDominoDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  let id = 0;
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      deck.push({ id: id++, a, b });
    }
  }
  return shuffleArray(deck);
}

// ============================================================================
// 1. GAPLE ENGINE (2 OR 4 PLAYERS)
// ============================================================================
export interface InternalGapleState extends GapleState {
  boneyard: DominoTile[];
}

export function createInitialGaple(players: RoomPlayer[], maxSlots: 2 | 4): InternalGapleState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const deck = createDominoDeck();
  const hands: Record<number, DominoTile[]> = {};
  const handCounts: Record<number, number> = {};
  const scores: Record<number, number> = {};

  let cursor = 0;
  for (const s of activeSeats) {
    hands[s] = deck.slice(cursor, cursor + 7);
    handCounts[s] = hands[s].length;
    scores[s] = 0;
    cursor += 7;
  }
  const boneyard = deck.slice(cursor);

  // Cari pemegang [6|6], atau balak tertinggi, atau kursi pertama
  let starterSeat = activeSeats[0] ?? 0;
  let bestDouble = -1;
  for (const s of activeSeats) {
    for (const t of hands[s]) {
      if (t.a === t.b && t.a > bestDouble) {
        bestDouble = t.a;
        starterSeat = s;
      }
    }
  }

  return {
    activeSeats,
    maxSlots,
    currentSeat: starterSeat,
    hands,
    handCounts,
    boneyard,
    boneyardCount: boneyard.length,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    consecutivePasses: 0,
    lastPlayedTileId: null,
    winnerSeat: null,
    winReason: null,
    scores,
    betAmount: 0,
    potAmount: 0,
    statusMessage:
      bestDouble === 6
        ? `Pemain ${starterSeat + 1} memegang [6|6] dan memulai permainan!`
        : `Giliran Pemain ${starterSeat + 1} menurunkan batu pertama!`,
  };
}

export function getGaplePlayableSides(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null
): Array<'left' | 'right'> {
  if (leftEnd === null || rightEnd === null) return ['right'];
  const sides: Array<'left' | 'right'> = [];
  if (tile.a === leftEnd || tile.b === leftEnd) sides.push('left');
  if (tile.a === rightEnd || tile.b === rightEnd) sides.push('right');
  return sides;
}

function nextGapleSeat(seats: number[], current: number): number {
  const idx = seats.indexOf(current);
  return seats[(idx + 1) % seats.length];
}

function tilePipSum(t: DominoTile): number {
  return t.a + t.b;
}

export function applyGapleAction(
  state: InternalGapleState,
  seat: number,
  action: { type?: string; tileId?: number; side?: 'left' | 'right' }
): boolean {
  if (state.winnerSeat !== null || state.currentSeat !== seat) return false;
  const hand = state.hands[seat] || [];

  if (action.type === 'play') {
    const tileIdx = hand.findIndex((t) => t.id === Number(action.tileId));
    if (tileIdx === -1) return false;
    const tile = hand[tileIdx];
    const validSides = getGaplePlayableSides(tile, state.leftEnd, state.rightEnd);
    if (validSides.length === 0) return false;

    const chosenSide: 'left' | 'right' =
      action.side && validSides.includes(action.side) ? action.side : validSides[0];

    hand.splice(tileIdx, 1);
    state.handCounts[seat] = hand.length;
    state.consecutivePasses = 0;
    state.lastPlayedTileId = tile.id;

    if (state.chain.length === 0 || state.leftEnd === null || state.rightEnd === null) {
      state.chain.push({
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble: tile.a === tile.b,
        playedBySeat: seat,
      });
      state.leftEnd = tile.a;
      state.rightEnd = tile.b;
    } else if (chosenSide === 'left') {
      const match = state.leftEnd;
      const newLeft = tile.a === match ? tile.b : tile.a;
      state.chain.unshift({
        id: tile.id,
        left: newLeft,
        right: match,
        isDouble: tile.a === tile.b,
        playedBySeat: seat,
      });
      state.leftEnd = newLeft;
    } else {
      const match = state.rightEnd;
      const newRight = tile.a === match ? tile.b : tile.a;
      state.chain.push({
        id: tile.id,
        left: match,
        right: newRight,
        isDouble: tile.a === tile.b,
        playedBySeat: seat,
      });
      state.rightEnd = newRight;
    }

    if (hand.length === 0) {
      state.winnerSeat = seat;
      state.winReason = 'gaple';
      for (const s of state.activeSeats) {
        state.scores[s] = (state.hands[s] || []).reduce((acc, t) => acc + tilePipSum(t), 0);
      }
      state.statusMessage = `GAPLE! Pemain ${seat + 1} menghabiskan seluruh batu & menang!`;
      return true;
    }

    state.currentSeat = nextGapleSeat(state.activeSeats, seat);
    state.statusMessage = `Pemain ${seat + 1} pasang [${tile.a}|${tile.b}]. Giliran Pemain ${state.currentSeat + 1}.`;
    return true;
  }

  const hasAnyPlayable = hand.some(
    (t) => getGaplePlayableSides(t, state.leftEnd, state.rightEnd).length > 0
  );
  if (hasAnyPlayable) return false;

  if (action.type === 'draw' && state.boneyard.length > 0) {
    const drawn = state.boneyard.pop()!;
    hand.push(drawn);
    state.handCounts[seat] = hand.length;
    state.boneyardCount = state.boneyard.length;
    state.consecutivePasses = 0;

    const canPlayDrawn = getGaplePlayableSides(drawn, state.leftEnd, state.rightEnd).length > 0;
    state.statusMessage = canPlayDrawn
      ? `Pemain ${seat + 1} ambil batu & langsung cocok!`
      : state.boneyard.length > 0
        ? `Pemain ${seat + 1} mengambil 1 batu dari tumpukan...`
        : `Tumpukan habis! Pemain ${seat + 1} harus Lewat.`;
    return true;
  }

  if (action.type === 'pass' && state.boneyard.length === 0) {
    state.consecutivePasses += 1;
    if (state.consecutivePasses >= state.activeSeats.length) {
      let bestSeat = state.activeSeats[0];
      let bestPips = Infinity;
      let bestCount = Infinity;
      for (const s of state.activeSeats) {
        const list = state.hands[s] || [];
        const pips = list.reduce((acc, t) => acc + tilePipSum(t), 0);
        state.scores[s] = pips;
        if (pips < bestPips || (pips === bestPips && list.length < bestCount)) {
          bestPips = pips;
          bestCount = list.length;
          bestSeat = s;
        }
      }
      state.winnerSeat = bestSeat;
      state.winReason = 'deadlock';
      state.statusMessage = `Meja terkunci (Gap)! Pemain ${bestSeat + 1} menang adu biji (${bestPips} titik)!`;
      return true;
    }

    state.currentSeat = nextGapleSeat(state.activeSeats, seat);
    state.statusMessage = `Pemain ${seat + 1} Lewat. Giliran Pemain ${state.currentSeat + 1}.`;
    return true;
  }

  return false;
}

export function pickGapleBotAction(
  state: InternalGapleState,
  seat: number
): { type: 'play'; tileId: number; side: 'left' | 'right' } | { type: 'draw' } | { type: 'pass' } {
  const hand = state.hands[seat] || [];
  if (state.chain.length === 0) {
    const sixDouble = hand.find((t) => t.a === 6 && t.b === 6);
    if (sixDouble) return { type: 'play', tileId: sixDouble.id, side: 'right' };
    const sorted = [...hand].sort((x, y) => tilePipSum(y) - tilePipSum(x));
    return { type: 'play', tileId: sorted[0].id, side: 'right' };
  }

  const moves: Array<{ tile: DominoTile; side: 'left' | 'right'; weight: number }> = [];
  for (const t of hand) {
    const sides = getGaplePlayableSides(t, state.leftEnd, state.rightEnd);
    for (const side of sides) {
      const weight = tilePipSum(t) + (t.a === t.b ? 6 : 0);
      moves.push({ tile: t, side, weight });
    }
  }
  if (moves.length > 0) {
    moves.sort((a, b) => b.weight - a.weight);
    return { type: 'play', tileId: moves[0].tile.id, side: moves[0].side };
  }
  if (state.boneyard.length > 0) return { type: 'draw' };
  return { type: 'pass' };
}

export function sanitizeGapleState(state: InternalGapleState, viewerSeat: number | null): GapleState {
  const revealAll = state.winnerSeat !== null;
  const sanitizedHands: Record<number, DominoTile[]> = {};
  for (const s of state.activeSeats) {
    const list = state.hands[s] || [];
    if (revealAll || s === viewerSeat) {
      sanitizedHands[s] = list.map((t) => ({ ...t }));
    } else {
      sanitizedHands[s] = list.map((_, idx) => ({ id: -(s * 32 + idx + 1), a: -1, b: -1 }));
    }
  }
  return {
    activeSeats: [...state.activeSeats],
    maxSlots: state.maxSlots,
    currentSeat: state.currentSeat,
    hands: sanitizedHands,
    handCounts: { ...state.handCounts },
    boneyardCount: state.boneyardCount,
    chain: state.chain.map((c) => ({ ...c })),
    leftEnd: state.leftEnd,
    rightEnd: state.rightEnd,
    consecutivePasses: state.consecutivePasses,
    lastPlayedTileId: state.lastPlayedTileId,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
    scores: { ...state.scores },
    betAmount: state.betAmount ?? 0,
    potAmount: state.potAmount ?? 0,
    statusMessage: state.statusMessage,
  };
}

// ============================================================================
// 2. DOMINO QIU QIU ENGINE (2–6 PLAYERS)
// ============================================================================
export interface InternalQiuQiuState extends QiuQiuState {
  deck: DominoTile[];
}

const QIU_ANTE = 20;
const QIU_START_CHIPS = 1000;
const QIU_MAX_ROUNDS = 5;

export function evaluateQiuQiuHand(hand: DominoTile[]): QiuQiuHandRank | null {
  if (hand.length < 2) return null;

  if (hand.length === 3) {
    let bestA = -1;
    let bestB = 0;
    let bestIdx: [number, number, number, number] = [0, 1, 2, 2];
    const pairs: Array<[number, number, number]> = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 2, 0],
    ];
    for (const [i, j, rem] of pairs) {
      const pA = (tilePipSum(hand[i]) + tilePipSum(hand[j])) % 10;
      const pB = tilePipSum(hand[rem]) % 10;
      if (pA > bestA || (pA === bestA && pB > bestB)) {
        bestA = pA;
        bestB = pB;
        bestIdx = [i, j, rem, rem];
      }
    }
    return {
      category: bestA === 9 ? 2 : 1,
      categoryLabel: bestA === 9 ? `Qiu (${bestA}·${bestB})` : `Sementara ${bestA}·${bestB}`,
      pairA: bestA,
      pairB: bestB,
      description: `Pasangan ${bestA} + kartu ke-3 (${bestB})`,
      orderedIndices: bestIdx,
    };
  }

  const splits: Array<[number, number, number, number]> = [
    [0, 1, 2, 3],
    [0, 2, 1, 3],
    [0, 3, 1, 2],
  ];

  let bestPairA = -1;
  let bestPairB = -1;
  let bestSplit: [number, number, number, number] = [0, 1, 2, 3];

  for (const [a, b, c, d] of splits) {
    const p1 = (tilePipSum(hand[a]) + tilePipSum(hand[b])) % 10;
    const p2 = (tilePipSum(hand[c]) + tilePipSum(hand[d])) % 10;
    const hi = Math.max(p1, p2);
    const lo = Math.min(p1, p2);
    if (hi > bestPairA || (hi === bestPairA && lo > bestPairB)) {
      bestPairA = hi;
      bestPairB = lo;
      bestSplit = p1 >= p2 ? [a, b, c, d] : [c, d, a, b];
    }
  }

  const totalPips = hand.reduce((acc, t) => acc + tilePipSum(t), 0);
  const allSix = hand.every((t) => tilePipSum(t) === 6);
  const allDouble = hand.every((t) => t.a === t.b);

  if (allSix) {
    return {
      category: 7,
      categoryLabel: 'ENAM DEWA!',
      pairA: bestPairA,
      pairB: bestPairB,
      description: 'Kartu Dewa (Semua kartu berjumlah 6 titik)',
      orderedIndices: bestSplit,
    };
  }
  if (allDouble) {
    return {
      category: 6,
      categoryLabel: 'BALAK / KEMBAR!',
      pairA: bestPairA,
      pairB: bestPairB,
      description: 'Keempat kartu semuanya kembar (Balak)',
      orderedIndices: bestSplit,
    };
  }
  if (totalPips >= 39) {
    return {
      category: 5,
      categoryLabel: 'MURNI BESAR!',
      pairA: bestPairA,
      pairB: bestPairB,
      description: `Total ${totalPips} titik (≥ 39)`,
      orderedIndices: bestSplit,
    };
  }
  if (totalPips <= 9) {
    return {
      category: 4,
      categoryLabel: 'MURNI KECIL!',
      pairA: bestPairA,
      pairB: bestPairB,
      description: `Total hanya ${totalPips} titik (≤ 9)`,
      orderedIndices: bestSplit,
    };
  }
  if (bestPairA === 9 && bestPairB === 9) {
    return {
      category: 3,
      categoryLabel: 'QIU QIU (9·9)!',
      pairA: 9,
      pairB: 9,
      description: 'Kombinasi sempurna 9 - 9!',
      orderedIndices: bestSplit,
    };
  }
  if (bestPairA === 9) {
    return {
      category: 2,
      categoryLabel: `Qiu ${bestPairA}·${bestPairB}`,
      pairA: bestPairA,
      pairB: bestPairB,
      description: `Nilai Qiu 9 dan ${bestPairB}`,
      orderedIndices: bestSplit,
    };
  }
  return {
    category: 1,
    categoryLabel: `Nilai ${bestPairA}·${bestPairB}`,
    pairA: bestPairA,
    pairB: bestPairB,
    description: `Pasangan ${bestPairA} dan ${bestPairB}`,
    orderedIndices: bestSplit,
  };
}

function compareQiuQiuHands(a: DominoTile[], b: DominoTile[]): number {
  const ea = evaluateQiuQiuHand(a)!;
  const eb = evaluateQiuQiuHand(b)!;
  if (ea.category !== eb.category) return ea.category - eb.category;
  if (ea.pairA !== eb.pairA) return ea.pairA - eb.pairA;
  if (ea.pairB !== eb.pairB) return ea.pairB - eb.pairB;
  const maxDoubleA = Math.max(-1, ...a.filter((t) => t.a === t.b).map((t) => t.a));
  const maxDoubleB = Math.max(-1, ...b.filter((t) => t.a === t.b).map((t) => t.a));
  if (maxDoubleA !== maxDoubleB) return maxDoubleA - maxDoubleB;
  const maxPipA = Math.max(...a.map((t) => t.b * 7 + t.a));
  const maxPipB = Math.max(...b.map((t) => t.b * 7 + t.a));
  return maxPipA - maxPipB;
}

export function createInitialQiuQiu(
  players: RoomPlayer[],
  roundNumber = 1,
  prevChips?: Record<number, number>,
  prevDealerSeat?: number
): InternalQiuQiuState {
  const allSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const chipsMap: Record<number, number> = {};
  for (const s of allSeats) {
    chipsMap[s] = prevChips ? (prevChips[s] ?? 0) : QIU_START_CHIPS;
  }

  const eligibleSeats = allSeats.filter((s) => chipsMap[s] > 0);
  const dealerIdx =
    prevDealerSeat !== undefined ? (eligibleSeats.indexOf(prevDealerSeat) + 1) % eligibleSeats.length : 0;
  const dealerSeat = eligibleSeats[dealerIdx] ?? eligibleSeats[0] ?? 0;

  const deck = createDominoDeck();
  let cursor = 0;
  let pot = 0;

  const qPlayers = eligibleSeats.map((seat) => {
    const ante = Math.min(QIU_ANTE, chipsMap[seat]);
    chipsMap[seat] -= ante;
    pot += ante;
    const hand = deck.slice(cursor, cursor + 3);
    cursor += 3;
    return {
      seat,
      chips: chipsMap[seat],
      roundBet: 0,
      folded: false,
      allIn: chipsMap[seat] === 0,
      actedThisPhase: false,
      hand,
      handCount: hand.length,
      evalResult: null,
    };
  });

  const firstSeat =
    eligibleSeats.length > 1
      ? eligibleSeats[(eligibleSeats.indexOf(dealerSeat) + 1) % eligibleSeats.length]
      : eligibleSeats[0] ?? 0;

  return {
    activeSeats: eligibleSeats,
    roundNumber,
    maxRounds: QIU_MAX_ROUNDS,
    phase: 'bet_3',
    dealerSeat,
    currentSeat: firstSeat,
    pot,
    currentBet: 0,
    minRaise: 40,
    players: qPlayers,
    deck: deck.slice(cursor),
    roundWinnerSeats: [],
    winnerSeat: null,
    betAmount: 0,
    potAmount: 0,
    statusMessage: `Ronde ${roundNumber}/${QIU_MAX_ROUNDS} (3 Kartu): Giliran Pemain ${firstSeat + 1} menentukan taruhan.`,
  };
}

function findNextQiuSeat(state: InternalQiuQiuState, fromSeat: number): number | null {
  const seats = state.players.map((p) => p.seat);
  const startIdx = seats.indexOf(fromSeat);
  for (let offset = 1; offset <= seats.length; offset++) {
    const candidate = state.players[(startIdx + offset) % seats.length];
    if (!candidate.folded && !candidate.allIn) {
      return candidate.seat;
    }
  }
  return null;
}

function finalizeQiuShowdown(state: InternalQiuQiuState) {
  const contenders = state.players.filter((p) => !p.folded);
  for (const p of contenders) {
    p.evalResult = evaluateQiuQiuHand(p.hand);
  }

  let bestGroup = [contenders[0]];
  for (let i = 1; i < contenders.length; i++) {
    const cmp = compareQiuQiuHands(contenders[i].hand, bestGroup[0].hand);
    if (cmp > 0) bestGroup = [contenders[i]];
    else if (cmp === 0) bestGroup.push(contenders[i]);
  }

  const share = Math.floor(state.pot / bestGroup.length);
  const rem = state.pot - share * bestGroup.length;
  bestGroup.forEach((w, idx) => {
    w.chips += share + (idx === 0 ? rem : 0);
  });

  state.roundWinnerSeats = bestGroup.map((w) => w.seat);
  const richLeft = state.players.filter((p) => p.chips > 0);
  const winNames = bestGroup.map((w) => `Pemain ${w.seat + 1}`).join(' & ');
  const label = bestGroup[0].evalResult?.categoryLabel || '';

  if (state.roundNumber >= state.maxRounds || richLeft.length <= 1) {
    state.phase = 'finished';
    const overall = [...state.players].sort((a, b) => b.chips - a.chips)[0];
    state.winnerSeat = overall.seat;
    state.statusMessage = `QIU QIU SELESAI! Juara: Pemain ${overall.seat + 1} (${overall.chips.toLocaleString('id-ID')} koin)!`;
  } else {
    state.phase = 'showdown';
    state.statusMessage = `${winNames} menang pot ${state.pot} koin (${label})!`;
  }
}

export function applyQiuQiuAction(
  state: InternalQiuQiuState,
  seat: number,
  action: { type?: string; raiseAmount?: number },
  allRoomPlayers: RoomPlayer[]
): boolean {
  if (action.type === 'next_round' && state.phase === 'showdown' && state.winnerSeat === null) {
    const chipMap: Record<number, number> = {};
    for (const p of state.players) chipMap[p.seat] = p.chips;
    const prevBet = state.betAmount ?? 0;
    const prevPot = state.potAmount ?? 0;
    const nextState = createInitialQiuQiu(allRoomPlayers, state.roundNumber + 1, chipMap, state.dealerSeat);
    nextState.betAmount = prevBet;
    nextState.potAmount = prevPot;
    Object.assign(state, nextState);
    return true;
  }

  if (state.phase !== 'bet_3' && state.phase !== 'bet_4') return false;
  if (state.currentSeat !== seat) return false;
  const player = state.players.find((p) => p.seat === seat);
  if (!player || player.folded || player.allIn) return false;

  if (action.type === 'fold') {
    player.folded = true;
    player.actedThisPhase = true;
    state.statusMessage = `Pemain ${seat + 1} menutup kartu (Fold).`;
  } else if (action.type === 'check_call') {
    const needed = Math.max(0, state.currentBet - player.roundBet);
    const pay = Math.min(needed, player.chips);
    player.chips -= pay;
    player.roundBet += pay;
    state.pot += pay;
    if (player.chips === 0) player.allIn = true;
    player.actedThisPhase = true;
    state.statusMessage =
      pay === 0
        ? `Pemain ${seat + 1} Cek.`
        : `Pemain ${seat + 1} Ikut (+${pay} koin).`;
  } else if (action.type === 'raise') {
    const raiseDelta = Math.max(state.minRaise, Math.min(200, Number(action.raiseAmount || state.minRaise)));
    const targetBet = state.currentBet + raiseDelta;
    const needed = Math.max(0, targetBet - player.roundBet);
    const pay = Math.min(needed, player.chips);
    if (pay <= 0) return false;

    player.chips -= pay;
    player.roundBet += pay;
    state.pot += pay;
    if (player.chips === 0) player.allIn = true;
    if (player.roundBet > state.currentBet) {
      state.currentBet = player.roundBet;
      for (const other of state.players) {
        if (other.seat !== seat && !other.folded && !other.allIn) {
          other.actedThisPhase = false;
        }
      }
    }
    player.actedThisPhase = true;
    state.statusMessage = `Pemain ${seat + 1} Naik taruhan menjadi ${state.currentBet} koin!`;
  } else if (action.type === 'all_in') {
    const pay = player.chips;
    if (pay <= 0) return false;
    player.chips = 0;
    player.roundBet += pay;
    state.pot += pay;
    player.allIn = true;
    if (player.roundBet > state.currentBet) {
      state.currentBet = player.roundBet;
      for (const other of state.players) {
        if (other.seat !== seat && !other.folded && !other.allIn) {
          other.actedThisPhase = false;
        }
      }
    }
    player.actedThisPhase = true;
    state.statusMessage = `Pemain ${seat + 1} ALL-IN (${player.roundBet} koin)!`;
  } else {
    return false;
  }

  // Cek apakah tersisa 1 pemain aktif
  const remaining = state.players.filter((p) => !p.folded);
  if (remaining.length === 1) {
    const survivor = remaining[0];
    survivor.chips += state.pot;
    state.roundWinnerSeats = [survivor.seat];
    const richLeft = state.players.filter((p) => p.chips > 0);
    if (state.roundNumber >= state.maxRounds || richLeft.length <= 1) {
      state.phase = 'finished';
      const overall = [...state.players].sort((a, b) => b.chips - a.chips)[0];
      state.winnerSeat = overall.seat;
      state.statusMessage = `Pemain ${survivor.seat + 1} menang pot! Juara akhir: Pemain ${overall.seat + 1}.`;
    } else {
      state.phase = 'showdown';
      state.statusMessage = `Semua lawan Fold — Pemain ${survivor.seat + 1} meraih pot ${state.pot} koin!`;
    }
    return true;
  }

  const pendingPlayers = remaining.filter((p) => !p.allIn && (!p.actedThisPhase || p.roundBet < state.currentBet));
  if (pendingPlayers.length === 0) {
    if (state.phase === 'bet_3') {
      state.phase = 'bet_4';
      state.currentBet = 0;
      for (const p of state.players) {
        p.roundBet = 0;
        p.actedThisPhase = false;
        if (!p.folded && state.deck.length > 0) {
          p.hand.push(state.deck.pop()!);
          p.handCount = p.hand.length;
        }
      }
      const nextSeat = findNextQiuSeat(state, state.dealerSeat);
      if (nextSeat === null) {
        finalizeQiuShowdown(state);
      } else {
        state.currentSeat = nextSeat;
        state.statusMessage = `Kartu ke-4 dibagikan! Giliran Pemain ${nextSeat + 1}.`;
      }
      return true;
    }

    finalizeQiuShowdown(state);
    return true;
  }

  const nextSeat = findNextQiuSeat(state, seat);
  if (nextSeat === null) {
    if (state.phase === 'bet_3') {
      state.phase = 'bet_4';
      for (const p of state.players) {
        if (!p.folded && state.deck.length > 0) {
          p.hand.push(state.deck.pop()!);
          p.handCount = p.hand.length;
        }
      }
    }
    finalizeQiuShowdown(state);
  } else {
    state.currentSeat = nextSeat;
  }
  return true;
}

export function pickQiuQiuBotAction(
  state: InternalQiuQiuState,
  seat: number
): { type: 'check_call' | 'raise' | 'fold' | 'next_round'; raiseAmount?: number } {
  if (state.phase === 'showdown') return { type: 'next_round' };
  const player = state.players.find((p) => p.seat === seat);
  if (!player) return { type: 'check_call' };

  const evalRes = evaluateQiuQiuHand(player.hand);
  const toCall = Math.max(0, state.currentBet - player.roundBet);
  const isStrong = Boolean(evalRes && (evalRes.category >= 3 || evalRes.pairA === 9 || evalRes.pairA === 8));

  if (toCall === 0) {
    if (isStrong && player.chips >= state.minRaise && Math.random() < 0.55) {
      return { type: 'raise', raiseAmount: state.minRaise };
    }
    return { type: 'check_call' };
  }

  if (toCall > player.chips * 0.45 && !isStrong && evalRes && evalRes.pairA < 6) {
    return { type: 'fold' };
  }
  if (isStrong && player.chips > toCall + state.minRaise && Math.random() < 0.35) {
    return { type: 'raise', raiseAmount: state.minRaise };
  }
  return { type: 'check_call' };
}

export function sanitizeQiuQiuState(state: InternalQiuQiuState, viewerSeat: number | null): QiuQiuState {
  const revealAll = state.phase === 'showdown' || state.phase === 'finished' || state.winnerSeat !== null;
  return {
    activeSeats: [...state.activeSeats],
    roundNumber: state.roundNumber,
    maxRounds: state.maxRounds,
    phase: state.phase,
    dealerSeat: state.dealerSeat,
    currentSeat: state.currentSeat,
    pot: state.pot,
    currentBet: state.currentBet,
    minRaise: state.minRaise,
    players: state.players.map((p) => {
      const canSee = revealAll || p.seat === viewerSeat;
      return {
        seat: p.seat,
        chips: p.chips,
        roundBet: p.roundBet,
        folded: p.folded,
        allIn: p.allIn,
        actedThisPhase: p.actedThisPhase,
        handCount: p.hand.length,
        hand: canSee
          ? p.hand.map((t) => ({ ...t }))
          : p.hand.map((_, idx) => ({ id: -(p.seat * 10 + idx + 1), a: -1, b: -1 })),
        evalResult: canSee ? evaluateQiuQiuHand(p.hand) : null,
      };
    }),
    roundWinnerSeats: [...state.roundWinnerSeats],
    winnerSeat: state.winnerSeat,
    betAmount: state.betAmount ?? 0,
    potAmount: state.potAmount ?? 0,
    statusMessage: state.statusMessage,
  };
}

// ============================================================================
// 3. KARTU REMI CANGKUL ENGINE (UP TO 8 PLAYERS)
// ============================================================================
export interface InternalCangkulState extends CangkulState {
  drawPile: RemiCard[];
}

const SUIT_ORDER: Record<RemiSuit, number> = { S: 0, H: 1, D: 2, C: 3 };
const SUIT_LABELS: Record<RemiSuit, string> = { S: '♠ Sekop', H: '♥ Hati', D: '♦ Wajik', C: '♣ Keriting' };

function sortRemiHand(cards: RemiCard[]): RemiCard[] {
  return [...cards].sort((a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || a.rank - b.rank);
}

export function createRemiDeck(): RemiCard[] {
  const suits: RemiSuit[] = ['S', 'H', 'D', 'C'];
  const deck: RemiCard[] = [];
  for (const suit of suits) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return shuffleArray(deck);
}

export function createInitialCangkul(players: RoomPlayer[], maxSlots = 8): InternalCangkulState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const deck = createRemiDeck();
  const cardsPerPlayer = activeSeats.length >= 7 ? 5 : 7;

  const hands: Record<number, RemiCard[]> = {};
  const handCounts: Record<number, number> = {};
  let cursor = 0;

  for (const s of activeSeats) {
    hands[s] = sortRemiHand(deck.slice(cursor, cursor + cardsPerPlayer));
    handCounts[s] = hands[s].length;
    cursor += cardsPerPlayer;
  }

  const drawPile = deck.slice(cursor);
  const firstSeat = activeSeats[0] ?? 0;

  return {
    activeSeats,
    maxSlots,
    hands,
    handCounts,
    drawPile,
    drawPileCount: drawPile.length,
    discardCount: 0,
    trickLeadSeat: firstSeat,
    currentSeat: firstSeat,
    leadSuit: null,
    trickCards: [],
    playedHistory: [],
    passedSeatsInTrick: [],
    lastTrickWinnerSeat: null,
    trickNumber: 1,
    winnerSeat: null,
    betAmount: 0,
    potAmount: 0,
    statusMessage: `Putaran 1: Pemain ${firstSeat + 1} membuka kartu di meja!`,
  };
}

function findNextCangkulSeat(state: InternalCangkulState, current: number): number | null {
  const playedSet = new Set(state.trickCards.map((tc) => tc.seat));
  const passedSet = new Set(state.passedSeatsInTrick);
  const idx = state.activeSeats.indexOf(current);
  for (let offset = 1; offset <= state.activeSeats.length; offset++) {
    const candidate = state.activeSeats[(idx + offset) % state.activeSeats.length];
    if (!playedSet.has(candidate) && !passedSet.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

function advanceOrResolveTrick(state: InternalCangkulState, actorSeat: number) {
  const nextSeat = findNextCangkulSeat(state, actorSeat);
  if (nextSeat !== null) {
    state.currentSeat = nextSeat;
    return;
  }

  // Selesaikan trik: kartu dengan rank tertinggi pada leadSuit menang trik
  const winningEntry = state.trickCards.reduce((best, item) =>
    item.card.rank > best.card.rank ? item : best
  );
  state.discardCount += state.trickCards.length;
  state.lastTrickWinnerSeat = winningEntry.seat;
  state.trickLeadSeat = winningEntry.seat;
  state.currentSeat = winningEntry.seat;
  state.trickCards = [];
  state.passedSeatsInTrick = [];
  state.leadSuit = null;
  state.trickNumber += 1;
  state.statusMessage = `Pemain ${winningEntry.seat + 1} menang putaran & melempar kartu pembuka baru!`;
}

export function applyCangkulAction(
  state: InternalCangkulState,
  seat: number,
  action: { type?: string; cardId?: string }
): boolean {
  if (state.winnerSeat !== null || state.currentSeat !== seat) return false;
  const hand = state.hands[seat] || [];

  if (action.type === 'play') {
    const cardIdx = hand.findIndex((c) => c.id === String(action.cardId));
    if (cardIdx === -1) return false;
    const card = hand[cardIdx];

    if (state.leadSuit !== null && card.suit !== state.leadSuit) {
      return false;
    }

    hand.splice(cardIdx, 1);
    state.handCounts[seat] = hand.length;
    if (state.leadSuit === null) {
      state.leadSuit = card.suit;
    }
    state.trickCards.push({ seat, card });
    state.playedHistory.push({ seat, card });

    if (hand.length === 0) {
      state.winnerSeat = seat;
      state.statusMessage = `CANGKUL SELESAI! Pemain ${seat + 1} menghabiskan seluruh kartu & menang!`;
      return true;
    }

    state.statusMessage = `Pemain ${seat + 1} menurunkan kartu (${SUIT_LABELS[card.suit]}).`;
    advanceOrResolveTrick(state, seat);
    return true;
  }

  const hasLeadSuit = state.leadSuit !== null && hand.some((c) => c.suit === state.leadSuit);
  if (hasLeadSuit || state.leadSuit === null) return false;

  if (action.type === 'draw' && state.drawPile.length > 0) {
    const drawn = state.drawPile.pop()!;
    state.hands[seat] = sortRemiHand([...hand, drawn]);
    state.handCounts[seat] = state.hands[seat].length;
    state.drawPileCount = state.drawPile.length;

    if (drawn.suit === state.leadSuit) {
      state.statusMessage = `Pemain ${seat + 1} mencangkul & langsung dapat kartu ${SUIT_LABELS[drawn.suit]}!`;
      return true;
    }

    if (state.drawPile.length === 0) {
      state.passedSeatsInTrick.push(seat);
      state.statusMessage = `Tumpukan cangkul habis — Pemain ${seat + 1} Lewat putaran ini.`;
      advanceOrResolveTrick(state, seat);
      return true;
    }

    state.statusMessage = `Pemain ${seat + 1} mencangkul 1 kartu (belum cocok ${SUIT_LABELS[state.leadSuit]}).`;
    return true;
  }

  if (action.type === 'pass' && state.drawPile.length === 0) {
    state.passedSeatsInTrick.push(seat);
    state.statusMessage = `Pemain ${seat + 1} Lewat (tumpukan cangkul habis).`;
    advanceOrResolveTrick(state, seat);
    return true;
  }

  return false;
}

export function pickCangkulBotAction(
  state: InternalCangkulState,
  seat: number
): { type: 'play'; cardId: string } | { type: 'draw' } | { type: 'pass' } {
  const hand = state.hands[seat] || [];
  if (state.leadSuit === null) {
    const suitCounts: Record<RemiSuit, number> = { S: 0, H: 0, D: 0, C: 0 };
    hand.forEach((c) => suitCounts[c.suit]++);
    const sorted = [...hand].sort(
      (a, b) => suitCounts[b.suit] - suitCounts[a.suit] || a.rank - b.rank
    );
    return { type: 'play', cardId: sorted[0].id };
  }

  const matching = hand.filter((c) => c.suit === state.leadSuit).sort((a, b) => a.rank - b.rank);
  if (matching.length > 0) {
    const maxOnTable = Math.max(0, ...state.trickCards.map((tc) => tc.card.rank));
    const beating = matching.find((c) => c.rank > maxOnTable);
    return { type: 'play', cardId: (beating || matching[0]).id };
  }

  if (state.drawPile.length > 0) return { type: 'draw' };
  return { type: 'pass' };
}

export function sanitizeCangkulState(state: InternalCangkulState, viewerSeat: number | null): CangkulState {
  const revealAll = state.winnerSeat !== null;
  const sanitizedHands: Record<number, RemiCard[]> = {};
  for (const s of state.activeSeats) {
    const list = state.hands[s] || [];
    if (revealAll || s === viewerSeat) {
      sanitizedHands[s] = list.map((c) => ({ ...c }));
    } else {
      sanitizedHands[s] = list.map((_, idx) => ({ id: `hidden-${s}-${idx}`, suit: 'S', rank: 0 }));
    }
  }
  return {
    activeSeats: [...state.activeSeats],
    maxSlots: state.maxSlots,
    hands: sanitizedHands,
    handCounts: { ...state.handCounts },
    drawPileCount: state.drawPileCount,
    discardCount: state.discardCount,
    trickLeadSeat: state.trickLeadSeat,
    currentSeat: state.currentSeat,
    leadSuit: state.leadSuit,
    trickCards: state.trickCards.map((tc) => ({ seat: tc.seat, card: { ...tc.card } })),
    playedHistory: state.playedHistory.map((tc) => ({ seat: tc.seat, card: { ...tc.card } })),
    passedSeatsInTrick: [...state.passedSeatsInTrick],
    lastTrickWinnerSeat: state.lastTrickWinnerSeat,
    trickNumber: state.trickNumber,
    winnerSeat: state.winnerSeat,
    betAmount: state.betAmount ?? 0,
    potAmount: state.potAmount ?? 0,
    statusMessage: state.statusMessage,
  };
}
