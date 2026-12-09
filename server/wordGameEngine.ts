import type {
  RoomPlayer,
  SambungKataState,
  TebakKataState,
  TtsClueItem,
  TtsState,
} from '../shared/gameTypes.ts';

// ============================================================================
// KAMUS KATA BAHASA INDONESIA UNTUK SAMBUNG KATA & SARAN BOT/HINT
// ============================================================================
export const SAMBUNG_KATA_DICT: string[] = [
  // A
  'abadi', 'abang', 'abu', 'acara', 'adat', 'adik', 'adil', 'aduk', 'agama', 'agar',
  'agen', 'agung', 'ahli', 'air', 'ajak', 'ajar', 'akal', 'akan', 'akar', 'akhir',
  'akrab', 'aksi', 'aktif', 'aku', 'akun', 'alam', 'alami', 'alamat', 'alang', 'alasan',
  'alat', 'alir', 'aliran', 'alis', 'almari', 'alpa', 'alum', 'alun', 'alur', 'amal',
  'aman', 'amanah', 'amarah', 'amat', 'ambil', 'ambisi', 'amis', 'ampas', 'ampuh', 'ampun',
  'anak', 'ancam', 'anda', 'andal', 'aneh', 'angan', 'anggap', 'anggur', 'angin', 'angka',
  'angkat', 'angkuh', 'angon', 'angsa', 'angsur', 'aniaya', 'anjing', 'anjur', 'antar', 'anteng',
  'antre', 'antri', 'anugerah', 'anyam', 'anyar', 'apa', 'apabila', 'apak', 'apalagi', 'aparat',
  'apel', 'api', 'apik', 'apotek', 'arah', 'arak', 'arang', 'aroma', 'arti', 'artikel',
  'arus', 'arwah', 'asah', 'asal', 'asam', 'asap', 'asar', 'asas', 'asbak', 'asli',
  'asma', 'asrama', 'asri', 'asuh', 'asumsi', 'atap', 'atas', 'atau', 'atur', 'aturan',
  'aula', 'aulia', 'aurat', 'aus', 'awal', 'awan', 'awang', 'awas', 'awet', 'ayah',
  'ayam', 'ayat', 'ayem', 'ayom', 'ayun', 'azab', 'azan',
  // B
  'baba', 'babad', 'babak', 'babat', 'babi', 'baca', 'bacok', 'badai', 'badak', 'badan',
  'badut', 'bagai', 'bagan', 'bagasi', 'bagi', 'bagian', 'bagus', 'bahagia', 'bahan', 'bahas',
  'bahasa', 'bahaya', 'bahkan', 'bahu', 'bahwa', 'baik', 'bait', 'baja', 'bajak', 'baju',
  'bakal', 'bakar', 'bakat', 'bakau', 'baki', 'bakiak', 'bakmi', 'bakso', 'bakti', 'baku',
  'balai', 'balap', 'balas', 'balat', 'balig', 'balik', 'balon', 'balut', 'bambu', 'banci',
  'bandar', 'bandel', 'banding', 'bandit', 'bandul', 'bangau', 'bangga', 'bangka', 'bangkai', 'bangkit',
  'bangku', 'bangsa', 'bangun', 'banjir', 'bank', 'bantah', 'bantai', 'bantal', 'banteng', 'banting',
  'bantu', 'banyak', 'bapak', 'bara', 'barang', 'barat', 'bareng', 'baret', 'baring', 'baris',
  'baru', 'barusan', 'basah', 'basi', 'basis', 'baskom', 'basmi', 'basuh', 'bata', 'batak',
  'batal', 'batang', 'batas', 'batik', 'batin', 'batu', 'batuk', 'bau', 'baur', 'baut',
  'bawa', 'bawah', 'bawal', 'bawang', 'bayam', 'bayang', 'bayar', 'bayi', 'bazar', 'beban',
  'bebas', 'bebek', 'becek', 'becak', 'beda', 'bedah', 'bedak', 'bedil', 'bedug', 'begal',
  'begini', 'begitu', 'bejana', 'bekal', 'bekam', 'bekas', 'beker', 'beku', 'bela', 'belah',
  'belai', 'belajar', 'belaka', 'belakang', 'belalang', 'belanda', 'belang', 'belanja', 'belas', 'belati',
  'belenggu', 'beli', 'belia', 'beliau', 'belibis', 'belimbing', 'beling', 'belit', 'belok', 'belukar',
  'belum', 'belut', 'benah', 'benak', 'benalu', 'benam', 'benang', 'benar', 'bencana', 'benci',
  'benda', 'bendera', 'bendung', 'bengis', 'bengkak', 'bengkel', 'bengkok', 'benih', 'bening', 'benjol',
  'bentak', 'bentang', 'benteng', 'bentok', 'bentrok', 'bentuk', 'bentur', 'benua', 'benyoh', 'beranda',
  'berani', 'beranta', 'berapa', 'beras', 'berat', 'beres', 'berhala', 'beri', 'beriang', 'berita',
  'berkah', 'berkas', 'berkat', 'berlian', 'bernas', 'berontak', 'bersih', 'bersin', 'beruang', 'besan',
  'besar', 'besi', 'besok', 'besuk', 'besut', 'betah', 'betapa', 'betina', 'betis', 'beton',
  'betul', 'biadab', 'biang', 'biar', 'biara', 'bias', 'biasa', 'biaya', 'bibi', 'bibir',
  'bibit', 'bicara', 'bidadari', 'bidak', 'bidan', 'bidang', 'bidik', 'biduan', 'bijak', 'biji',
  'bikin', 'biksu', 'bila', 'bilah', 'bilang', 'bilas', 'bilik', 'bimbang', 'bimbing', 'bina',
  'binasa', 'binatang', 'binatu', 'bincang', 'bingkai', 'bingkis', 'bingung', 'bintang', 'bintik', 'biola',
  'biru', 'bisa', 'bisik', 'bising', 'bisnis', 'bisu', 'bisul', 'bius', 'blangko', 'blokir',
  'bobot', 'bobrok', 'bocah', 'bocor', 'bodoh', 'bohong', 'bokong', 'bola', 'boleh', 'bolong',
  'bolos', 'bom', 'bonceng', 'boneka', 'bongkar', 'bongsor', 'bonus', 'bopeng', 'borok', 'borong',
  'boros', 'bosan', 'botak', 'botol', 'buah', 'buai', 'bual', 'buana', 'buang', 'buas',
  'buat', 'buaya', 'bubar', 'bubuh', 'bubuk', 'bubung', 'bubur', 'bubut', 'budak', 'budaya',
  'budi', 'budek', 'bugar', 'buhul', 'buih', 'bujang', 'bujuk', 'bujur', 'buka', 'bukan',
  'bukit', 'bukti', 'buku', 'bulai', 'bulan', 'bulat', 'bulir', 'bulu', 'buluh', 'bumbu',
  'bumi', 'buncis', 'buncit', 'bundar', 'bunga', 'bungkam', 'bungkus', 'bunglon', 'bungsu', 'bunuh',
  'bunyi', 'bupati', 'buram', 'buras', 'burik', 'burit', 'buru', 'buruh', 'buruk', 'burung',
  'busa', 'busana', 'busuk', 'busung', 'busur', 'buta', 'butir', 'butuh', 'buyar', 'buyung', 'buyut',
  // C
  'cabai', 'cabang', 'cabik', 'cabut', 'cacah', 'cacar', 'cacat', 'caci', 'cacing', 'cadang',
  'cadar', 'cadas', 'cadel', 'cagar', 'cahaya', 'cair', 'cairan', 'cakap', 'cakar', 'cakram',
  'cakrawala', 'cakup', 'calon', 'camar', 'camat', 'cambuk', 'campak', 'campur', 'canang', 'canda',
  'candi', 'candu', 'canggung', 'canggih', 'cangkir', 'cangkul', 'cantel', 'cantik', 'cantol', 'cantum',
  'capai', 'capek', 'capung', 'cara', 'cari', 'carut', 'catat', 'catu', 'catur', 'cawan',
  'cawat', 'cebong', 'cebur', 'cecak', 'cedera', 'cegah', 'cegat', 'cekak', 'cekal', 'cekam',
  'cekat', 'cekik', 'cekung', 'cela', 'celah', 'celaka', 'celana', 'celeng', 'celup', 'celurit',
  'cemara', 'cemas', 'cemat', 'cembung', 'cemburu', 'cemerlang', 'cemeti', 'cemooh', 'cempaka', 'cempedak',
  'cemplung', 'cencang', 'cendana', 'cendekia', 'cendera', 'cendol', 'cengang', 'cengeng', 'cengkeh', 'cengkeram',
  'cengkrama', 'centang', 'centong', 'cepat', 'ceper', 'cerah', 'cerai', 'ceramah', 'cerdas', 'cerdik',
  'cerewet', 'ceria', 'cerita', 'cermai', 'cermat', 'cermin', 'cerna', 'ceroboh', 'cerutu', 'cetak',
  'cetek', 'cewek', 'cicak', 'cicil', 'cicip', 'cidera', 'cikal', 'cikgu', 'cilok', 'cincang',
  'cincin', 'cinta', 'cipta', 'ciri', 'citra', 'cium', 'ciut', 'coba', 'cobek', 'cocok',
  'codet', 'cokelat', 'coklat', 'colek', 'colok', 'comot', 'compang', 'condong', 'congkak', 'contoh',
  'copet', 'copot', 'corak', 'corek', 'coreng', 'coret', 'corong', 'cuaca', 'cuai', 'cubit',
  'cuci', 'cucu', 'cukup', 'cukur', 'cula', 'culik', 'culun', 'cuma', 'cumbu', 'cumi',
  'cungkil', 'cupang', 'cupu', 'curah', 'curam', 'curang', 'curi', 'curiga', 'cuti',
  // D
  'dada', 'dadak', 'dadar', 'dadih', 'dadu', 'daerah', 'daftar', 'dagang', 'daging', 'dagu',
  'dahaga', 'dahak', 'dahan', 'dahi', 'dahsyat', 'dahulu', 'daif', 'daki', 'dakwa', 'dalal',
  'dalam', 'dalang', 'dalih', 'dalil', 'damai', 'damar', 'damba', 'dampak', 'dampar', 'damping',
  'dana', 'danau', 'dandan', 'dangau', 'dangkal', 'dangdut', 'dansa', 'dapat', 'dapur', 'dara',
  'darah', 'darat', 'dari', 'darma', 'darurat', 'dasar', 'dasi', 'datang', 'datar', 'datuk',
  'daulat', 'daun', 'daur', 'dawai', 'daya', 'dayang', 'dayung', 'debar', 'debat', 'debu',
  'dedak', 'dedikasi', 'definisi', 'dekade', 'dekap', 'dekat', 'dekorasi', 'delapan', 'delima', 'delman',
  'demam', 'demi', 'demikian', 'demo', 'dempul', 'denah', 'denda', 'dendam', 'dendang', 'dengan',
  'dengar', 'dengki', 'dengkul', 'dengkur', 'dengung', 'dengus', 'denyut', 'depak', 'depan', 'derajat',
  'deras', 'deret', 'derita', 'derma', 'dermaga', 'deru', 'desa', 'desah', 'desain', 'desak',
  'desas', 'desing', 'desir', 'destar', 'detak', 'detik', 'dewa', 'dewan', 'dewasa', 'dewi',
  'diam', 'dian', 'diare', 'didik', 'didih', 'dinding', 'dingin', 'dini', 'dinosaurus', 'dipan',
  'diri', 'dirgahayu', 'diskon', 'diskusi', 'doa', 'dobel', 'dobrak', 'dodol', 'dogma', 'dokar',
  'dokter', 'dokumen', 'dolan', 'domba', 'domisili', 'dompet', 'donasi', 'donat', 'dongeng', 'dongkel',
  'dongkrak', 'dorong', 'dosa', 'dosen', 'doyan', 'drama', 'drastis', 'dua', 'duga', 'dugaan',
  'duit', 'duka', 'dukuh', 'dukun', 'dukung', 'dulang', 'dulu', 'dungu', 'dunia', 'dupa',
  'duplikat', 'duren', 'durian', 'duri', 'durjana', 'dusta', 'dusun', 'duta', 'duyun',
  // E
  'eboni', 'ecer', 'edisi', 'edukasi', 'efek', 'efektif', 'egois', 'eja', 'ejek', 'ekor',
  'ekspres', 'ekstra', 'elak', 'elang', 'elegan', 'elok', 'elus', 'emas', 'embak', 'embalau',
  'emban', 'embrio', 'embun', 'embus', 'emisi', 'emosi', 'empal', 'empang', 'empas', 'empat',
  'empedu', 'empelai', 'empuk', 'enak', 'enam', 'enau', 'encer', 'encok', 'endap', 'endus',
  'enggan', 'engsel', 'entah', 'entar', 'entas', 'enteng', 'enyah', 'erat', 'erang', 'erti',
  'esok', 'estetika', 'etika', 'etnis', 'evolusi',
  // F
  'faedah', 'fajar', 'fakir', 'fakta', 'faktor', 'fakultas', 'fana', 'fanatik', 'fantasi', 'farmasi',
  'fase', 'fasih', 'fasilitas', 'fatwa', 'favorit', 'februari', 'fenomena', 'fermentasi', 'fihak', 'fikir',
  'fiksi', 'film', 'filosofi', 'filsuf', 'final', 'firasat', 'firman', 'fisik', 'fisika', 'fitnah',
  'fitrah', 'fokus', 'fondasi', 'formal', 'format', 'formula', 'forum', 'fosil', 'foto', 'foya',
  'frasa', 'frekuensi', 'frustrasi', 'fungsional', 'fungsi', 'furnitur', 'fusi',
  // G
  'gabah', 'gabung', 'gabus', 'gada', 'gadai', 'gading', 'gadis', 'gaduh', 'gadung', 'gagah',
  'gagak', 'gagal', 'gagang', 'gagap', 'gagas', 'gajah', 'gaji', 'galah', 'galak', 'galang',
  'galau', 'galeri', 'gali', 'galon', 'galur', 'gamang', 'gambar', 'gamelan', 'gamis', 'gampang',
  'gampar', 'ganas', 'ganda', 'gandum', 'gang', 'ganggu', 'gangsa', 'ganjal', 'ganjar', 'ganjil',
  'gantang', 'ganteng', 'ganti', 'gantung', 'gapai', 'gaplek', 'gapura', 'gara', 'garam', 'garang',
  'garap', 'garasi', 'garda', 'gardu', 'garis', 'garuda', 'garuk', 'garut', 'gasak', 'gasal',
  'gasing', 'gatal', 'gaul', 'gaun', 'gaung', 'gawai', 'gawang', 'gawat', 'gaya', 'gayung',
  'gebuk', 'gedebuk', 'gedung', 'gegabah', 'gegar', 'geger', 'gejala', 'gejolak', 'geladak', 'gelagat',
  'gelak', 'gelang', 'gelap', 'gelar', 'gelas', 'gelegar', 'gelembung', 'geleng', 'geliat', 'geligi',
  'gelinding', 'gelingsir', 'gelisah', 'gelombang', 'gelora', 'gelung', 'gelut', 'gema', 'gemar', 'gemas',
  'gembala', 'gembira', 'gembok', 'gembol', 'gembung', 'gembur', 'gemerlap', 'gemetar', 'gempa', 'gempar',
  'gempur', 'gemuk', 'gemuruh', 'genang', 'genap', 'gencat', 'gencet', 'gendang', 'gendong', 'gendut',
  'generasi', 'genggam', 'gengsi', 'genit', 'gentar', 'genteng', 'genting', 'gepeng', 'gerah', 'gerai',
  'gerak', 'geram', 'gerang', 'gerbang', 'gerbong', 'gereja', 'gerhana', 'gerilya', 'gerimis', 'gerinda',
  'gering', 'gerombol', 'gersang', 'gertak', 'gerutu', 'gesa', 'gesek', 'geser', 'gesit', 'getah',
  'getar', 'getas', 'getir', 'getok', 'getol', 'giat', 'gibah', 'gigi', 'gigih', 'gigil',
  'gigit', 'gila', 'gilang', 'gilas', 'gili', 'gilir', 'giliran', 'ginjal', 'giring', 'girang',
  'giro', 'gita', 'giur', 'gizi', 'global', 'glosarium', 'gobek', 'goblok', 'goda', 'godok',
  'gogol', 'gojek', 'golak', 'golek', 'golok', 'golong', 'gombal', 'goncang', 'gondok', 'gondol',
  'gondrong', 'gong', 'gonjang', 'gontai', 'gopoh', 'goreng', 'gores', 'gorila', 'gorong', 'gosip',
  'gosok', 'gosong', 'gotong', 'goyah', 'goyang', 'grafik', 'gratis', 'gravitasi', 'grosir', 'gua',
  'gubah', 'gubuk', 'gudang', 'gudeg', 'gugat', 'gugup', 'gugur', 'gugus', 'gula', 'gulai',
  'gulat', 'gulir', 'gulung', 'gumam', 'gumpal', 'gumul', 'guna', 'guncang', 'gundah', 'gundik',
  'gundul', 'gung', 'gunting', 'guntur', 'gunung', 'guram', 'gurau', 'gurih', 'gurita', 'guru',
  'gurun', 'gusar', 'gusur', 'guyon', 'guyub', 'guyur',
  // H
  'habis', 'habitat', 'hablur', 'hadang', 'hadap', 'hadas', 'hadiah', 'hadir', 'hadirin', 'hafal',
  'hajat', 'hajar', 'haji', 'hakikat', 'hakim', 'hala', 'halal', 'halaman', 'halang', 'halau',
  'halia', 'halilintar', 'haluan', 'halus', 'halwa', 'hama', 'hamba', 'hambar', 'hambat', 'hambur',
  'hamil', 'hampa', 'hampar', 'hampir', 'handai', 'handal', 'handuk', 'hangat', 'hangus', 'hantam',
  'hantar', 'hantu', 'hanya', 'hanyut', 'hapus', 'haram', 'harap', 'harga', 'hari', 'harimau',
  'haring', 'harkat', 'harmoni', 'harta', 'haru', 'harum', 'harus', 'hasad', 'hasil', 'hasrat',
  'hasta', 'hasut', 'hati', 'haus', 'hawa', 'hayat', 'hayati', 'hebah', 'hebat', 'heboh',
  'hektar', 'hela', 'helai', 'helat', 'hemat', 'hembus', 'hendak', 'hening', 'hentak', 'henti',
  'heran', 'herbal', 'hewan', 'hias', 'hiasan', 'hiba', 'hibah', 'hibur', 'hiburan', 'hidang',
  'hidup', 'hidung', 'hijab', 'hijau', 'hijrah', 'hikmah', 'hikmat', 'hilang', 'hilir', 'himbau',
  'himpun', 'hina', 'hindar', 'hingga', 'hinggap', 'hirau', 'hiruk', 'hirup', 'hisab', 'hisap',
  'hitam', 'hitung', 'hobi', 'hormat', 'horor', 'hotel', 'hubung', 'hujan', 'hujat', 'hukum',
  'hulu', 'humanis', 'humor', 'huni', 'hunian', 'huruf', 'hutan',
  // I
  'ibadat', 'ibadah', 'ibarat', 'iblis', 'ibu', 'ibunda', 'icik', 'idam', 'idap', 'ideal',
  'ideologi', 'identik', 'idola', 'igau', 'ihwal', 'ijab', 'ijazah', 'ijin', 'ijon', 'ikal',
  'ikan', 'ikat', 'ikatan', 'ikhlas', 'ikhtiar', 'iklan', 'iklim', 'ikrar', 'ikut', 'ilahi',
  'ilang', 'ilegal', 'ilham', 'ilmu', 'ilusi', 'ilustrasi', 'imam', 'iman', 'imbal', 'imbang',
  'imbas', 'imbau', 'imbuh', 'iming', 'imlek', 'impas', 'impi', 'impian', 'impor', 'impun',
  'imun', 'inap', 'incar', 'incu', 'indah', 'indekos', 'indera', 'indikasi', 'individu', 'induk',
  'industri', 'infak', 'infeksi', 'info', 'informasi', 'ingat', 'ingatan', 'inget', 'inggris', 'ingin',
  'ingkar', 'ingsut', 'ingus', 'ini', 'injak', 'injil', 'inkar', 'inovasi', 'insaf', 'insan',
  'insinyur', 'inspeksi', 'inspirasi', 'instan', 'insting', 'intan', 'intens', 'interaksi', 'inti', 'intip',
  'intrik', 'iprit', 'irama', 'iri', 'irigasi', 'iring', 'iris', 'irisan', 'irit', 'isap',
  'iseng', 'isi', 'isian', 'islam', 'istana', 'istilah', 'istimewa', 'istri', 'isyarat', 'itik',
  'itu', 'iuran', 'izin',
  // J
  'jabat', 'jabatan', 'jablai', 'jabrik', 'jadah', 'jadi', 'jadwal', 'jaga', 'jagal', 'jagat',
  'jago', 'jagoan', 'jagung', 'jahanam', 'jahat', 'jahe', 'jahil', 'jahit', 'jaja', 'jajah',
  'jajak', 'jajan', 'jajar', 'jaka', 'jaket', 'jaksa', 'jala', 'jalak', 'jalan', 'jalang',
  'jalar', 'jalin', 'jalur', 'jamak', 'jaman', 'jambak', 'jamban', 'jambore', 'jambu', 'jambul',
  'jamin', 'jamu', 'jamur', 'janda', 'jangak', 'jangan', 'janggal', 'janggut', 'jangka', 'jangkar',
  'jangkrik', 'jangkung', 'janin', 'janji', 'jantan', 'jantung', 'januari', 'jarak', 'jarang', 'jaras',
  'jari', 'jaring', 'jarum', 'jasa', 'jasad', 'jasmani', 'jatah', 'jati', 'jatuh', 'jauh',
  'jawab', 'jawat', 'jaya', 'jayus', 'jebak', 'jebol', 'jeblos', 'jeda', 'jeguk', 'jejak',
  'jejal', 'jejer', 'jejaka', 'jelaga', 'jelajah', 'jelang', 'jelas', 'jelata', 'jelek', 'jeli',
  'jelita', 'jelma', 'jelujur', 'jelutung', 'jemaaat', 'jemaah', 'jembatan', 'jembut', 'jempol', 'jemput',
  'jemu', 'jemur', 'jenaka', 'jenazah', 'jendela', 'jenderal', 'jendral', 'jengah', 'jenggot', 'jengkal',
  'jengkel', 'jengking', 'jengkol', 'jenguk', 'jenis', 'jenius', 'jentik', 'jenuh', 'jepit', 'jera',
  'jeram', 'jerami', 'jerat', 'jerawat', 'jerembab', 'jeriji', 'jering', 'jerit', 'jernih', 'jeroan',
  'jeruk', 'jerumus', 'jijik', 'jika', 'jilbab', 'jilat', 'jilid', 'jimak', 'jimat', 'jinak',
  'jingga', 'jingkat', 'jinjing', 'jinjit', 'jitu', 'jiwa', 'jodoh', 'joget', 'johan', 'joki',
  'jolok', 'jomblo', 'jongkok', 'jorok', 'jotos', 'jua', 'juak', 'jual', 'juara', 'jubah',
  'jubin', 'judes', 'judi', 'judul', 'juga', 'jujur', 'julang', 'juli', 'juluk', 'julur',
  'jumat', 'jumbuh', 'jumlah', 'jumpa', 'junjun', 'junjung', 'juntai', 'juragan', 'jurang', 'juri',
  'juring', 'jurnal', 'juru', 'jurus', 'jurusan', 'justru', 'juta',
  // K
  'kabar', 'kabel', 'kabin', 'kabinet', 'kabisat', 'kabur', 'kabul', 'kabut', 'kaca', 'kacak',
  'kacang', 'kacau', 'kacung', 'kadal', 'kadang', 'kadar', 'kader', 'kadet', 'kado', 'kafir',
  'kaget', 'kagum', 'kaidah', 'kail', 'kain', 'kais', 'kaisar', 'kait', 'kakak', 'kakatua',
  'kakek', 'kaki', 'kaku', 'kala', 'kalah', 'kalajengking', 'kalang', 'kalau', 'kalbu', 'kaldu',
  'kalender', 'kaleng', 'kali', 'kalian', 'kalimat', 'kalung', 'kalut', 'kamar', 'kambing', 'kambuh',
  'kamera', 'kami', 'kamis', 'kampak', 'kampanye', 'kampung', 'kampus', 'kamu', 'kamus', 'kanan',
  'kancah', 'kancil', 'kancing', 'kandang', 'kandas', 'kandung', 'kangen', 'kangkung', 'kanguru', 'kanker',
  'kanon', 'kantong', 'kantor', 'kantuk', 'kapan', 'kapal', 'kapas', 'kapat', 'kapok', 'kapten',
  'kapuk', 'kapur', 'karam', 'karang', 'karat', 'karate', 'karbit', 'karcis', 'kardus', 'karena',
  'karet', 'kari', 'karier', 'karisma', 'kar kar', 'karung', 'karunia', 'karut', 'karya', 'kasa',
  'kasar', 'kasat', 'kaset', 'kasih', 'kasir', 'kasur', 'kasus', 'kata', 'katak', 'katalog',
  'katarak', 'kate', 'kategori', 'katrol', 'katuk', 'katun', 'katup', 'kaum', 'kaus', 'kawah',
  'kawal', 'kawan', 'kawasan', 'kawat', 'kawin', 'kaya', 'kayan', 'kayak', 'kayu', 'kayuh',
  'keadaan', 'kebal', 'kebas', 'kebaya', 'kebun', 'keburu', 'kebut', 'kecam', 'kecap', 'kecapi',
  'kece', 'kecoa', 'kecewa', 'kecil', 'kecimpung', 'kecuali', 'kecubung', 'kecut', 'kedai', 'kedap',
  'kedelai', 'kedip', 'kedok', 'kedondong', 'kedut', 'kejam', 'kejang', 'kejar', 'keji', 'keju',
  'kejut', 'kekal', 'kekar', 'kekasih', 'kekeh', 'kelab', 'kelabu', 'kelahi', 'kelak', 'kelam',
  'kelambu', 'kelamin', 'kelana', 'kelapa', 'kelar', 'kelas', 'kelat', 'kelayan', 'keledai', 'kelelawar',
  'kelenjar', 'kelereng', 'keliling', 'kelim', 'kelinci', 'keliru', 'kelok', 'kelola', 'kelompang', 'kelompok',
  'kelopak', 'kelor', 'keluar', 'keluarga', 'keluh', 'keluk', 'kelupas', 'kelut', 'kemah', 'kemarau',
  'kemari', 'kemarin', 'kemas', 'kembali', 'kembang', 'kembar', 'kemboja', 'kemeja', 'kemelut', 'kemenyan',
  'kemilau', 'kemiri', 'kempis', 'kemudi', 'kemudian', 'kemuning', 'kena', 'kenal', 'kenan', 'kenang',
  'kenanga', 'kenapa', 'kencan', 'kencana', 'kencang', 'kencing', 'kencur', 'kendala', 'kendali', 'kendang',
  'kendara', 'kendati', 'kendi', 'kendur', 'kenduri', 'kening', 'kental', 'kentang', 'kentara', 'kentut',
  'kenyal', 'kenyang', 'kepada', 'kepak', 'kepal', 'kepala', 'kepalang', 'kepang', 'keparat', 'kepeng',
  'keping', 'kepingin', 'kepit', 'kepiting', 'keplok', 'kepompong', 'keponakan', 'kepung', 'kera', 'kerabat',
  'kerah', 'kerak', 'keram', 'kerama', 'keramat', 'keramba', 'keramik', 'keran', 'kerang', 'kerangka',
  'keranjang', 'kerap', 'keras', 'kerat', 'keraton', 'kerbau', 'kerdil', 'keren', 'kereta', 'kerik',
  'kerikil', 'kering', 'keringat', 'keripik', 'keris', 'keriting', 'kerja', 'kerling', 'kermak', 'kernet',
  'keroh', 'kerok', 'kerongkongan', 'kerontang', 'keropos', 'keroyok', 'kertas', 'kertak', 'keruan', 'kerubung',
  'kerucut', 'keruh', 'keruk', 'kerumun', 'kerupuk', 'kerut', 'kesal', 'kesan', 'kesat', 'kesed',
  'kesi', 'kesra', 'ketam', 'ketan', 'ketapang', 'ketat', 'ketawa', 'ketek', 'ketela', 'ketemu',
  'ketiak', 'ketik', 'ketika', 'ketil', 'ketimun', 'keting', 'ketok', 'ketombe', 'ketoprak', 'ketua',
  'ketuk', 'ketupat', 'khabar', 'khalayak', 'khas', 'khasiat', 'khatam', 'khatulistiwa', 'khawatir', 'khayal',
  'khazanah', 'khianat', 'khidmat', 'khilaf', 'khitan', 'khusus', 'khutbah', 'kiamat', 'kian', 'kiat',
  'kibar', 'kibas', 'kiblat', 'kicau', 'kidal', 'kidung', 'kijang', 'kikir', 'kikis', 'kikuk',
  'kilah', 'kilang', 'kilap', 'kilas', 'kilat', 'kilau', 'kili', 'kilo', 'kimia', 'kincir',
  'kini', 'kios', 'kipas', 'kiper', 'kira', 'kirab', 'kirai', 'kirana', 'kiri', 'kirim',
  'kisah', 'kisar', 'kisi', 'kismis', 'kisruh', 'kisut', 'kita', 'kitab', 'kitar', 'klakson',
  'klarifikasi', 'klasik', 'klien', 'klimaks', 'klinik', 'klip', 'klise', 'klon', 'kobar', 'koboi',
  'kocak', 'kocek', 'kocok', 'kode', 'kodok', 'kohesi', 'koil', 'koin', 'kokoh', 'kokok',
  'kokpit', 'kolam', 'kolega', 'koleksi', 'kolera', 'kolom', 'koloni', 'kolor', 'kolot', 'koma',
  'komando', 'kombinasi', 'komedi', 'komentar', 'komik', 'komisi', 'komitmen', 'kom kom', 'kompak', 'kompas',
  'kompi', 'kompleks', 'komplot', 'kompor', 'kompos', 'komputer', 'komunal', 'konco', 'kondisi', 'kondom',
  'koneksi', 'konflik', 'kongkalikong', 'kongres', 'konkrit', 'konon', 'konsep', 'konser', 'konservasi', 'konsisten',
  'konsol', 'konstan', 'konsul', 'konsumsi', 'kontak', 'kontan', 'konten', 'kontes', 'kontra', 'kontrak',
  'kontrol', 'konvoi', 'koper', 'koperasi', 'kopi', 'kopiah', 'kopling', 'kopral', 'koran', 'korban',
  'korek', 'koreksi', 'koren', 'koresponden', 'korsleting', 'korupsi', 'kosakata', 'kosmetik', 'kosong', 'kostum',
  'kota', 'kotak', 'kotor', 'koyak', 'kram', 'kreatif', 'kredit', 'kremasi', 'kresek', 'krisis',
  'kristal', 'kritik', 'kritis', 'kronis', 'kru', 'kuah', 'kuali', 'kualitas', 'kuantitas', 'kuap',
  'kuas', 'kuasa', 'kuat', 'kubah', 'kubang', 'kubik', 'kubin', 'kubis', 'kubur', 'kubus',
  'kucing', 'kucur', 'kuda', 'kudeta', 'kudis', 'kudung', 'kudus', 'kue', 'kuil', 'kuis',
  'kujur', 'kuku', 'kukuh', 'kukur', 'kukus', 'kuliah', 'kulit', 'kulkas', 'kulon', 'kultur',
  'kulup', 'kuman', 'kumandang', 'kumis', 'kumpul', 'kumuh', 'kumur', 'kumus', 'kunang', 'kunci',
  'kuncup', 'kundang', 'kuning', 'kunjung', 'kuno', 'kunta', 'kuntit', 'kuntum', 'kunyah', 'kunyit',
  'kupas', 'kuping', 'kupon', 'kura', 'kurang', 'kurap', 'kuras', 'kurator', 'kurma', 'kursi',
  'kursus', 'kurung', 'kurus', 'kusam', 'kusir', 'kusta', 'kusut', 'kutil', 'kutip', 'kutu',
  'kutub', 'kutuk', 'kuyup',
  // L
  'laba', 'labuh', 'lacak', 'laci', 'lada', 'ladang', 'laden', 'lafal', 'laga', 'lagak',
  'lagi', 'lagu', 'lahan', 'lahap', 'lahar', 'lahir', 'lain', 'lajak', 'lajang', 'laju',
  'lajur', 'lakban', 'laki', 'lakon', 'laksa', 'laksana', 'laku', 'lalai', 'lalang', 'lalap',
  'lalat', 'lali', 'lalu', 'lama', 'laman', 'lamar', 'lambai', 'lamban', 'lambang', 'lambat',
  'lambung', 'lamun', 'lamur', 'lancang', 'lancar', 'lancip', 'landa', 'landai', 'landak', 'landas',
  'langgan', 'langgar', 'langgeng', 'langit', 'langkah', 'langka', 'langsat', 'langsing', 'langsung', 'lanjut',
  'lantai', 'lantak', 'lantang', 'lantar', 'lantas', 'lantik', 'lantun', 'lantur', 'lapak', 'lapang',
  'lapar', 'lapas', 'lapik', 'lapis', 'lapor', 'lapuk', 'lara', 'larang', 'laras', 'lari',
  'larik', 'laris', 'laron', 'larut', 'lasak', 'laskar', 'laso', 'latih', 'latihan', 'lauk',
  'laun', 'laut', 'lawak', 'lawan', 'lawas', 'lawat', 'layak', 'layan', 'layang', 'layar',
  'layat', 'layu', 'layur', 'lazim', 'lebah', 'lebai', 'lebak', 'lebam', 'lebar', 'lebaran',
  'lebat', 'lebih', 'lebur', 'lecet', 'leceh', 'ledak', 'ledeng', 'ledek', 'lega', 'legal',
  'legenda', 'legit', 'leher', 'leka', 'lekang', 'lekap', 'lekar', 'lekas', 'lekat', 'lekuk',
  'lelah', 'lelaki', 'lelang', 'lelap', 'lelas', 'lele', 'leleh', 'leluasa', 'lelucon', 'lemah',
  'lemak', 'lemang', 'lemari', 'lemas', 'lemba', 'lembaga', 'lembah', 'lembab', 'lembar', 'lembek',
  'lembing', 'lembu', 'lembung', 'lembur', 'lembut', 'lempar', 'lempeng', 'lemper', 'lempung', 'lena',
  'lencana', 'lenceng', 'lendir', 'lengan', 'lengang', 'lengkap', 'lengket', 'lengking', 'lengkuas', 'lengkung',
  'lengser', 'lenyap', 'lepas', 'lepat', 'lepuh', 'lerai', 'lereng', 'lesap', 'lesat', 'lesbi',
  'lesi', 'lesu', 'lesung', 'letak', 'letih', 'leting', 'letup', 'letus', 'lewat', 'lezat',
  'liang', 'liar', 'liat', 'libas', 'libat', 'libur', 'licik', 'licin', 'lidah', 'lidi',
  'liga', 'lihat', 'liku', 'lilin', 'lilit', 'lillahi', 'lima', 'limau', 'limbah', 'limbung',
  'limpa', 'limpah', 'limun', 'lincah', 'lindas', 'lindungi', 'lindung', 'linggis', 'lingkar', 'lingkup',
  'linglung', 'lingsir', 'lini', 'lintah', 'lintang', 'lintas', 'linu', 'lipan', 'lipat', 'liput',
  'lirik', 'lisah', 'lisan', 'lisensi', 'listrik', 'liter', 'liuk', 'liur', 'liwat', 'loba',
  'lobak', 'lobi', 'logam', 'logat', 'logika', 'logis', 'loji', 'lokakarya', 'lokal', 'lokasi',
  'loket', 'loloh', 'lolong', 'lolos', 'lomba', 'lombok', 'lombong', 'lompat', 'loncat', 'lonceng',
  'loncer', 'lonjak', 'lontar', 'lonte', 'lontong', 'loreng', 'lorong', 'losmen', 'loteng', 'lotre',
  'lowong', 'loyal', 'loyang', 'luang', 'luap', 'luar', 'luas', 'lubang', 'lubuk', 'lucu',
  'lucut', 'ludah', 'ludes', 'lugas', 'lugu', 'luhur', 'luka', 'lukis', 'luluh', 'luluk',
  'lulus', 'lumang', 'lumayan', 'lumba', 'lumbung', 'lumpuh', 'lumpur', 'lumrah', 'lumur', 'lumut',
  'lunak', 'lunas', 'luncur', 'lundu', 'lunjak', 'luntur', 'lupa', 'luput', 'lurah', 'lurik',
  'luruh', 'lurus', 'lusa', 'lusin', 'lusuh', 'lutung', 'lutut', 'luwes', 'luyak',
  // M
  'maaf', 'mabir', 'mabuk', 'macam', 'macan', 'macet', 'madah', 'madat', 'madu', 'madya',
  'maesan', 'mafia', 'magang', 'magelang', 'magma', 'magnet', 'mahal', 'mahar', 'mahasiswa', 'mahir',
  'mahkota', 'mahoni', 'main', 'mainan', 'majal', 'majalah', 'majelis', 'majikan', 'maju', 'maka',
  'makam', 'makan', 'makanan', 'makar', 'makhluk', 'maki', 'makin', 'maklum', 'makmur', 'makna',
  'makro', 'maksiat', 'maksud', 'maksimal', 'makul', 'mala', 'malah', 'malai', 'malaikat', 'malak',
  'malam', 'malang', 'malas', 'malau', 'maligai', 'malih', 'malik', 'malin', 'maling', 'malu',
  'mamah', 'maman', 'mampir', 'mampu', 'mampus', 'mana', 'manah', 'manakala', 'manasik', 'mancung',
  'mancur', 'mandala', 'mandek', 'mandi', 'mandiri', 'mandor', 'mandul', 'manfaat', 'mangga', 'manggis',
  'mangkir', 'mangkok', 'mangkuk', 'mangsa', 'mangsi', 'mani', 'manik', 'manis', 'manja', 'manjur',
  'mantap', 'mantel', 'mantra', 'mantri', 'mantu', 'manual', 'manusia', 'mapan', 'mara', 'marah',
  'marak', 'maraton', 'maret', 'marga', 'marhaen', 'mari', 'marina', 'maritim', 'markas', 'market',
  'marmar', 'marmer', 'marmot', 'martabak', 'martabat', 'marut', 'masa', 'masak', 'masalah', 'masam',
  'masih', 'masin', 'masing', 'masinis', 'masjid', 'maskapai', 'masker', 'maskot', 'maslahat', 'massa',
  'masif', 'masuk', 'masyarakat', 'masyhur', 'mata', 'matahari', 'matang', 'materi', 'mati', 'matra',
  'mau', 'maung', 'maut', 'mawar', 'mawas', 'maya', 'mayang', 'mayat', 'mayit', 'mayor',
  'mebel', 'medali', 'medan', 'media', 'medis', 'meditasi', 'medium', 'medok', 'mega', 'megah',
  'megap', 'mei', 'meja', 'mekar', 'melati', 'melayu', 'melek', 'meleset', 'melik', 'melimpah',
  'melintas', 'melodi', 'melongo', 'melukut', 'melulu', 'melur', 'meluruh', 'memang', 'memar', 'membantu',
  'memelas', 'mempan', 'mempelai', 'menang', 'menantu', 'menara', 'mencit', 'mendak', 'mendala', 'mendam',
  'mendung', 'mengah', 'mengapa', 'mengerti', 'menir', 'menit', 'menjilat', 'menolong', 'menonjol', 'mentah',
  'mental', 'mentari', 'mentega', 'menteng', 'menteri', 'mentok', 'mentol', 'mentora', 'menung', 'menurut',
  'merah', 'merak', 'merana', 'merang', 'meranti', 'merayu', 'mercon', 'merdeka', 'merdu', 'mereka',
  'merek', 'merem', 'meriah', 'meriam', 'meriang', 'merica', 'merinding', 'merintih', 'merpati', 'mersik',
  'mertua', 'mesem', 'mesin', 'mesiu', 'meski', 'mesra', 'mesti', 'mesum', 'metafora', 'metal',
  'meter', 'metode', 'metro', 'mewah', 'mewek', 'mezbah', 'miang', 'migran', 'mihrab', 'mikro',
  'milik', 'milisi', 'militer', 'miliar', 'mimbar', 'mimik', 'mimpi', 'minang', 'minat', 'mindar',
  'mindi', 'minggat', 'minggu', 'minim', 'minimal', 'minor', 'minta', 'minum', 'minus', 'minyak',
  'mirip', 'miris', 'miring', 'misa', 'misai', 'misal', 'misi', 'miskin', 'misteri', 'mistik',
  'mistis', 'mitos', 'mitra', 'mobil', 'mocok', 'modal', 'mode', 'model', 'modern', 'modis',
  'modul', 'modus', 'moga', 'mogok', 'mohon', 'molek', 'momen', 'moncong', 'mondok', 'mongol',
  'monolog', 'monopoli', 'monoton', 'monster', 'monyet', 'moral', 'moreng', 'mori', 'moril', 'mortar',
  'motif', 'motor', 'moyang', 'muak', 'mual', 'mualaf', 'muara', 'muat', 'mubah', 'mubazir',
  'muda', 'mudah', 'mudik', 'mufakat', 'muflis', 'mufti', 'mujarab', 'mujair', 'mujur', 'muka',
  'mukim', 'mukjizat', 'mukmin', 'muktamad', 'muktamar', 'mula', 'mulai', 'mulas', 'mulia', 'muluk',
  'mulur', 'mulus', 'mulut', 'mumbang', 'mumet', 'mumpung', 'mumpuni', 'munafik', 'muncul', 'mundur',
  'mungil', 'mungkin', 'mungkir', 'mungut', 'muntah', 'murni', 'murah', 'muram', 'murang', 'murba',
  'murid', 'murka', 'murtad', 'murung', 'musang', 'museum', 'musibah', 'musik', 'musim', 'musuh',
  'musyawarah', 'mutasi', 'mutiara', 'mutlak', 'mutu', 'muwakil',
  // N
  'nabati', 'nabi', 'nada', 'nadi', 'nadir', 'nafas', 'nafkah', 'nafsu', 'naga', 'nahas',
  'nahu', 'naik', 'najis', 'nakal', 'nakhoda', 'naluri', 'nama', 'nampak', 'nampan', 'nanah',
  'nanar', 'nanas', 'nanda', 'nangis', 'nangka', 'nanti', 'napal', 'napas', 'napi', 'narasi',
  'narapidana', 'narkoba', 'nasab', 'nasabah', 'nasi', 'nasib', 'nasihat', 'naskah', 'nasional', 'natal',
  'natar', 'natura', 'naung', 'navigasi', 'nayaka', 'nazar', 'negara', 'negeri', 'nekat', 'nekad',
  'nelayan', 'nenek', 'nenes', 'neptu', 'neraca', 'neraka', 'netral', 'nganga', 'ngantuk', 'ngaung',
  'ngeri', 'ngilu', 'ngobrol', 'ngomong', 'ngorok', 'niaga', 'niat', 'nibung', 'nifas', 'nihil',
  'nikah', 'nikel', 'nikmat', 'nila', 'nilai', 'nilam', 'nilon', 'nina', 'ningrat', 'nipah',
  'nipis', 'nira', 'nirmala', 'nirwana', 'nisan', 'nisbi', 'niscaya', 'nista', 'noda', 'noktah',
  'nomad', 'nomer', 'nominal', 'nomor', 'nona', 'nongkrong', 'noni', 'nonton', 'norma', 'normal',
  'nota', 'notes', 'notula', 'november', 'nubuah', 'nujum', 'nukil', 'nuklir', 'nul', 'nun',
  'nurani', 'nusa', 'nusantara', 'nutrisi', 'nyai', 'nyala', 'nyali', 'nyaman', 'nyamuk', 'nyanyi',
  'nyaring', 'nyaris', 'nyata', 'nyawa', 'nyenyak', 'nyeri', 'nyiur', 'nyonya',
  // O
  'oasis', 'obat', 'obeng', 'objek', 'obor', 'obral', 'obras', 'obrol', 'obsesi', 'oceh',
  'odol', 'ojek', 'oknum', 'oktober', 'olah', 'olahraga', 'olek', 'oles', 'olok', 'ombak',
  'omdo', 'omel', 'omong', 'ompol', 'ompreng', 'omset', 'onak', 'onar', 'oncom', 'onde',
  'ondel', 'onggok', 'ongkos', 'ongol', 'ons', 'onyok', 'opah', 'opak', 'opel', 'open',
  'opera', 'operasi', 'opini', 'opium', 'oplas', 'oplos', 'opor', 'oposisi', 'opsional', 'optik',
  'optimis', 'orasi', 'orbit', 'orde', 'order', 'organ', 'organik', 'orientasi', 'orisinil', 'orkes',
  'orkestra', 'ornamen', 'orok', 'oromatis', 'otak', 'otentik', 'otomatis', 'otonom', 'otot', 'oven',
  'oyong',
  // P
  'pabean', 'pabrik', 'pacar', 'pacat', 'paceklik', 'pacu', 'pacul', 'pada', 'padah', 'padam',
  'padan', 'padang', 'padat', 'padi', 'padu', 'paduka', 'padukuhan', 'pagar', 'pagi', 'pagoda',
  'pagu', 'pagut', 'paha', 'pahala', 'paham', 'pahat', 'pahit', 'pahlawan', 'pajak', 'pajang',
  'pakai', 'pakaian', 'pakar', 'pakat', 'pakem', 'paket', 'pakis', 'paksa', 'paku', 'pal',
  'pala', 'palang', 'palet', 'paling', 'palis', 'palka', 'palsu', 'palu', 'palung', 'pamah',
  'paman', 'pamer', 'pamit', 'pamong', 'pamungkas', 'panah', 'panas', 'panau', 'panca', 'pancar',
  'panci', 'pancing', 'pancung', 'pancur', 'pandai', 'pandak', 'pandan', 'pandang', 'pandu', 'panel',
  'panen', 'pangeran', 'panggul', 'panggung', 'panggil', 'pangkal', 'pangkas', 'pangkat', 'pangku', 'panglima',
  'pangsa', 'panik', 'panitia', 'panja', 'panjang', 'panjar', 'panjat', 'panji', 'pantai', 'pantang',
  'pantas', 'pantat', 'pantau', 'panti', 'pantul', 'pantun', 'papa', 'papah', 'papan', 'papar',
  'papas', 'para', 'paraf', 'parah', 'parak', 'parang', 'paras', 'parau', 'pare', 'pari',
  'paria', 'parit', 'parkir', 'parlemen', 'paru', 'paruh', 'parut', 'pas', 'pasah', 'pasak',
  'pasal', 'pasang', 'pasar', 'pasca', 'pasien', 'pasif', 'pasifik', 'pasir', 'paskah', 'pasok',
  'paspor', 'pasrah', 'pasta', 'pasti', 'pasuk', 'pasukan', 'pasung', 'patah', 'paten', 'pateri',
  'pati', 'patih', 'patok', 'patriot', 'patrol', 'patroli', 'patuh', 'patuk', 'patung', 'patut',
  'pauh', 'pauk', 'paus', 'paut', 'pawai', 'pawang', 'paya', 'payah', 'payau', 'payung',
  'pecah', 'pecal', 'pecat', 'pecel', 'peci', 'pecut', 'pedagang', 'pedal', 'pedang', 'pedas',
  'pedati', 'pedih', 'peduli', 'pegagang', 'pegal', 'pegang', 'pegas', 'pegat', 'pegawai', 'pejam',
  'pejuang', 'peka', 'pekak', 'pekan', 'pekat', 'pekik', 'pekir', 'pelabuhan', 'pelaga', 'pelajar',
  'pelak', 'pelakor', 'pelamin', 'pelan', 'pelana', 'pelang', 'pelangi', 'pelanting', 'pelas', 'pelat',
  'pelatuk', 'pelawak', 'pelayan', 'pelebaya', 'pelek', 'pelepah', 'peleset', 'pelesir', 'pelik', 'pelintir',
  'pelita', 'pelitur', 'pelopor', 'pelor', 'pelosok', 'peluang', 'peluh', 'peluit', 'peluk', 'pelupuk',
  'peluru', 'pemain', 'pemuda', 'pemudi', 'pemula', 'pena', 'penat', 'penatu', 'pencak', 'pencil',
  'pendam', 'pendek', 'pendeta', 'pending', 'pendopo', 'pengantin', 'pengaruh', 'penghulu', 'pengin', 'pening',
  'peniti', 'penjara', 'penjuru', 'pensiun', 'pentas', 'pentil', 'penting', 'pentung', 'penuh', 'penyu',
  'pepaya', 'pepek', 'pepesan', 'perah', 'perahu', 'perai', 'perak', 'peram', 'peran', 'perang',
  'perangai', 'perangkat', 'peranjat', 'peras', 'perawan', 'perawat', 'perban', 'perbekal', 'percaya', 'percik',
  'perdata', 'perdana', 'perdu', 'perekat', 'perempuan', 'pergi', 'pergok', 'peri', 'peribahasa', 'perih',
  'perihal', 'periksa', 'perilaku', 'perintah', 'perisai', 'peristiwa', 'perkakas', 'perkara', 'perkasa', 'perkutut',
  'perlu', 'permadani', 'permai', 'permaisuri', 'permata', 'permen', 'permisi', 'pernah', 'pernak', 'pernik',
  'peron', 'persada', 'persen', 'persepsi', 'persis', 'personel', 'pertama', 'pertiwi', 'perut', 'perwira',
  'pesa', 'pesak', 'pesangon', 'pesan', 'pesat', 'pesawat', 'pesek', 'peserta', 'pesisir', 'pesona',
  'pesta', 'pestol', 'peta', 'petah', 'petai', 'petak', 'petaka', 'petani', 'petang', 'petas',
  'peti', 'petik', 'petir', 'petis', 'petisi', 'petuah', 'petualang', 'petugas', 'petunjuk', 'pewaris',
  'piagam', 'piala', 'piara', 'piatu', 'piawai', 'picik', 'picu', 'pidana', 'pidato', 'pijak',
  'pijar', 'pijat', 'pijit', 'pikat', 'piket', 'pikir', 'piknik', 'pikul', 'pikun', 'pilah',
  'pilar', 'pilau', 'pilek', 'pilih', 'pilin', 'pilu', 'pilus', 'pimpin', 'pinang', 'pincang',
  'pindah', 'pindai', 'pindang', 'pinggan', 'pinggang', 'pinggir', 'pinggul', 'pingit', 'pingkal', 'pingsan',
  'pinjam', 'pinta', 'pintal', 'pintar', 'pintas', 'pintu', 'pipa', 'pipi', 'pipih', 'pipis',
  'pipit', 'pirai', 'piranti', 'piring', 'pisah', 'pisang', 'pisau', 'pit', 'pita', 'pitak',
  'pitam', 'pituah', 'piutang', 'plan', 'planet', 'plastik', 'plat', 'plaza', 'plester', 'plintir',
  'plong', 'pluit', 'pocong', 'podium', 'pohon', 'poin', 'pojok', 'pokok', 'pola', 'polah',
  'poleng', 'poles', 'polio', 'polip', 'polis', 'polisi', 'politik', 'polos', 'polusi', 'pompa',
  'pondok', 'pongah', 'poni', 'ponten', 'popok', 'populer', 'pora', 'porak', 'pori', 'poros',
  'porsi', 'portal', 'portofolio', 'pose', 'posisi', 'positif', 'posko', 'poster', 'pot', 'potensi',
  'potong', 'potret', 'prahara', 'praja', 'praktik', 'pramuka', 'pranata', 'prasasti', 'prasetia', 'pristiwa',
  'pria', 'pribadi', 'pribumi', 'prihatin', 'prima', 'primbon', 'prinsip', 'prioritas', 'privat', 'produk',
  'profesi', 'profil', 'program', 'proyek', 'puak', 'puan', 'puas', 'puasa', 'publik', 'pucat',
  'pucuk', 'pudar', 'puding', 'pugar', 'puisi', 'puja', 'puji', 'pukau', 'pukul', 'pula',
  'pulang', 'pulas', 'pulau', 'pulih', 'pulpen', 'pulsa', 'puluh', 'pulung', 'pulut', 'punah',
  'punai', 'puncak', 'pundi', 'pundak', 'punggung', 'pungkas', 'pungli', 'pungut', 'punjut', 'puntung',
  'punya', 'pupuk', 'pupur', 'pupus', 'puput', 'pura', 'purba', 'puri', 'purnama', 'puruk',
  'purwa', 'pusaka', 'pusar', 'pusat', 'pusing', 'puspa', 'pustaka', 'putar', 'putih', 'putik',
  'putra', 'putri', 'putus', 'puyeng', 'puyuh',
  // Q
  'qariah', 'qiam', 'qiraah', 'qurban', 'quran',
  // R
  'raba', 'rabies', 'rabu', 'rabuk', 'rabun', 'racik', 'racun', 'rada', 'radang', 'radar',
  'raden', 'radiasi', 'radikal', 'radio', 'raga', 'ragam', 'ragi', 'ragu', 'rahap', 'rahasia',
  'rahib', 'rahim', 'rahman', 'rahmat', 'raih', 'raja', 'rajah', 'rajam', 'rajang', 'rajin',
  'rajut', 'raket', 'rakit', 'raksa', 'raksasa', 'rakus', 'rakyat', 'ralat', 'ramah', 'ramai',
  'ramal', 'rambai', 'rambat', 'rambu', 'rambut', 'rami', 'rampai', 'rampak', 'rampas', 'ramping',
  'rampok', 'rampung', 'ramu', 'ranah', 'rancak', 'rancang', 'rancu', 'randa', 'randu', 'rangai',
  'ranggas', 'rangka', 'rangkai', 'rangkak', 'rangkul', 'rangkum', 'rangrang', 'rangsang', 'ranjang', 'ranjau',
  'ransel', 'ransum', 'rantai', 'rantang', 'rantau', 'ranting', 'ranum', 'rapat', 'rapi', 'rapor',
  'rapuh', 'rasa', 'rasio', 'rasuk', 'rasul', 'rata', 'ratap', 'ratna', 'ratu', 'ratus',
  'raung', 'raup', 'raut', 'rawa', 'rawan', 'rawat', 'rawit', 'rawon', 'raya', 'rayap',
  'rayu', 'razia', 'reaksi', 'realis', 'reaktor', 'rebab', 'rebah', 'reban', 'rebana', 'rebas',
  'rebat', 'rebeh', 'rebek', 'reboisasi', 'rebung', 'rebus', 'rebut', 'receh', 'recok', 'reda',
  'redam', 'redaksi', 'redup', 'regang', 'reguk', 'regu', 'rehab', 'rehat', 'rejeki', 'reka',
  'rekam', 'rekan', 'rekat', 'rekening', 'rekor', 'rel', 'rela', 'relai', 'relasi', 'relawan',
  'relevan', 'religi', 'relung', 'remaja', 'remah', 'remang', 'remas', 'rembes', 'rembet', 'rembuk',
  'rembulan', 'remeh', 'remis', 'rempah', 'rempak', 'rempelas', 'remuk', 'renang', 'rencana', 'renceng',
  'renda', 'rendah', 'rendam', 'rendang', 'rendeng', 'renek', 'rengat', 'rengek', 'renggang', 'renggut',
  'rengkah', 'rentak', 'rentan', 'rentang', 'renteng', 'rentet', 'renung', 'renyah', 'reot', 'reparasi',
  'repot', 'repro', 'republika', 'reputasi', 'reruntuhan', 'resah', 'resap', 'resep', 'reserse', 'resesi',
  'residu', 'resiko', 'resmi', 'resolusi', 'respon', 'restoran', 'restu', 'retak', 'retas', 'retorika',
  'retret', 'reuni', 'revisi', 'rewel', 'rezeki', 'riang', 'rias', 'riau', 'riba', 'ribu',
  'ribuan', 'ricuh', 'rida', 'ridho', 'rigi', 'rihlah', 'rijal', 'rikuh', 'rilis', 'rimba',
  'rimbun', 'rinai', 'rincian', 'rinci', 'rindu', 'ringan', 'ringgit', 'ringkas', 'ringkik', 'ringkuk',
  'ringkus', 'ringsek', 'rintang', 'rintas', 'rintih', 'rintik', 'rintis', 'risalah', 'risau', 'riset',
  'risiko', 'risoles', 'ritme', 'ritual', 'riuh', 'riwayat', 'roba', 'robek', 'roboh', 'robot',
  'roda', 'rodok', 'rohani', 'rojak', 'roket', 'rokok', 'rol', 'roma', 'roman', 'romansa',
  'rombak', 'rombeng', 'rombong', 'rompak', 'rompi', 'romusa', 'rona', 'ronda', 'ronde', 'rongga',
  'ronggeng', 'rongrong', 'ronta', 'rontok', 'rosok', 'rosot', 'rotasi', 'roti', 'royal', 'royong',
  'ruam', 'ruang', 'ruas', 'ruat', 'rubah', 'rubik', 'rubrik', 'rubuh', 'rugi', 'ruh',
  'rujak', 'rujuk', 'rujukan', 'ruko', 'rukun', 'rumah', 'rumbai', 'rumit', 'rumpun', 'rumput',
  'rumus', 'runcing', 'runding', 'runduk', 'rundung', 'rungkup', 'rungut', 'runtuh', 'runtun', 'runtut',
  'runyam', 'runyut', 'rupa', 'rupiah', 'rusa', 'rusak', 'rusuh', 'rusuk', 'rute', 'rutin', 'ruwet',
  // S
  'saat', 'sabak', 'saban', 'sabar', 'sabda', 'sabet', 'sabil', 'sabit', 'sablon', 'sabot',
  'sabtu', 'sabuk', 'sabun', 'sabung', 'sabut', 'sadai', 'sadap', 'sadar', 'sadis', 'sadur',
  'safari', 'saga', 'sagu', 'sahabat', 'sahaja', 'saham', 'sahang', 'sahaya', 'sahih', 'sahir',
  'sahur', 'sahut', 'saing', 'sains', 'sajak', 'sajen', 'saji', 'sakal', 'sakar', 'sakat',
  'sake', 'sakit', 'saksama', 'saksi', 'sakti', 'saku', 'salah', 'salak', 'salam', 'salat',
  'saldo', 'saleh', 'salib', 'salin', 'saling', 'salip', 'salju', 'salon', 'salto', 'salur',
  'salut', 'sama', 'samar', 'sambal', 'sambang', 'sambar', 'sambat', 'sambil', 'sambung', 'sambut',
  'sampah', 'sampai', 'sampan', 'sampar', 'sampat', 'samping', 'sampo', 'sampul', 'samudra', 'samun',
  'sana', 'sanak', 'sandal', 'sandang', 'sandar', 'sandi', 'sandung', 'sang', 'sangat', 'sangga',
  'sanggar', 'sanggul', 'sanggup', 'sangka', 'sangkal', 'sangkar', 'sangkur', 'sangkut', 'sangsi', 'sanjak',
  'sanjung', 'sanksi', 'santai', 'santan', 'santap', 'santet', 'santo', 'santri', 'santun', 'sapa',
  'sapi', 'sapih', 'sapta', 'sapu', 'saput', 'sara', 'saraf', 'saran', 'sarana', 'sarang',
  'sarap', 'sarapan', 'sarat', 'sari', 'saring', 'sarjana', 'saru', 'sarung', 'sasak', 'sasar',
  'sastra', 'satelit', 'satir', 'satpam', 'satria', 'satu', 'satwa', 'saudagar', 'saudara', 'sauh',
  'sauna', 'saus', 'sawab', 'sawah', 'sawan', 'sawar', 'sawi', 'sawit', 'sawo', 'saya',
  'sayang', 'sayap', 'sayat', 'sayembara', 'sayu', 'sayup', 'sayur', 'sebab', 'sebai', 'sebal',
  'sebar', 'sebat', 'sebel', 'sebelah', 'seberang', 'sebut', 'sedan', 'sedang', 'sedap', 'sedekah',
  'sederhana', 'sedia', 'sedih', 'sedikit', 'sedot', 'seduh', 'segan', 'segar', 'segel', 'segera',
  'segi', 'sehat', 'sejak', 'sejarah', 'sejati', 'sejuk', 'seka', 'sekadar', 'sekali', 'sekam',
  'sekap', 'sekar', 'sekat', 'sekelumit', 'sekian', 'sekilas', 'sekitar', 'sekoci', 'sekolah', 'sekop',
  'sekretaris', 'seksama', 'sekte', 'sektor', 'sekutu', 'sela', 'selada', 'selai', 'selain', 'selak',
  'selalu', 'selam', 'selamat', 'selang', 'selaput', 'selar', 'selaras', 'selasa', 'selat', 'selatan',
  'seleksi', 'selendang', 'selenggara', 'selera', 'selesai', 'selewat', 'selia', 'selidik', 'selimut', 'seling',
  'selip', 'selir', 'selisih', 'seloka', 'selokan', 'selop', 'seloroh', 'seluang', 'selubung', 'seluduk',
  'seluk', 'seluler', 'selundup', 'seluruh', 'semak', 'semakin', 'semangat', 'semangka', 'semarak', 'semata',
  'semayam', 'sembab', 'sembah', 'sembako', 'sembam', 'sembarang', 'sembelih', 'sember', 'sembilan', 'sembilu',
  'semboyan', 'sembrono', 'sembuh', 'sembul', 'sembunyi', 'sembur', 'semen', 'semena', 'semenanjung', 'sementara',
  'semerbak', 'semesta', 'semester', 'semi', 'seminar', 'semoga', 'sempak', 'sempat', 'sempil', 'sempit',
  'sempoa', 'semprot', 'sempurna', 'semrawut', 'semua', 'semut', 'senam', 'senang', 'senantiasa', 'senapan',
  'senar', 'senat', 'senayan', 'senda', 'sendal', 'sendat', 'sendawa', 'sendi', 'sendiri', 'sendok',
  'sendu', 'sengaja', 'sengal', 'sengat', 'sengau', 'senget', 'sengit', 'sengkang', 'sengketa', 'sengon',
  'sengsara', 'seni', 'seniman', 'senin', 'senior', 'senja', 'senjata', 'senonoh', 'sensasi', 'sensor',
  'sensus', 'sentak', 'sentuh', 'sentul', 'senyap', 'senyum', 'sepak', 'sepakat', 'sepakbola', 'sepadan',
  'sepatu', 'sepeda', 'sepele', 'seperti', 'sepi', 'sepih', 'sepuluh', 'sepupu', 'serah', 'serai',
  'serak', 'seram', 'serambi', 'serampangan', 'serang', 'serangga', 'serangkai', 'serani', 'serap', 'serasah',
  'serasi', 'serat', 'serba', 'serban', 'serbat', 'serbet', 'serbu', 'serbuk', 'serdadu', 'seret',
  'sergap', 'seri', 'serigala', 'serikat', 'sering', 'serius', 'sermon', 'seroja', 'serok', 'serong',
  'serpih', 'serta', 'sertifikat', 'seru', 'seruan', 'seruling', 'serumpun', 'seruni', 'serut', 'sesak',
  'sesal', 'sesat', 'sesepuh', 'sesuai', 'setan', 'setara', 'setel', 'setelah', 'seterika', 'seteru',
  'setia', 'setiap', 'setir', 'setuju', 'sewa', 'sewaktu', 'sial', 'siam', 'siang', 'siap',
  'siapa', 'siar', 'siasat', 'sibuk', 'sidak', 'sidang', 'sidik', 'sifat', 'sigap', 'signifikan',
  'sihir', 'sikap', 'sikat', 'siklus', 'siksa', 'siku', 'sikut', 'sila', 'silah', 'silam',
  'silang', 'silap', 'silat', 'silaturahmi', 'silau', 'silih', 'silinder', 'siluman', 'simak', 'simbah',
  'simbol', 'simfoni', 'simpang', 'simpan', 'simpati', 'simpel', 'simpuh', 'simpul', 'simulasi', 'sinar',
  'sinden', 'sindir', 'sindrom', 'singa', 'singgah', 'singgasana', 'singgung', 'singkap', 'singkat', 'singkir',
  'singkong', 'singsing', 'sini', 'sinis', 'sinonim', 'sinopsis', 'sintesis', 'sinyal', 'sipil', 'sipit',
  'siput', 'sirah', 'siram', 'sirap', 'sirat', 'sirene', 'sirih', 'sirik', 'sirip', 'sirna',
  'siroop', 'sirup', 'sisa', 'sisih', 'sisik', 'sisip', 'sisir', 'sista', 'sistem', 'siswi',
  'siswa', 'sita', 'siti', 'situ', 'situasi', 'situs', 'siul', 'siuman', 'siwa', 'skala',
  'skema', 'skenario', 'skor', 'skripsi', 'slogan', 'soal', 'sobat', 'sobek', 'soda', 'sodok',
  'sodor', 'sofa', 'sogan', 'sogok', 'sohor', 'soko', 'sokong', 'solak', 'solat', 'soleh',
  'solid', 'solo', 'solusi', 'sombong', 'sondir', 'songket', 'songong', 'songsong', 'sontak', 'sop',
  'sopan', 'sopir', 'sorak', 'sore', 'sorga', 'sorong', 'sorot', 'sosial', 'sosok', 'soto',
  'spanduk', 'spasi', 'spesial', 'spesies', 'spidol', 'spion', 'spiral', 'spirit', 'sponsor', 'sportif',
  'stabil', 'stadion', 'staf', 'stamina', 'standar', 'stasiun', 'status', 'stempel', 'stiker', 'stok',
  'stres', 'struktur', 'studio', 'studi', 'suai', 'suak', 'suaka', 'suam', 'suami', 'suap',
  'suar', 'suara', 'suasana', 'suatu', 'subuh', 'subur', 'suci', 'sudah', 'sudi', 'sudut',
  'sufi', 'sugar', 'sugih', 'suguh', 'suhu', 'sujud', 'suka', 'sukacita', 'sukar', 'sukarela',
  'sukat', 'sukma', 'sukses', 'suku', 'sula', 'sulam', 'sulap', 'sulit', 'sultan', 'sulu',
  'suluh', 'sulung', 'sulur', 'sulut', 'sumbang', 'sumbar', 'sumbat', 'sumber', 'sumbing', 'sumbu',
  'sumpah', 'sumpal', 'sumpit', 'sumsum', 'sumur', 'sunah', 'sunan', 'sunat', 'sundul', 'sungai',
  'sungguh', 'sungkan', 'sungkem', 'sungkur', 'sungkup', 'sungut', 'sunti', 'suntik', 'sunting', 'suntuk',
  'sunyi', 'supaya', 'supel', 'super', 'supir', 'suplai', 'supremasi', 'surah', 'surai', 'suram',
  'surat', 'surau', 'surga', 'suri', 'surplus', 'suruh', 'surup', 'surut', 'surya', 'susah',
  'susila', 'suster', 'susu', 'susuk', 'susul', 'susun', 'susup', 'susur', 'susut', 'sutera',
  'sutra', 'sutradara', 'suuzan', 'swasta', 'syah', 'syahadat', 'syahdu', 'syahid', 'syair', 'syak',
  'syarat', 'syariah', 'syariat', 'syukur', 'syurga',
  // T
  'taat', 'tabah', 'tabak', 'tabal', 'tabiat', 'tabib', 'tabik', 'tabir', 'tablet', 'tabok',
  'tabrak', 'tabu', 'tabuh', 'tabung', 'tabur', 'tadah', 'tadi', 'tafakur', 'tafsir', 'tagih',
  'tahan', 'tahap', 'tahu', 'tahun', 'tajam', 'tajin', 'tajuk', 'tajur', 'tajwid', 'takar',
  'takat', 'takbir', 'takdir', 'takhta', 'takjub', 'takluk', 'takrif', 'takrim', 'taksi', 'taksir',
  'taktik', 'takut', 'takwa', 'takzim', 'tala', 'talak', 'talang', 'talas', 'talen', 'talenta',
  'tali', 'taluk', 'tamak', 'tamam', 'taman', 'tamat', 'tambah', 'tambak', 'tambal', 'tambang',
  'tambat', 'tambun', 'tambung', 'tambur', 'tampak', 'tampan', 'tampar', 'tampas', 'tampi', 'tampil',
  'tampik', 'tampuk', 'tampung', 'tamsil', 'tamu', 'tanah', 'tanak', 'tanam', 'tancap', 'tanda',
  'tandang', 'tandas', 'tandem', 'tanding', 'tanduk', 'tandus', 'tang', 'tangan', 'tangga', 'tanggal',
  'tanggap', 'tangguh', 'tanggung', 'tangis', 'tangkai', 'tangkal', 'tangkap', 'tangkas', 'tangki', 'tangkis',
  'tangkur', 'tangkup', 'tangsi', 'tani', 'tanjak', 'tanjung', 'tanpa', 'tantang', 'tante', 'tanya',
  'tapa', 'tapai', 'tapak', 'tapal', 'tapi', 'tapis', 'taplak', 'tara', 'taraf', 'tarbiyah',
  'tarif', 'tarik', 'taring', 'tarub', 'taruh', 'taruna', 'tarung', 'tas', 'tasamuh', 'tasawuf',
  'tasbih', 'tasik', 'tata', 'tatah', 'tatakan', 'tatap', 'tatkala', 'tato', 'taubat', 'taufan',
  'taufik', 'tauge', 'tauhid', 'taut', 'tawa', 'tawaduk', 'tawakal', 'tawan', 'tawar', 'tawas',
  'tawon', 'tayang', 'tayib', 'tebah', 'tebak', 'tebal', 'tebang', 'tebar', 'tebas', 'tebat',
  'tebeng', 'tebing', 'tebok', 'tebus', 'teduh', 'tega', 'tegak', 'tegal', 'tegang', 'tegap',
  'tegar', 'tegas', 'tegel', 'tegor', 'teguh', 'teguk', 'tegur', 'teh', 'teka', 'tekad',
  'tekak', 'tekan', 'tekap', 'tekat', 'teke', 'tekek', 'teken', 'teklek', 'teknik', 'teknis',
  'teknologi', 'teko', 'tekuk', 'tekun', 'tekur', 'tela', 'telaah', 'teladan', 'telaga', 'telah',
  'telak', 'telan', 'telang', 'telanjur', 'telantar', 'telapak', 'telat', 'telaten', 'tele', 'teledor',
  'telepon', 'teleskop', 'televisi', 'telik', 'teliti', 'telor', 'teluk', 'telung', 'telunjuk', 'telur',
  'telusur', 'tema', 'teman', 'tembaga', 'tembak', 'tembakau', 'tembang', 'tembel', 'tembok', 'tembus',
  'tempa', 'tempah', 'tempat', 'tempayan', 'tempel', 'tempeleng', 'temperamen', 'tempik', 'templat', 'tempo',
  'tempoh', 'tempong', 'tempuh', 'tempur', 'tempura', 'temu', 'temui', 'tenaga', 'tenang', 'tenar',
  'tenda', 'tendang', 'tendas', 'tengadah', 'tengah', 'tenggang', 'tenggara', 'tenggelam', 'tengger', 'tenggorokan',
  'tengik', 'tengkar', 'tengking', 'tengkleng', 'tengkok', 'tengkorak', 'tengku', 'tengkurap', 'tengok', 'tengu',
  'tenis', 'tenong', 'tentang', 'tentara', 'tenteram', 'tentu', 'tenun', 'teori', 'tepak', 'tepas',
  'tepat', 'tepi', 'tepis', 'tepuk', 'tepung', 'tera', 'terak', 'terang', 'terangkai', 'teras',
  'terasi', 'teratai', 'terawang', 'terbang', 'terbit', 'terima', 'terjal', 'terjang', 'terjemah', 'terjun',
  'terka', 'terkam', 'terkapar', 'terkena', 'terkenal', 'terkulai', 'terlalu', 'terlampau', 'terlantar', 'terlebih',
  'terlena', 'terlihat', 'termakan', 'terminal', 'termos', 'ternak', 'ternyata', 'terobos', 'terompet', 'terong',
  'teropong', 'teror', 'teroris', 'terowongan', 'terpa', 'terpal', 'terpana', 'terpanggang', 'terpaksa', 'terpenting',
  'terperanjat', 'terpesona', 'terpisah', 'tersangka', 'tersedia', 'tersebut', 'tersenyum', 'tersesat', 'tersirat', 'tersisa',
  'tertawa', 'tertib', 'tertuju', 'tertulis', 'tertutup', 'terubuk', 'terumbu', 'terung', 'terus', 'terwelu',
  'tes', 'tesis', 'tetak', 'tetangga', 'tetap', 'tetapi', 'tetas', 'tetek', 'tetes', 'tetua',
  'tewas', 'tiada', 'tiang', 'tiap', 'tiara', 'tiba', 'tiban', 'tidak', 'tidur', 'tiga',
  'tikai', 'tikam', 'tikar', 'tiket', 'tikung', 'tikus', 'tilam', 'tilang', 'tilik', 'timah',
  'timang', 'timba', 'timbal', 'timbang', 'timbau', 'timbul', 'timbun', 'timpa', 'timpal', 'timpang',
  'timpuk', 'timpul', 'timun', 'timur', 'tindak', 'tindas', 'tindih', 'tindik', 'tinggal', 'tinggi',
  'tingkah', 'tingkal', 'tingkap', 'tingkat', 'tingkeb', 'tingting', 'tinja', 'tinjau', 'tinju', 'tinta',
  'tip', 'tipe', 'tipis', 'tipu', 'tirah', 'tirai', 'tiram', 'tiri', 'tirta', 'tiru',
  'tisik', 'titah', 'titik', 'titip', 'titir', 'titis', 'tiup', 'tiwas', 'tobat', 'toblos',
  'todong', 'toga', 'togel', 'togok', 'toh', 'tohok', 'tokek', 'toko', 'tokoh', 'tokok',
  'tolak', 'toleh', 'toleran', 'tolok', 'tolol', 'tolong', 'tomat', 'tombak', 'tombol', 'tombok',
  'tompel', 'tong', 'tonggak', 'tonggeret', 'tongkat', 'tongkol', 'tongkrong', 'tongol', 'tongtong', 'tonjok',
  'tonjol', 'tonton', 'topan', 'topang', 'topeng', 'topi', 'topik', 'topografi', 'torak', 'toreh',
  'total', 'totok', 'tragedi', 'traktor', 'transisi', 'trauma', 'trayek', 'tren', 'trik', 'triliun',
  'trio', 'tripleks', 'trofi', 'trotoar', 'truk', 'tua', 'tuah', 'tuai', 'tuak', 'tualang',
  'tuan', 'tuang', 'tuas', 'tuba', 'tubi', 'tubruk', 'tubuh', 'tuduh', 'tudung', 'tugal',
  'tugas', 'tugu', 'tuhan', 'tuju', 'tujuh', 'tukak', 'tukang', 'tukar', 'tukik', 'tukuk',
  'tukul', 'tulah', 'tulang', 'tular', 'tulen', 'tuli', 'tulis', 'tulus', 'tuma', 'tumbal',
  'tumbang', 'tumben', 'tumbu', 'tumbuh', 'tumbuk', 'tumis', 'tumit', 'tumpah', 'tumpak', 'tumpang',
  'tumpas', 'tumpat', 'tumpeng', 'tumpu', 'tumpuk', 'tumpul', 'tuna', 'tunai', 'tunang', 'tunas',
  'tunda', 'tunduk', 'tundra', 'tungau', 'tunggak', 'tunggal', 'tunggang', 'tunggik', 'tunggu', 'tunggul',
  'tungkai', 'tungku', 'tunjang', 'tunjuk', 'tunjum', 'tuntas', 'tuntun', 'tuntut', 'tupai', 'turah',
  'turap', 'turban', 'turis', 'turun', 'turut', 'tusuk', 'tutur', 'tutup', 'tutut',
  // U
  'uban', 'ubah', 'ubar', 'ubi', 'ubin', 'ubub', 'ubun', 'ubur', 'ucap', 'uda',
  'udak', 'udang', 'udar', 'udara', 'udik', 'uduh', 'udul', 'ufuk', 'ugahari', 'ugal',
  'ujar', 'uji', 'ujian', 'ujung', 'ukir', 'ukiran', 'ukur', 'ukuran', 'ulah', 'ulam',
  'ulama', 'ulang', 'ular', 'ulas', 'ulat', 'ulek', 'ulem', 'uler', 'ulet', 'uli',
  'ulir', 'ulung', 'ulur', 'umat', 'umbai', 'umban', 'umbar', 'umbi', 'umbran', 'umbul',
  'umpama', 'umpan', 'umpat', 'umpet', 'umum', 'umur', 'unam', 'uncang', 'undang', 'undi',
  'unduh', 'undur', 'unggal', 'unggas', 'unggul', 'unggun', 'ungkai', 'ungkak', 'ungkap', 'ungkit',
  'ungsi', 'ungu', 'uni', 'unik', 'union', 'unit', 'universitas', 'unjam', 'unjuk', 'unjur',
  'unsur', 'unta', 'untai', 'untal', 'unting', 'untuk', 'untung', 'untut', 'upacara', 'upah',
  'upak', 'upaya', 'upeti', 'upik', 'uraian', 'urai', 'urak', 'uranium', 'urap', 'urat',
  'urban', 'urgen', 'uri', 'urip', 'urna', 'uruk', 'urung', 'urus', 'urusan', 'urut',
  'usah', 'usaha', 'usai', 'usak', 'usam', 'usang', 'usap', 'usat', 'usia', 'usik',
  'usil', 'usir', 'uskup', 'usrek', 'ustad', 'ustaz', 'usuk', 'usul', 'usung', 'usus',
  'usut', 'utama', 'utang', 'utara', 'utas', 'utuh', 'utus', 'utusan', 'uzur',
  // V
  'vakum', 'valid', 'vampir', 'vanili', 'variasi', 'varitas', 'vas', 'vektor', 'ventilasi', 'verbal',
  'verifikasi', 'versi', 'vertikal', 'veteran', 'video', 'vila', 'vaksin', 'violet', 'viral', 'virus',
  'visa', 'visi', 'vital', 'vitamin', 'vokal', 'voli', 'volt', 'volume', 'vonis', 'voting',
  // W
  'wabah', 'wadah', 'waduk', 'wafat', 'wahai', 'wahana', 'wahid', 'wahyu', 'wajah', 'wajan',
  'wajar', 'wajib', 'wajik', 'wakaf', 'wakil', 'waktu', 'walau', 'walet', 'wali', 'walikota',
  'waluh', 'wangi', 'wangsa', 'wangsit', 'wanita', 'wanti', 'warak', 'waralaba', 'waras', 'warga',
  'waria', 'waris', 'warisan', 'warna', 'warta', 'wartawan', 'waru', 'warung', 'wasit', 'wasiat',
  'waspada', 'wastafel', 'waswas', 'watak', 'watas', 'waton', 'watu', 'wau', 'wawancara', 'wawas',
  'wawasan', 'wayang', 'wazir', 'web', 'wedang', 'weduk', 'wejang', 'welas', 'weling', 'wenang',
  'wibawa', 'wicara', 'widuri', 'wig', 'wijen', 'wijaya', 'wikhayah', 'wilayah', 'wilis', 'windu',
  'wirausaha', 'wiraswasta', 'wirid', 'wisata', 'wisma', 'wisuda', 'witir', 'wiwitan', 'wiyata', 'wong',
  'wreda', 'wujud', 'wukuf', 'wulan', 'wulu', 'wungkul', 'wungu', 'wurung',
  // X
  'xenon', 'xilem',
  // Y
  'yaitu', 'yakin', 'yakni', 'yakut', 'yang', 'yasin', 'yatim', 'yayasan', 'yodium', 'yoga',
  'yoghurt', 'yudha', 'yudisium', 'yuran', 'yuris', 'yustisi',
  // Z
  'zakat', 'zalim', 'zaman', 'zamrud', 'zarah', 'zat', 'ziarah', 'zikir', 'zina', 'zodiak', 'zona', 'zoologi', 'zuhur',
];

