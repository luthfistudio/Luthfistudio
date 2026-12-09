import { Chess, Square } from 'chess.js';
import { GameType, LudoState, MonopolyState, MONOPOLY_TILES, PoolState } from '../../shared/gameTypes';

export interface GameGuideSpec {
  title: string;
  rules: string[];
}

/**
 * Aturan singkat maksimal 5 poin untuk tombol "Cara Main" dan tutorial awal.
 */
export const GAME_GUIDES: Record<GameType, GameGuideSpec> = {
  chess: {
    title: 'Cara Main Catur 3D (2 Pemain)',
    rules: [
      'Sentuh bidak milik Anda (Putih atau Hitam) untuk melihat petak sah berwarna hijau.',
      'Sentuh petak hijau untuk langsung melangkah atau memakan bidak lawan.',
      'Aktifkan Mode Mudah jika ingin melihat saran langkah dan sorotan bidak aktif.',
      'Gunakan tombol Zoom +/- atau ubah kamera 3D / Tampak Atas di kanan atas.',
      'Menangkan permainan dengan membuat Raja lawan Skakmat.',
    ],
  },
  pool: {
    title: 'Cara Main 8 / 9 Ball & Turnamen Pool',
    rules: [
      'Geser garis pengarah di meja untuk membidik bola, atur tenaga di kiri, lalu tekan TEMBAK.',
      'Mode 8 Ball (2 Pemain): masukkan kelompok bola Anda (Solid 1–7 / Stripe 9–15) lalu bola 8.',
      'Mode 9 Ball (2 Pemain): selalu wajib mengenai bola angka terkecil dulu; masukkan bola 9 menang!',
      'Mode Turnamen (4 Pemain): sistem gugur Semifinal 1, Semifinal 2, hingga Final Juara.',
      'Aktifkan Mode Mudah untuk sorotan otomatis bola target terbaik dan arah lubangnya.',
    ],
  },
  ludo: {
    title: 'Cara Main Ludo 3D (2, 3, atau 4 Pemain)',
    rules: [
      'Tekan tombol LEMPAR DADU di bagian bawah saat giliran Anda.',
      'Angka 6 memungkinkan Anda mengeluarkan pion baru dari markas dan melempar lagi.',
      'Sentuh pion yang menyala (atau tekan tombol Pion #1–#4) untuk menjalankannya.',
      'Menangkap pion lawan di petak biasa mengembalikannya ke markas dan memberi lemparan bonus.',
      'Pemain pertama yang memasukkan keempat pion ke tengah menang.',
    ],
  },
  monopoly: {
    title: 'Cara Main Monopoly 3D',
    rules: [
      'Tekan LEMPAR 2 DADU di bawah tengah untuk memajukan pion Anda.',
      'Jika berhenti di tanah kosong, pilih Beli Properti atau Lewati.',
      'Pemain lain yang berhenti di properti Anda wajib membayar sewa.',
      'Bangun rumah di properti milik Anda untuk menaikkan tarif sewa.',
      'Setelah selesai aksi, tekan AKHIRI GILIRAN.',
    ],
  },
  snakes: {
    title: 'Cara Main Ular Tangga 3D (2, 3, atau 4 Pemain)',
    rules: [
      'Tekan LEMPAR DADU di bawah layar saat giliran Anda.',
      'Pion Anda akan berjalan otomatis dari petak 1 menuju petak 100.',
      'Berhenti di dasar Tangga membuat pion langsung naik ke petak lebih tinggi.',
      'Berhenti di kepala Ular membuat pion turun ke ujung ekor ular.',
      'Dapat angka 6 memberi bonus lempar lagi; pemain pertama di petak 100 menang!',
    ],
  },
  gaple: {
    title: 'Cara Main Gaple Domino (2 / 4 Pemain)',
    rules: [
      'Pemegang batu [6|6] atau balak tertinggi menurunkan batu pertama.',
      'Cocokkan angka ujung kiri atau ujung kanan rantai dengan batu di tangan Anda.',
      'Jika batu cocok di kedua sisi, pilih tombol Pasang ke Kiri atau Pasang ke Kanan.',
      'Mode 2 Pemain memiliki tumpukan ambil batu; mode 4 Pemain langsung Lewat jika buntu.',
      'Pemain pertama yang menghabiskan batu menang (Gaple), atau total titik terkecil saat macet!',
    ],
  },
  qiuqiu: {
    title: 'Cara Main Domino Qiu Qiu (99)',
    rules: [
      'Setiap pemain mendapat 3 kartu awal, lalu menentukan Cek, Ikut, Naik, All-In, atau Fold.',
      'Setelah taruhan tahap 1 selesai, kartu ke-4 dibagikan lalu lanjut taruhan tahap 2.',
      'Empat kartu dibagi otomatis menjadi 2 pasang terbaik (nilai diambil digit satuan, maks 9).',
      'Kombinasi spesial tertinggi: Enam Dewa > Balak > Murni Besar > Murni Kecil > QiuQiu (9·9).',
      'Pertandingan berlangsung hingga 5 ronde; pemilik koin terbanyak keluar sebagai Juara!',
    ],
  },
  cangkul: {
    title: 'Cara Main Kartu Remi Cangkul (Hingga 8 Pemain)',
    rules: [
      'Pemain pembuka bebas melempar kartu jenis apa saja (♠ Sekop, ♥ Hati, ♦ Wajik, ♣ Keriting).',
      'Pemain berikutnya wajib menurunkan kartu dengan jenis gambar yang sama.',
      'Jika tidak punya jenis wajib, tekan Cangkul Kartu sampai mendapat jenis yang cocok.',
      'Kartu dengan angka tertinggi pada putaran tersebut menang dan membuka putaran baru.',
      'Pemain pertama yang menghabiskan seluruh kartu di tangan menang!',
    ],
  },
  sambungkata: {
    title: 'Cara Main Sambung Kata (2, 3, atau 4 Pemain)',
    rules: [
      'Lihat huruf terakhir dari kata yang sedang aktif di tengah layar.',
      'Ketik satu kata bahasa Indonesia yang diawali huruf terakhir tersebut lalu tekan Kirim.',
      'Kata minimal 3 huruf dan tidak boleh mengulang kata yang sudah terpakai.',
      'Setiap pemain memiliki 3 nyawa; menekan Lewat akan mengurangi 1 nyawa.',
      'Pemain dengan poin tertinggi atau bertahan paling akhir keluar sebagai pemenang!',
    ],
  },
  tebakkata: {
    title: 'Cara Main Tebak Kata (2, 3, atau 4 Pemain)',
    rules: [
      'Baca kategori dan petunjuk soal di bagian atas papan permainan.',
      'Pilih huruf A–Z di layar atau langsung ketik kata jawaban utuh bila sudah yakin.',
      'Tebakan huruf benar memberi poin dan melanjutkan giliran Anda.',
      'Jika salah menebak, giliran berpindah ke pemain berikutnya (maksimal 7 kesalahan per ronde).',
      'Total poin terbanyak setelah 5 ronde menjadi juara Tebak Kata!',
    ],
  },
  tts: {
    title: 'Cara Main Teka-Teki Silang / TTS (2–4 Pemain)',
    rules: [
      'Pilih kotak di papan silang atau ketuk daftar soal Mendatar / Menurun.',
      'Baca petunjuk soal beserta jumlah kotaknya, lalu ketik jawaban dan tekan Jawab.',
      'Jawaban benar langsung mengisi kotak papan, menambah poin, dan memberi kesempatan lanjut.',
      'Gunakan tombol Hint di menu bila ingin membuka 1 huruf bantuan.',
      'Setelah semua kotak TTS terisi, pemain dengan skor tertinggi menang!',
    ],
  },
};