const DICT_SET = new Set(SAMBUNG_KATA_DICT);

function nextSeatInList(seats: number[], curSeat: number, skipSeats: Set<number> = new Set()): number {
  const ordered = seats.filter((s) => !skipSeats.has(s)).sort((a, b) => a - b);
  if (ordered.length === 0) return curSeat;
  const idx = ordered.indexOf(curSeat);
  if (idx === -1) return ordered[0];
  return ordered[(idx + 1) % ordered.length];
}

// ============================================================================
// 1. ENGINE SAMBUNG KATA (2, 3, ATAU 4 PEMAIN)
// ============================================================================
const STARTING_WORDS = ['nusantara', 'matahari', 'pelangi', 'bahagia', 'sahabat', 'kencana', 'harapan'];

export function createInitialSambungKata(
  players: RoomPlayer[],
  maxSlots: 2 | 3 | 4
): SambungKataState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const starter = STARTING_WORDS[Math.floor(Math.random() * STARTING_WORDS.length)];
  const lives: Record<number, number> = {};
  const scores: Record<number, number> = {};
  for (const s of activeSeats) {
    lives[s] = 3;
    scores[s] = 0;
  }
  const requiredStart = starter.slice(-1).toUpperCase();
  const firstSeat = activeSeats[0] ?? 0;

  return {
    activeSeats,
    maxSlots,
    currentSeat: firstSeat,
    eliminatedSeats: [],
    lives,
    scores,
    requiredStart,
    currentWord: starter.toUpperCase(),
    usedWords: [starter],
    history: [{ seat: -1, word: starter.toUpperCase(), points: 0 }],
    roundCount: 1,
    winnerSeat: null,
    statusMessage: `Kata awal "${starter.toUpperCase()}" → Pemain ${firstSeat + 1} lanjutkan huruf "${requiredStart}"!`,
  };
}

function isPlausibleIndonesianWord(clean: string): { ok: boolean; bonus: number; reason?: string } {
  if (!/^[a-z]+$/.test(clean)) {
    return { ok: false, bonus: 0, reason: 'Gunakan hanya huruf A-Z tanpa spasi atau angka.' };
  }
  if (clean.length < 3) {
    return { ok: false, bonus: 0, reason: 'Kata minimal terdiri dari 3 huruf.' };
  }
  if (clean.length > 20) {
    return { ok: false, bonus: 0, reason: 'Kata terlalu panjang (maksimal 20 huruf).' };
  }
  if (DICT_SET.has(clean)) {
    return { ok: true, bonus: 6 };
  }
  // Validasi kata Indonesia wajar jika di luar daftar cepat: punya huruf vokal dan tidak asal ketik berulang
  if (!/[aiueo]/.test(clean) || /(.)\1\1/.test(clean)) {
    return { ok: false, bonus: 0, reason: 'Masukkan kata bahasa Indonesia yang valid.' };
  }
  return { ok: true, bonus: 0 };
}

export function applySambungKataAction(
  state: SambungKataState,
  seat: number,
  action: Record<string, unknown>
): boolean {
  if (state.winnerSeat !== null || state.currentSeat !== seat) return false;
  const eliminatedSet = new Set(state.eliminatedSeats);

  if (action.type === 'pass') {
    const nextLife = Math.max(0, (state.lives[seat] ?? 1) - 1);
    state.lives[seat] = nextLife;
    if (nextLife <= 0) {
      eliminatedSet.add(seat);
      state.eliminatedSeats = Array.from(eliminatedSet);
    }

    const alive = state.activeSeats.filter((s) => !eliminatedSet.has(s));
    if (alive.length <= 1) {
      let winSeat = alive[0] ?? seat;
      if (alive.length === 0) {
        winSeat = seat;
      }
      state.winnerSeat = winSeat;
      state.statusMessage = `Pemain ${winSeat + 1} bertahan paling akhir dan Menang Sambung Kata!`;
      return true;
    }

    const nextSeat = nextSeatInList(state.activeSeats, seat, eliminatedSet);
    state.currentSeat = nextSeat;
    state.statusMessage =
      nextLife <= 0
        ? `Pemain ${seat + 1} kehabisan nyawa & tersingkir! Giliran Pemain ${nextSeat + 1} (huruf "${state.requiredStart}").`
        : `Pemain ${seat + 1} melewati giliran (-1 nyawa). Giliran Pemain ${nextSeat + 1} (huruf "${state.requiredStart}").`;
    return true;
  }

  if (action.type === 'submit_word') {
    const clean = String(action.word || '').trim().toLowerCase();
    const expected = state.requiredStart.toLowerCase();

    if (!clean.startsWith(expected)) {
      state.statusMessage = `Kata harus diawali huruf "${state.requiredStart}"!`;
      return false;
    }
    if (state.usedWords.includes(clean)) {
      state.statusMessage = `Kata "${clean.toUpperCase()}" sudah dipakai di ronde ini!`;
      return false;
    }
    const check = isPlausibleIndonesianWord(clean);
    if (!check.ok) {
      state.statusMessage = check.reason || 'Kata tidak valid.';
      return false;
    }

    const gained = 10 + clean.length * 2 + check.bonus;
    state.scores[seat] = (state.scores[seat] || 0) + gained;
    state.usedWords.push(clean);
    state.currentWord = clean.toUpperCase();
    state.requiredStart = clean.slice(-1).toUpperCase();
    state.roundCount += 1;
    state.history = [...state.history.slice(-14), { seat, word: clean.toUpperCase(), points: gained }];

    if (state.roundCount >= 28 || state.scores[seat] >= 250) {
      let topSeat = seat;
      let topScore = -1;
      for (const s of state.activeSeats) {
        if (!eliminatedSet.has(s) && (state.scores[s] || 0) > topScore) {
          topScore = state.scores[s] || 0;
          topSeat = s;
        }
      }
      state.winnerSeat = topSeat;
      state.statusMessage = `Pemain ${topSeat + 1} menang Sambung Kata dengan ${topScore} poin!`;
      return true;
    }

    const nextSeat = nextSeatInList(state.activeSeats, seat, eliminatedSet);
    state.currentSeat = nextSeat;
    state.statusMessage = `Pemain ${seat + 1}: "${clean.toUpperCase()}" (+${gained} poin)! Pemain ${nextSeat + 1} sambung huruf "${state.requiredStart}".`;
    return true;
  }

  return false;
}