/**
 * Mencari saran langkah terbaik sederhana untuk Mode Mudah / tombol Hint di Catur.
 */
export function getChessHintMove(fen: string): { from: string; to: string; reason: string } | null {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) return null;

    const pieceValue: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    let best = moves[0];
    let bestScore = -999;

    for (const m of moves) {
      let score = 0;
      if (m.captured) {
        score += 10 + (pieceValue[m.captured] || 1) * 4 - (pieceValue[m.piece] || 1);
      }
      if (m.san.includes('#')) score += 1000;
      else if (m.san.includes('+')) score += 6;
      if (['d4', 'd5', 'e4', 'e5'].includes(m.to)) score += 2;
      if (m.flags.includes('k') || m.flags.includes('q')) score += 4;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }

    const reason = best.captured
      ? 'Makan bidak lawan'
      : best.san.includes('+')
        ? 'Berikan Skak ke Raja lawan'
        : 'Posisi strategis';
    return { from: best.from, to: best.to, reason };
  } catch {
    return null;
  }
}

/**
 * Mengambil semua petak asal bidak yang memiliki minimal 1 langkah sah.
 */
export function getMovableChessSquares(fen: string): Set<string> {
  const result = new Set<string>();
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    for (const m of moves) {
      result.add(m.from);
    }
  } catch {
    // abaikan fen tidak valid
  }
  return result;
}