export function pickSambungKataBotAction(state: SambungKataState): Record<string, unknown> {
  const target = state.requiredStart.toLowerCase();
  const used = new Set(state.usedWords);
  const candidates = SAMBUNG_KATA_DICT.filter(
    (w) => w.startsWith(target) && !used.has(w) && w.length >= 4 && w.length <= 9
  );
  if (candidates.length === 0) {
    const anyMatch = SAMBUNG_KATA_DICT.filter((w) => w.startsWith(target) && !used.has(w));
    if (anyMatch.length === 0) return { type: 'pass' };
    const pick = anyMatch[Math.floor(Math.random() * anyMatch.length)];
    return { type: 'submit_word', word: pick };
  }
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  return { type: 'submit_word', word: pick };
}

// ============================================================================
// 2. ENGINE TEBAK KATA (2, 3, ATAU 4 PEMAIN)
// ============================================================================
interface TebakKataBankItem {
  word: string;
  category: string;
  clue: string;
}

const TEBAK_KATA_BANK: TebakKataBankItem[] = [
  { word: 'KOMODO', category: 'Hewan Nusantara', clue: 'Kadal purba raksasa asli pulau di NTT' },
  { word: 'RENDANG', category: 'Kuliner Indonesia', clue: 'Masakan daging bersantan khas Minangkabau' },
  { word: 'BOROBUDUR', category: 'Wisata & Sejarah', clue: 'Candi Buddha terbesar di dunia berada di Magelang' },
  { word: 'ANGKLUNG', category: 'Musik Tradisional', clue: 'Alat musik bambu khas Jawa Barat yang digoyangkan' },
  { word: 'ORANGUTAN', category: 'Satwa Langka', clue: 'Kera besar berbulu cokelat kemerahan dari Kalimantan & Sumatra' },
  { word: 'MANGGIS', category: 'Buah Tropis', clue: 'Ratu buah berkulit ungu tua dengan isi putih manis' },
  { word: 'GAMELAN', category: 'Seni Tradisional', clue: 'Ansambel alat musik pukul khas Jawa dan Bali' },
  { word: 'KERATON', category: 'Budaya', clue: 'Istana tempat tinggal sultan atau raja di Nusantara' },
  { word: 'PELANGI', category: 'Fenomena Alam', clue: 'Lengkungan tujuh warna yang muncul setelah hujan' },
  { word: 'SAMUDRA', category: 'Geografi', clue: 'Lautan sangat luas yang memisahkan benua' },
  { word: 'GERHANA', category: 'Astronomi', clue: 'Peristiwa tertutupnya sinar matahari atau bulan' },
  { word: 'NELAYAN', category: 'Profesi', clue: 'Pekerja yang mencari ikan di tengah lautan' },
  { word: 'MARTABAK', category: 'Jajanan Populer', clue: 'Kue teflon malam hari versi manis cokelat keju atau telur' },
  { word: 'CENDRAWASIH', category: 'Burung Eksotis', clue: 'Burung surga berbulu indah asal Papua' },
  { word: 'GARUDA', category: 'Lambang Negara', clue: 'Burung mitologi lambang negara Indonesia' },
  { word: 'WAYANG', category: 'Kesenian', clue: 'Pertunjukan boneka bayangan dimainkan seorang dalang' },
  { word: 'DURIAN', category: 'Buah Tropis', clue: 'Raja buah berduri tajam dengan aroma menyengat' },
  { word: 'PEMPEK', category: 'Kuliner Khas', clue: 'Makanan ikan dengan kuah cuko asal Palembang' },
  { word: 'BATIK', category: 'Warisan Budaya', clue: 'Kain bermotif indah dibuat memakai malam dan canting' },
  { word: 'PANCASILA', category: 'Kebangsaan', clue: 'Lima dasar negara Republik Indonesia' },
  { word: 'BROMO', category: 'Gunung Terkenal', clue: 'Gunung berapi dengan lautan pasir luas di Jawa Timur' },
  { word: 'SEMANGKA', category: 'Buah Segar', clue: 'Buah bulat besar hijau bergaris dengan daging merah berair' },
  { word: 'NAKHODA', category: 'Profesi', clue: 'Pemimpin atau kapten yang mengemudikan kapal laut' },
  { word: 'KOMET', category: 'Luar Angkasa', clue: 'Benda langit bercahaya dengan ekor gas panjang' },
  { word: 'RAMBUTAN', category: 'Buah Tropis', clue: 'Buah merah berambut lembut dengan daging manis' },
  { word: 'SATELIT', category: 'Teknologi', clue: 'Wahana pengorbit bumi untuk sinyal komunikasi & cuaca' },
  { word: 'ARSITEK', category: 'Profesi', clue: 'Ahli perancang bentuk dan denah bangunan' },
  { word: 'DERMAGA', category: 'Transportasi', clue: 'Tempat kapal laut bersandar dan menaikkan penumpang' },
];