/**
 * Menghitung sudut tembak saran untuk Mode Mudah / Hint di 8 Ball Pool.
 */
export function getPoolHintShot(poolState: PoolState, seat: number): { angle: number; ballId: number } | null {
  const cue = poolState.balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return null;

  const group = poolState.seatGroups[seat];
  let candidates = poolState.balls.filter((b) => !b.pocketed && b.id !== 0);

  if (poolState.mode === '9ball') {
    const nineTargets = poolState.balls.filter((b) => b.id >= 1 && b.id <= 9 && !b.pocketed);
    if (nineTargets.length > 0) {
      const lowest = nineTargets.reduce((min, b) => (b.id < min.id ? b : min), nineTargets[0]);
      candidates = [lowest];
    }
  } else {
    const remainingTargets = poolState.balls.filter((b) => {
      if (b.id === 0 || b.pocketed) return false;
      if (!group) return b.id !== 8;
      if (group === 'solids') return b.id >= 1 && b.id <= 7;
      return b.id >= 9 && b.id <= 15;
    });
    if (remainingTargets.length > 0) {
      candidates = remainingTargets;
    }
  }

  if (candidates.length === 0) return null;

  const pockets: Array<[number, number]> = [
    [-1.105, -0.545],
    [0, -0.565],
    [1.105, -0.545],
    [-1.105, 0.545],
    [0, 0.565],
    [1.105, 0.545],
  ];

  let bestBall = candidates[0];
  let bestDist = Infinity;
  for (const b of candidates) {
    for (const [px, pz] of pockets) {
      const d = Math.hypot(px - b.x, pz - b.z) + Math.hypot(b.x - cue.x, b.z - cue.z) * 0.5;
      if (d < bestDist) {
        bestDist = d;
        bestBall = b;
      }
    }
  }

  return {
    angle: Math.atan2(bestBall.z - cue.z, bestBall.x - cue.x),
    ballId: bestBall.id,
  };
}

/**
 * Memilih ID pion Ludo terbaik sebagai saran untuk Mode Mudah / Hint.
 */
export function getLudoHintToken(ludoState: LudoState): number | null {
  if (!ludoState.hasRolled || ludoState.validTokenIds.length === 0) return null;
  const tokens = ludoState.tokens[ludoState.currentSeat] || [];
  let bestId = ludoState.validTokenIds[0];
  let bestStep = -99;
  for (const tid of ludoState.validTokenIds) {
    const tk = tokens.find((t) => t.id === tid);
    const step = tk ? tk.step : -1;
    // Prioritaskan pion yang paling dekat finish atau baru keluar saat dadu 6
    const score = step < 0 ? 15 : step + (step + (ludoState.diceValue || 0) === 56 ? 100 : 0);
    if (score > bestStep) {
      bestStep = score;
      bestId = tid;
    }
  }
  return bestId;
}

/**
 * Memberikan saran singkat keputusan Monopoly untuk Mode Mudah / Hint.
 */
export function getMonopolyHintText(state: MonopolyState, mySeat: number | null): string | null {
  if (mySeat === null || state.currentSeat !== mySeat) return null;
  const me = state.players.find((p) => p.seat === mySeat);
  if (!me) return null;

  if (!state.hasRolled) {
    return me.inJail && me.cash >= 150
      ? 'Saran: Bayar denda $50 agar langsung bebas & jalan.'
      : 'Saran: Tekan LEMPAR 2 DADU di bawah tengah.';
  }
  if (state.awaitingBuyTile !== null) {
    const tile = MONOPOLY_TILES[state.awaitingBuyTile];
    if (tile?.price && me.cash - tile.price >= 120) {
      return `Saran: Beli ${tile.name} ($${tile.price}) — sisa uang masih aman.`;
    }
    return `Saran: Pertimbangkan Lewati jika ingin menjaga cadangan uang.`;
  }
  return 'Saran: Bangun rumah jika tersedia atau tekan Akhiri Giliran.';
}