export interface InternalTebakKataState extends TebakKataState {
  secretWord: string;
  usedPromptIndices: number[];
}

function pickNextPrompt(used: number[]): { item: TebakKataBankItem; index: number } {
  const available = TEBAK_KATA_BANK.map((item, idx) => ({ item, idx })).filter(
    (entry) => !used.includes(entry.idx)
  );
  const pool = available.length > 0 ? available : TEBAK_KATA_BANK.map((item, idx) => ({ item, idx }));
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return { item: chosen.item, index: chosen.idx };
}

export function createInitialTebakKata(
  players: RoomPlayer[],
  maxSlots: 2 | 3 | 4
): InternalTebakKataState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const scores: Record<number, number> = {};
  for (const s of activeSeats) scores[s] = 0;

  const { item, index } = pickNextPrompt([]);
  const firstSeat = activeSeats[0] ?? 0;

  return {
    activeSeats,
    maxSlots,
    currentSeat: firstSeat,
    roundNumber: 1,
    maxRounds: 5,
    category: item.category,
    clue: item.clue,
    secretWord: item.word,
    usedPromptIndices: [index],
    secretLength: item.word.length,
    revealedMask: Array.from({ length: item.word.length }, () => ''),
    guessedLetters: [],
    wrongLetters: [],
    maxWrong: 7,
    scores,
    solvedWord: null,
    roundFinished: false,
    winnerSeat: null,
    statusMessage: `Ronde 1/5 (${item.category}) — Giliran Pemain ${firstSeat + 1} tebak huruf!`,
  };
}

export function sanitizeTebakKataState(internal: InternalTebakKataState): TebakKataState {
  const { secretWord: _secret, usedPromptIndices: _used, ...publicState } = internal;
  return {
    ...publicState,
    revealedMask: [...internal.revealedMask],
    guessedLetters: [...internal.guessedLetters],
    wrongLetters: [...internal.wrongLetters],
    scores: { ...internal.scores },
  };
}

function finalizeTebakKataMatchIfDone(state: InternalTebakKataState): void {
  if (state.roundNumber < state.maxRounds) return;
  let winSeat = state.activeSeats[0] ?? 0;
  let top = -1;
  for (const s of state.activeSeats) {
    if ((state.scores[s] || 0) > top) {
      top = state.scores[s] || 0;
      winSeat = s;
    }
  }
  state.winnerSeat = winSeat;
  state.statusMessage = `Tebak Kata Selesai! Juara: Pemain ${winSeat + 1} (${top} poin)!`;
}

export function applyTebakKataAction(
  state: InternalTebakKataState,
  seat: number,
  action: Record<string, unknown>
): boolean {
  if (state.winnerSeat !== null || state.currentSeat !== seat) return false;

  if (action.type === 'next_round') {
    if (!state.roundFinished || state.roundNumber >= state.maxRounds) return false;
    const { item, index } = pickNextPrompt(state.usedPromptIndices);
    state.usedPromptIndices.push(index);
    state.roundNumber += 1;
    state.category = item.category;
    state.clue = item.clue;
    state.secretWord = item.word;
    state.secretLength = item.word.length;
    state.revealedMask = Array.from({ length: item.word.length }, () => '');
    state.guessedLetters = [];
    state.wrongLetters = [];
    state.solvedWord = null;
    state.roundFinished = false;
    state.currentSeat = nextSeatInList(state.activeSeats, seat);
    state.statusMessage = `Ronde ${state.roundNumber}/${state.maxRounds} (${item.category}) — Giliran Pemain ${state.currentSeat + 1}!`;
    return true;
  }

  if (state.roundFinished) return false;

  if (action.type === 'guess_letter') {
    const letter = String(action.letter || '').trim().toUpperCase().slice(0, 1);
    if (!/^[A-Z]$/.test(letter)) return false;
    if (state.guessedLetters.includes(letter) || state.wrongLetters.includes(letter)) return false;

    let hits = 0;
    for (let i = 0; i < state.secretWord.length; i++) {
      if (state.secretWord[i] === letter) {
        state.revealedMask[i] = letter;
        hits += 1;
      }
    }

    if (hits > 0) {
      state.guessedLetters.push(letter);
      const pts = hits * 15;
      state.scores[seat] = (state.scores[seat] || 0) + pts;
      const allRevealed = state.revealedMask.every((c) => c !== '');
      if (allRevealed) {
        state.scores[seat] = (state.scores[seat] || 0) + 40;
        state.solvedWord = state.secretWord;
        state.roundFinished = true;
        state.statusMessage = `Hebat! Pemain ${seat + 1} menyelesaikan "${state.secretWord}" (+${pts + 40} poin)!`;
        finalizeTebakKataMatchIfDone(state);
      } else {
        state.statusMessage = `Benar! Huruf "${letter}" muncul ${hits}x (+${pts} poin). Pemain ${seat + 1} lanjut!`;
      }
      return true;
    }

    state.wrongLetters.push(letter);
    if (state.wrongLetters.length >= state.maxWrong) {
      state.revealedMask = state.secretWord.split('');
      state.solvedWord = state.secretWord;
      state.roundFinished = true;
      state.statusMessage = `Kesempatan habis! Jawabannya adalah "${state.secretWord}".`;
      finalizeTebakKataMatchIfDone(state);
    } else {
      const nextSeat = nextSeatInList(state.activeSeats, seat);
      state.currentSeat = nextSeat;
      state.statusMessage = `Huruf "${letter}" tidak ada. Giliran Pemain ${nextSeat + 1}.`;
    }
    return true;
  }

  if (action.type === 'guess_word') {
    const guess = String(action.word || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (guess.length < 2) return false;
    if (guess === state.secretWord) {
      const hiddenCount = state.revealedMask.filter((c) => c === '').length;
      const bonus = 40 + hiddenCount * 15;
      state.scores[seat] = (state.scores[seat] || 0) + bonus;
      state.revealedMask = state.secretWord.split('');
      state.solvedWord = state.secretWord;
      state.roundFinished = true;
      state.statusMessage = `TEPAT! Pemain ${seat + 1} menebak "${state.secretWord}" (+${bonus} poin)!`;
      finalizeTebakKataMatchIfDone(state);
      return true;
    }

    state.wrongLetters.push(guess.slice(0, 8));
    if (state.wrongLetters.length >= state.maxWrong) {
      state.revealedMask = state.secretWord.split('');
      state.solvedWord = state.secretWord;
      state.roundFinished = true;
      state.statusMessage = `Kesempatan habis! Jawabannya "${state.secretWord}".`;
      finalizeTebakKataMatchIfDone(state);
    } else {
      const nextSeat = nextSeatInList(state.activeSeats, seat);
      state.currentSeat = nextSeat;
      state.statusMessage = `Tebakan "${guess}" salah! Giliran Pemain ${nextSeat + 1}.`;
    }
    return true;
  }

  return false;
}

const COMMON_INDONESIAN_LETTERS = [
  'A', 'I', 'N', 'E', 'R', 'K', 'T', 'U', 'S', 'M', 'G', 'L', 'D', 'P', 'B', 'O', 'H', 'C', 'J', 'W', 'Y',
];

export function pickTebakKataBotAction(state: InternalTebakKataState): Record<string, unknown> {
  if (state.roundFinished && state.winnerSeat === null) {
    return { type: 'next_round' };
  }
  const tried = new Set([...state.guessedLetters, ...state.wrongLetters]);
  const unrevealedLetters = Array.from(
    new Set(state.secretWord.split('').filter((ch) => !tried.has(ch)))
  );
  // 55% peluang bot memilih huruf yang ada di kata, 45% memilih huruf umum
  if (unrevealedLetters.length > 0 && Math.random() < 0.58) {
    const pick = unrevealedLetters[Math.floor(Math.random() * unrevealedLetters.length)];
    return { type: 'guess_letter', letter: pick };
  }
  const fallback = COMMON_INDONESIAN_LETTERS.filter((l) => !tried.has(l));
  if (fallback.length > 0) {
    return { type: 'guess_letter', letter: fallback[0] };
  }
  return { type: 'guess_letter', letter: 'A' };
}

// ============================================================================
// 3. ENGINE TTS / TEKA-TEKI SILANG (2, 3, ATAU 4 PEMAIN)
// ============================================================================
interface TtsPuzzleClueSpec {
  id: string;
  number: number;
  direction: 'across' | 'down';
  row: number;
  col: number;
  answer: string;
  clue: string;
}

interface TtsPuzzleSpec {
  title: string;
  rows: number;
  cols: number;
  clues: TtsPuzzleClueSpec[];
}

const TTS_PUZZLES: TtsPuzzleSpec[] = [
  {
    title: 'Alam & Nusantara',
    rows: 9,
    cols: 9,
    clues: [
      { id: '1A', number: 1, direction: 'across', row: 0, col: 0, answer: 'MATAHARI', clue: 'Bintang pusat tata surya penerang bumi di siang hari' },
      { id: '1D', number: 1, direction: 'down', row: 0, col: 0, answer: 'MUSIK', clue: 'Seni menyusun nada dan irama yang merdu' },
      { id: '2D', number: 2, direction: 'down', row: 0, col: 2, answer: 'TIKUS', clue: 'Hewan pengerat kecil yang gemar mengerat' },
      { id: '3D', number: 3, direction: 'down', row: 0, col: 4, answer: 'HUTAN', clue: 'Kawasan luas yang ditumbuhi pepohonan lebat' },
      { id: '4D', number: 4, direction: 'down', row: 0, col: 7, answer: 'IKAN', clue: 'Hewan air yang bernapas dengan insang' },
      { id: '5A', number: 5, direction: 'across', row: 2, col: 2, answer: 'KETAWA', clue: 'Ekspresi gembira sambil bersuara ha ha' },
      { id: '6A', number: 6, direction: 'across', row: 4, col: 0, answer: 'KESAN', clue: 'Perasaan atau ingatan mendalam yang tertinggal' },
      { id: '7D', number: 7, direction: 'down', row: 4, col: 3, answer: 'APEL', clue: 'Buah renyah berwarna merah atau hijau' },
      { id: '8D', number: 8, direction: 'down', row: 4, col: 6, answer: 'PANEN', clue: 'Memetik hasil pertanian yang sudah masak' },
      { id: '9A', number: 9, direction: 'across', row: 6, col: 2, answer: 'MEDAN', clue: 'Ibu kota Provinsi Sumatra Utara' },
      { id: '10A', number: 10, direction: 'across', row: 8, col: 4, answer: 'DANA', clue: 'Uang atau biaya yang disediakan untuk keperluan' },
    ],
  },
  {
    title: 'Kehidupan & Sekolah',
    rows: 9,
    cols: 9,
    clues: [
      { id: '1A', number: 1, direction: 'across', row: 0, col: 0, answer: 'SARAPAN', clue: 'Makan pagi sebelum memulai aktivitas harian' },
      { id: '1D', number: 1, direction: 'down', row: 0, col: 0, answer: 'SEPATU', clue: 'Alas kaki dipakai ke sekolah atau kantor' },
      { id: '2D', number: 2, direction: 'down', row: 0, col: 2, answer: 'RUMAH', clue: 'Tempat tinggal keluarga berlindung' },
      { id: '3D', number: 3, direction: 'down', row: 0, col: 4, answer: 'PASAR', clue: 'Tempat bertemunya penjual dan pembeli bertransaksi' },
      { id: '4D', number: 4, direction: 'down', row: 0, col: 6, answer: 'NASI', clue: 'Beras yang sudah ditanak menjadi makanan pokok' },
      { id: '5A', number: 5, direction: 'across', row: 2, col: 4, answer: 'SISWA', clue: 'Murid atau pelajar yang menuntut ilmu di sekolah' },
      { id: '6D', number: 6, direction: 'down', row: 2, col: 8, answer: 'APEL', clue: 'Upacara singkat atau buah segar' },
      { id: '7A', number: 7, direction: 'across', row: 4, col: 2, answer: 'HARI', clue: 'Satuan waktu 24 jam dari pagi hingga malam' },
      { id: '8D', number: 8, direction: 'down', row: 4, col: 5, answer: 'IKAN', clue: 'Lauk bergizi dari sungai maupun laut' },
      { id: '9A', number: 9, direction: 'across', row: 6, col: 2, answer: 'KACANG', clue: 'Biji-bijian gurih bahan bumbu gado-gado' },
      { id: '9D', number: 9, direction: 'down', row: 6, col: 2, answer: 'KAS', clue: 'Tempat menyimpan uang tunai organisasi' },
      { id: '10A', number: 10, direction: 'across', row: 8, col: 0, answer: 'MASA', clue: 'Kurun waktu atau zaman tertentu' },
    ],
  },
  {
    title: 'Teknologi & Ilmu',
    rows: 9,
    cols: 9,
    clues: [
      { id: '1A', number: 1, direction: 'across', row: 0, col: 0, answer: 'KOMPUTER', clue: 'Alat elektronik pengolah data lengkap dengan layar & keyboard' },
      { id: '1D', number: 1, direction: 'down', row: 0, col: 0, answer: 'KAMUS', clue: 'Buku acuan berisi daftar kata dan artinya' },
      { id: '2D', number: 2, direction: 'down', row: 0, col: 2, answer: 'MESIN', clue: 'Perkakas mekanik penggerak kendaraan atau pabrik' },
      { id: '3D', number: 3, direction: 'down', row: 0, col: 4, answer: 'UDARA', clue: 'Campuran gas oksigen dan nitrogen yang kita hirup' },
      { id: '4D', number: 4, direction: 'down', row: 0, col: 6, answer: 'EMAS', clue: 'Logam mulia kuning mengilap bernilai tinggi' },
      { id: '5A', number: 5, direction: 'across', row: 2, col: 4, answer: 'AKAR', clue: 'Bagian tumbuhan di dalam tanah penyerap air' },
      { id: '6D', number: 6, direction: 'down', row: 2, col: 7, answer: 'RATU', clue: 'Pemimpin perempuan sebuah kerajaan' },
      { id: '7A', number: 7, direction: 'across', row: 4, col: 0, answer: 'SENJA', clue: 'Waktu sore saat matahari hendak terbenam' },
      { id: '8A', number: 8, direction: 'across', row: 5, col: 5, answer: 'IBU', clue: 'Orang tua wanita yang melahirkan kita' },
      { id: '8D', number: 8, direction: 'down', row: 5, col: 5, answer: 'ILMU', clue: 'Pengetahuan tentang suatu bidang yang disusun bersistem' },
      { id: '9A', number: 9, direction: 'across', row: 7, col: 2, answer: 'ALAM', clue: 'Segala yang ada di langit dan bumi ciptaan Tuhan' },
      { id: '10A', number: 10, direction: 'across', row: 8, col: 5, answer: 'USIA', clue: 'Lama waktu hidup seseorang sejak lahir' },
    ],
  },
];

export interface InternalTtsState extends TtsState {
  answerGrid: Record<string, string>;
  solvedClueMap: Record<string, number>;
}

function buildPuzzleStructures(spec: TtsPuzzleSpec): {
  layout: string[];
  numbers: Record<string, number>;
  answerGrid: Record<string, string>;
  clues: TtsClueItem[];
} {
  const grid: string[][] = Array.from({ length: spec.rows }, () =>
    Array.from({ length: spec.cols }, () => '#')
  );
  const numbers: Record<string, number> = {};
  const answerGrid: Record<string, string> = {};

  for (const c of spec.clues) {
    numbers[`${c.row},${c.col}`] = c.number;
    for (let i = 0; i < c.answer.length; i++) {
      const r = c.direction === 'across' ? c.row : c.row + i;
      const col = c.direction === 'across' ? c.col + i : c.col;
      grid[r][col] = '.';
      answerGrid[`${r},${col}`] = c.answer[i];
    }
  }

  const clues: TtsClueItem[] = spec.clues.map((c) => ({
    id: c.id,
    number: c.number,
    direction: c.direction,
    row: c.row,
    col: c.col,
    length: c.answer.length,
    clue: c.clue,
    solved: false,
    solvedBySeat: null,
  }));

  return {
    layout: grid.map((row) => row.join('')),
    numbers,
    answerGrid,
    clues,
  };
}

export function createInitialTts(
  players: RoomPlayer[],
  maxSlots: 2 | 3 | 4
): InternalTtsState {
  const activeSeats = players.map((p) => p.seatIndex).sort((a, b) => a - b);
  const puzzleIndex = Math.floor(Math.random() * TTS_PUZZLES.length);
  const spec = TTS_PUZZLES[puzzleIndex];
  const { layout, numbers, answerGrid, clues } = buildPuzzleStructures(spec);

  const scores: Record<number, number> = {};
  for (const s of activeSeats) scores[s] = 0;

  // Beri 2 huruf pembuka gratis agar papan langsung nyaman dimainkan
  const filledGrid: Record<string, string> = {};
  const firstClue = clues[0];
  if (firstClue) {
    const key0 = `${firstClue.row},${firstClue.col}`;
    filledGrid[key0] = answerGrid[key0];
  }
  const secondClue = clues[1];
  if (secondClue) {
    const r = secondClue.direction === 'across' ? secondClue.row : secondClue.row + secondClue.length - 1;
    const c = secondClue.direction === 'across' ? secondClue.col + secondClue.length - 1 : secondClue.col;
    const keyEnd = `${r},${c}`;
    filledGrid[keyEnd] = answerGrid[keyEnd];
  }

  const firstSeat = activeSeats[0] ?? 0;

  return {
    activeSeats,
    maxSlots,
    currentSeat: firstSeat,
    puzzleIndex,
    puzzleTitle: spec.title,
    rows: spec.rows,
    cols: spec.cols,
    layout,
    numbers,
    filledGrid,
    clues,
    scores,
    answerGrid,
    solvedClueMap: {},
    winnerSeat: null,
    statusMessage: `TTS "${spec.title}" — Giliran Pemain ${firstSeat + 1} menjawab soal!`,
  };
}

export function sanitizeTtsState(internal: InternalTtsState): TtsState {
  const { answerGrid: _ans, solvedClueMap: _map, ...publicState } = internal;
  return {
    ...publicState,
    filledGrid: { ...internal.filledGrid },
    clues: internal.clues.map((c) => ({ ...c })),
    scores: { ...internal.scores },
  };
}

function getClueExpectedAnswer(state: InternalTtsState, clue: TtsClueItem): string {
  let ans = '';
  for (let i = 0; i < clue.length; i++) {
    const r = clue.direction === 'across' ? clue.row : clue.row + i;
    const c = clue.direction === 'across' ? clue.col + i : clue.col;
    ans += state.answerGrid[`${r},${c}`] || '';
  }
  return ans;
}

function syncSolvedCluesAndWinner(state: InternalTtsState, actorSeat: number): number {
  let newlyCompleted = 0;
  for (const clue of state.clues) {
    if (clue.solved) continue;
    let complete = true;
    for (let i = 0; i < clue.length; i++) {
      const r = clue.direction === 'across' ? clue.row : clue.row + i;
      const c = clue.direction === 'across' ? clue.col + i : clue.col;
      const k = `${r},${c}`;
      if (state.filledGrid[k] !== state.answerGrid[k]) {
        complete = false;
        break;
      }
    }
    if (complete) {
      clue.solved = true;
      clue.solvedBySeat = actorSeat;
      state.solvedClueMap[clue.id] = actorSeat;
      newlyCompleted += 1;
    }
  }

  const allSolved = state.clues.every((c) => c.solved);
  if (allSolved) {
    let winSeat = state.activeSeats[0] ?? actorSeat;
    let bestScore = -1;
    for (const s of state.activeSeats) {
      if ((state.scores[s] || 0) > bestScore) {
        bestScore = state.scores[s] || 0;
        winSeat = s;
      }
    }
    state.winnerSeat = winSeat;
    state.statusMessage = `Semua kotak TTS terisi! Juara: Pemain ${winSeat + 1} (${bestScore} poin)!`;
  }
  return newlyCompleted;
}

export function applyTtsAction(
  state: InternalTtsState,
  seat: number,
  action: Record<string, unknown>
): boolean {
  if (state.winnerSeat !== null || state.currentSeat !== seat) return false;

  if (action.type === 'answer_clue') {
    const clueId = String(action.clueId || '').trim();
    const rawAns = String(action.answer || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    const clue = state.clues.find((c) => c.id === clueId);
    if (!clue || clue.solved || rawAns.length === 0) return false;

    const expected = getClueExpectedAnswer(state, clue);
    if (rawAns === expected) {
      let emptyFilled = 0;
      for (let i = 0; i < clue.length; i++) {
        const r = clue.direction === 'across' ? clue.row : clue.row + i;
        const c = clue.direction === 'across' ? clue.col + i : clue.col;
        const k = `${r},${c}`;
        if (!state.filledGrid[k]) emptyFilled += 1;
        state.filledGrid[k] = state.answerGrid[k];
      }
      const gained = 20 + emptyFilled * 8;
      state.scores[seat] = (state.scores[seat] || 0) + gained;
      syncSolvedCluesAndWinner(state, seat);
      if (state.winnerSeat === null) {
        state.statusMessage = `Benar! "${expected}" (${clue.number} ${clue.direction === 'across' ? 'Mendatar' : 'Menurun'}) +${gained} poin! Pemain ${seat + 1} lanjut!`;
      }
      return true;
    }

    const nextSeat = nextSeatInList(state.activeSeats, seat);
    state.currentSeat = nextSeat;
    state.statusMessage = `Jawaban "${rawAns}" kurang tepat. Giliran Pemain ${nextSeat + 1}.`;
    return true;
  }

  if (action.type === 'guess_cell') {
    const row = Number(action.row);
    const col = Number(action.col);
    const letter = String(action.letter || '').trim().toUpperCase().slice(0, 1);
    const k = `${row},${col}`;
    const expected = state.answerGrid[k];
    if (!expected || !/^[A-Z]$/.test(letter) || state.filledGrid[k] === expected) return false;

    if (letter === expected) {
      state.filledGrid[k] = expected;
      const completed = syncSolvedCluesAndWinner(state, seat);
      const gained = 10 + completed * 15;
      state.scores[seat] = (state.scores[seat] || 0) + gained;
      if (state.winnerSeat === null) {
        state.statusMessage = `Huruf "${letter}" tepat! (+${gained} poin). Pemain ${seat + 1} lanjut!`;
      }
      return true;
    }

    const nextSeat = nextSeatInList(state.activeSeats, seat);
    state.currentSeat = nextSeat;
    state.statusMessage = `Huruf "${letter}" bukan di kotak itu. Giliran Pemain ${nextSeat + 1}.`;
    return true;
  }

  if (action.type === 'reveal_hint_cell') {
    const clueId = String(action.clueId || '').trim();
    const clue = state.clues.find((c) => c.id === clueId && !c.solved) || state.clues.find((c) => !c.solved);
    if (!clue) return false;
    for (let i = 0; i < clue.length; i++) {
      const r = clue.direction === 'across' ? clue.row : clue.row + i;
      const c = clue.direction === 'across' ? clue.col + i : clue.col;
      const k = `${r},${c}`;
      if (!state.filledGrid[k]) {
        state.filledGrid[k] = state.answerGrid[k];
        syncSolvedCluesAndWinner(state, seat);
        if (state.winnerSeat === null) {
          state.statusMessage = `Petunjuk membuka 1 huruf pada soal ${clue.number} ${clue.direction === 'across' ? 'Mendatar' : 'Menurun'}.`;
        }
        return true;
      }
    }
    return false;
  }

  return false;
}

export function pickTtsBotAction(state: InternalTtsState): Record<string, unknown> {
  const unsolved = state.clues.filter((c) => !c.solved);
  if (unsolved.length === 0) return {};
  const clue = unsolved[Math.floor(Math.random() * unsolved.length)];
  const expected = getClueExpectedAnswer(state, clue);

  // 65% bot menjawab soal penuh dengan benar, 35% menebak 1 kotak agar manusia tetap seru bersaing
  if (Math.random() < 0.65) {
    return { type: 'answer_clue', clueId: clue.id, answer: expected };
  }
  for (let i = 0; i < clue.length; i++) {
    const r = clue.direction === 'across' ? clue.row : clue.row + i;
    const c = clue.direction === 'across' ? clue.col + i : clue.col;
    const k = `${r},${c}`;
    if (!state.filledGrid[k]) {
      return { type: 'guess_cell', row: r, col: c, letter: state.answerGrid[k] };
    }
  }
  return { type: 'answer_clue', clueId: clue.id, answer: expected };
}
