import type { ArtifactKind, ExhibitionCategory, GameProject } from '../types/exhibition.ts';

const COVER_ACTION_STEALTH = '/src/assets/images/cat_action_stealth_1796053620693.jpg';
const COVER_SIM_REFLEX = '/src/assets/images/cat_sim_reflex_1796053620799.jpg';
const COVER_PUZZLE_MOTION = '/src/assets/images/cat_puzzle_motion_1796053621330.jpg';
export const HERO_PAVILION_IMAGE = '/src/assets/images/expo_hero_pavilion_1796053621334.jpg';

export function normalizeSafeLaunchUrl(rawLink: string): string | null {
  const trimmed = rawLink.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatProjectCode(excelId: number): string {
  return `PRJ${String(excelId).padStart(3, '0')}`;
}

interface RawExcelRow {
  excelRow: number;
  excelId: number;
  picName: string;
  nimPic: string;
  nimMember1: string | null;
  nimMember2: string | null;
  title: string;
  description: string;
  rawLink: string;
  category: ExhibitionCategory;
  inputMode: string;
  accentColor: 'cyan' | 'amber';
  artifactKind: ArtifactKind;
  coverImage: string;
  isFeatured: boolean;
}

const RAW_EXCEL_ROWS: RawExcelRow[] = [
  {
    excelRow: 1,
    excelId: 1,
    picName: 'Evawaty Tanuar',
    nimPic: 'D3564',
    nimMember1: null,
    nimMember2: null,
    title: 'Keyfall Typing',
    description: 'Aplikasi latihan mengetik, untuk mengetahui keakuratan dan kecepatan dalam mengetik.',
    rawLink: 'https://keyfall-typing.hatchable.site/',
    category: 'Typing & Reflex',
    inputMode: 'Keyboard',
    accentColor: 'cyan',
    artifactKind: 'vortex',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 2,
    excelId: 2,
    picName: 'CARLOUIS WIJAYA',
    nimPic: '2902647494',
    nimMember1: '2902647494',
    nimMember2: '2902647494',
    title: 'QUANTIX',
    description:
      'QUANTIX adalah game memori aritmatika berbasis web yang melatih ketajaman berhitung dan daya ingat dengan mencocokkan dua operasi matematika berbeda yang bernilai sama.',
    rawLink: 'ceiss88.github.io/QUANTIX/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'cyan',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 3,
    excelId: 3,
    picName: 'SANDY LEONARD',
    nimPic: '3002843464',
    nimMember1: '3002900322',
    nimMember2: '3002851011',
    title: 'ATC Tower Indonesia',
    description:
      'ATC Tower Indonesia adalah game simulasi pengatur lalu lintas udara (Air Traffic Control) yang menempatkan kita sebagai petugas menara pengawas bandara. Di dalamnya tersedia fitur lengkap seperti pengaturan landing, takeoff, dan taxi, dengan berbagai jenis pesawat yang bervariasi. Efek dalam game ini juga terasa lewat efek cuaca seperti hujan, dan kita juga bisa memilih bandara yang ingin dikelola.',
    rawLink: 'https://superlative-donut-f0729f.netlify.app/',
    category: 'Simulation & Multitasking',
    inputMode: 'Mouse / Command',
    accentColor: 'cyan',
    artifactKind: 'radar',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: true,
  },
  {
    excelRow: 4,
    excelId: 4,
    picName: 'CARLOUIS WIJAYA',
    nimPic: '2902647494',
    nimMember1: '2902656901',
    nimMember2: '2902734790',
    title: 'NEXORA',
    description:
      'Game balap refleks 360° yang menantangmu mengemudikan kendaraan menyusuri seluruh dinding terowongan berliku sambil melewati celah gerbang rintangan dan mengumpulkan bola energi bercahaya, serta memanfaatkan kemampuan phase shift dan kombo near-miss untuk mencetak skor tertinggi.',
    rawLink: 'ceiss88.github.io/NEXORA/',
    category: 'Typing & Reflex',
    inputMode: 'Keyboard',
    accentColor: 'amber',
    artifactKind: 'vortex',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: true,
  },
  {
    excelRow: 5,
    excelId: 5,
    picName: 'ARIEF BUDIMAN',
    nimPic: '3002736052',
    nimMember1: '3002902593',
    nimMember2: '3002945352',
    title: 'SHADOW THIEF',
    description:
      'Shadow Thief adalah mini-game stealth-puzzle 2D berbasis web yang dibangun menggunakan HTML5 Canvas dan Web Audio API. Pemain berperan sebagai pencuri ulung yang harus menyusup melintasi 5 level museum dengan tingkat kesulitan tinggi. Dilengkapi dengan AI penjaga patroli dinamis, mekanik penyamaran kardus (object-shape stealth) berbatas waktu, pencahayaan raycasting, serta efek audio prosedural yang responsif di setiap aksi, Shadow Thief menghadirkan pengalaman bermain cepat dan adiktif tanpa perlu instalasi.',
    rawLink: 'https://mini-games-ten-wine.vercel.app/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 6,
    excelId: 6,
    picName: 'ARIEF BUDIMAN',
    nimPic: '3002736052',
    nimMember1: '3002945352',
    nimMember2: '3002902593',
    title: 'SHADOW THIEF',
    description:
      'Shadow Thief adalah mini-game stealth-puzzle 2D berbasis web yang dibangun menggunakan HTML5 Canvas dan Web Audio API. Pemain berperan sebagai pencuri ulung yang harus menyusup melintasi 5 level museum dengan tingkat kesulitan tinggi. Dilengkapi dengan AI penjaga patroli dinamis, mekanik penyamaran kardus (object-shape stealth) berbatas waktu, pencahayaan raycasting, serta efek audio prosedural yang responsif di setiap aksi, Shadow Thief menghadirkan pengalaman bermain cepat dan adiktif tanpa perlu instalasi.',
    rawLink: 'https://mini-games-ten-wine.vercel.app/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'amber',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 7,
    excelId: 7,
    picName: 'REVALDO JORGEN HUANG',
    nimPic: '2902634680',
    nimMember1: '2902676374',
    nimMember2: '2902639800',
    title: 'Haunted Crates',
    description: `Haunted Crates adalah game puzzle bergaya klasik Sokoban dengan atmosfer kastil berhantu. Tugasmu adalah menggerakkan peti menuju target yang tersedia dengan strategi dan perhitungan yang tepat.

Jangan terburu-buru mengambil langkah. Satu gerakan yang salah bisa membuat puzzle semakin sulit diselesaikan!

✨ Game Features

24 Challenging Levels — Selesaikan berbagai level dengan tingkat tantangan berbeda.

Hint System — Dapatkan petunjuk ketika mengalami kesulitan.

Undo & Restart — Perbaiki langkah atau mulai ulang permainan.

Auto Solution — Lihat solusi otomatis untuk membantu menyelesaikan puzzle.

Pixel Art Graphics — Nikmati visual retro dengan atmosfer misterius.

Star Rating — Dapatkan bintang berdasarkan performa permainanmu.

🎮 How to Play

Gunakan WASD atau tombol panah untuk bergerak.

Dorong peti menuju target.

Gunakan Hint jika membutuhkan bantuan.

Selesaikan semua 24 level!

Think carefully. Move wisely. Survive the puzzle.

Good Luck... If You Dare! 👻`,
    rawLink: 'https://hauntedcrates.vercel.app/',
    category: 'Puzzle & Logic',
    inputMode: 'Keyboard (WASD / Arrows)',
    accentColor: 'amber',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 8,
    excelId: 8,
    picName: 'ANJUWITA HAREFA',
    nimPic: '2902720532',
    nimMember1: '2902670585',
    nimMember2: null,
    title: 'AMPUN PAK! - Lari Dari Dosen',
    description:
      'AMPUN PAK! - Lari Dari Dosen adalah mini game runner 2D bergaya Dino Chrome dan Subway Surfers. Kamu berperan sebagai mahasiswa yang dikejar dosen melewati lorong, area loker, dan halaman kampus menuju gerbang. Pemain berlari dengan tombol A/D atau panah kiri-kanan, dan melompati rintangan dengan SUARA: makin keras teriakanmu, makin tinggi lompatanmu. Ada papan Top 10 waktu tercepat yang bikin suasana makin ricuh dan seru. Disarankan memakai headset dan bermain di perangkat dengan mikrofon.',
    rawLink: 'benevolent-cranachan-131ca4.netlify.app/',
    category: 'Voice & Motion Control',
    inputMode: 'Microphone + Keyboard',
    accentColor: 'amber',
    artifactKind: 'ring',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 9,
    excelId: 9,
    picName: 'MICHAEL LIMBERT',
    nimPic: '3002856510',
    nimMember1: '3002833394',
    nimMember2: '3002881903',
    title: 'aether blade',
    description: `Aether Blade:
Darah, Pasir, dan Kejayaan di Jantung Kekaisaran Romawi
Masuki arena Colosseum tahun 80 Masehi sebagai Murmillo berjambul biru dan hadapi Secutor dalam duel gladiator 3D di atas pasir harena yang disinari cahaya sore keemasan, disaksikan puluhan ribu warga Romawi yang bersorak serta dikawal formasi legiun Romawi berbaju zirah lorica segmentata dan pembawa panji elang emas Aquila. Setiap tebasan gladius dan tangkisan perisai scutum disinkronkan secara presisi tanpa delay, dan dapat dimainkan baik menggunakan Keyboard & Mouse (A/D bergerak, Shift menghindar, Space/klik kiri menebas, E/klik kanan perisai) maupun Webcam CV secara real-time (condongkan badan ke kiri/kanan untuk mundur/maju, angkat tangan untuk mengangkat perisai, dan ayunkan lengan untuk mengayunkan pedang).`,
    rawLink: 'https://swordbfest.netlify.app/',
    category: 'Action & Arena',
    inputMode: 'Keyboard/Mouse or Webcam CV',
    accentColor: 'amber',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true,
  },
  {
    excelRow: 10,
    excelId: 10,
    picName: 'ARIEF BUDIMAN',
    nimPic: '3002736052',
    nimMember1: '--',
    nimMember2: '--',
    title: 'server down',
    description:
      'SERVER DOWN! adalah game arcade multitasking berbasis ruang kontrol server tempat pemain berperan sebagai admin IT kampus di momen paling genting—mulai dari War KRS, deadline tugas besar, hingga ujian akhir. Dalam satu layar penuh tekanan, pemain harus menjaga Server Uptime tetap stabil selama 2 menit dengan menyambungkan kabel yang korslet, mendinginkan suhu server, memperbaiki jalur flowchart yang terputus, menyusun blok algoritma (drag & drop), mengusir serangan virus lewat terminal, hingga menghadapi pop-up error yang menjebak. Cepat dipahami, penuh kepanikan, dan dirancang untuk menguji refleks serta logika di bawah tekanan waktu.',
    rawLink: 'https://server-down-wine.vercel.app/',
    category: 'Simulation & Multitasking',
    inputMode: 'Mouse & Keyboard',
    accentColor: 'cyan',
    artifactKind: 'radar',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 11,
    excelId: 11,
    picName: 'ANJUWITA HAREFA',
    nimPic: '2902720532',
    nimMember1: '2902670585',
    nimMember2: null,
    title: 'AMPUN PAK! - Lari Dari Dosen',
    description:
      'AMPUN PAK! - Lari Dari Dosen adalah mini game runner 2D yang terinspirasi dari Dino Chrome dan Subway Surfers. Kamu berperan sebagai mahasiswa yang dikejar dosen melewati lorong, area loker, dan halaman kampus menuju gerbang. Pemain berlari dengan tombol A/D atau panah kiri-kanan, dan melompati rintangan dengan SUARA: makin keras teriakanmu, makin tinggi lompatanmu. Ada papan Top 10 waktu tercepat yang bikin suasana makin ricuh dan seru. Disarankan memakai headset dan bermain di perangkat dengan mikrofon.',
    rawLink: 'https://guileless-bombolone-d72267.netlify.app',
    category: 'Voice & Motion Control',
    inputMode: 'Microphone + Keyboard',
    accentColor: 'cyan',
    artifactKind: 'ring',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 12,
    excelId: 12,
    picName: 'NICHOLAS WIJAYA',
    nimPic: 'Nicholas Wijaya',
    nimMember1: '2902709965',
    nimMember2: null,
    title: 'BitBlade',
    description:
      'BitBlade adalah game aksi survivor 2D pixel art dengan sudut pandang top-down. Kendalikan seorang Soldier yang terjebak di tengah ladang rumput luas, lalu bertahanlah dari gelombang slime yang terus berdatangan tanpa henti.',
    rawLink: '',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'amber',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 13,
    excelId: 13,
    picName: 'ARIEF BUDIMAN',
    nimPic: '3002736052',
    nimMember1: '3002916112',
    nimMember2: null,
    title: 'STICKART',
    description:
      'Terinspirasi dari animasi klasik Animator vs. Animation, pemain berperan sebagai karakter sketsa yang hidup di atas kertas buku gambar. Selain harus bertahan dari gelombang musuh coretan tinta, pemain juga harus menghindari serangan langsung dari "Sang Kreator" (The Artist) yang menggunakan alat-alat aplikasi gambar—seperti kursor raksasa, penghapus, spidol merah, dan kotak drag-select.',
    rawLink: 'https://stickart-xi.vercel.app/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 14,
    excelId: 14,
    picName: 'ARIEF BUDIMAN',
    nimPic: '3002736052',
    nimMember1: '3002916112',
    nimMember2: null,
    title: 'the last',
    description: `"Gravitasi adalah satu-satunya pelarianmu. Kegelapan adalah pemburumu."
SHIFT IN THE DARK adalah game endless runner atmosferik 2D yang menegangkan, dibalut dalam gaya visual siluet monokrom yang mencekam dan penuh misteri. Anda berperan sebagai seorang anak kecil yang terperangkap di dalam labirin pabrik terbengkalai yang gelap gulita. Hanya berbekal kelincahan dan kemampuan memanipulasi gravitasi, Anda harus terus berlari ke depan demi menghindari kejaran laba-laba raksasa yang kelaparan dari dalam kegelapan.`,
    rawLink: 'https://the-last-henna.vercel.app/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard',
    accentColor: 'amber',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 15,
    excelId: 15,
    picName: 'SHAKIRA NAZLA',
    nimPic: '3002861233',
    nimMember1: '3002802256',
    nimMember2: '3003882446',
    title: 'DUEL ARENA',
    description: `DUEL ARENA adalah game pertarungan robot 2D bertema futuristik dengan arena bernuansa neon. Game ini menghadirkan pertarungan dua pemain yang saling beradu strategi dan kecepatan untuk mengalahkan lawan.

Cara Bermain:
Player 1:Bergerak menggunakan tombol WASD dan menembak dengan tombol F.
Player 2:Bergerak menggunakan tombol panah dan menembak dengan tombol Enter.
Kumpulkan item Health untuk memulihkan HP dan Shield untuk mendapatkan perlindungan.
Setiap pemain memiliki 100 HP. Kalahkan lawan sebelum waktu 120 detik habis untuk memenangkan pertandingan!`,
    rawLink: 'https://nickkrey.github.io/DUEL-ARENA/?utm_source=chatgpt.com',
    category: 'Action & Arena',
    inputMode: '2-Player Keyboard',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 16,
    excelId: 16,
    picName: 'CARLOUIS WIJAYA',
    nimPic: '2902647494',
    nimMember1: '2902701792',
    nimMember2: '2902648351',
    title: 'ECHOLON',
    description:
      'ECHOLON adalah game stealth akustik minimalis tempat anda memetakan ruangan gelap gulita menggunakan suara, sementara setiap gema menarik para pengawas/musuh yang waspada ke arah anda.',
    rawLink: 'https://ceiss88.github.io/ECHOLON/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 17,
    excelId: 17,
    picName: 'ZIRAH AZ ZAHRA',
    nimPic: '3002762561',
    nimMember1: '3002916112',
    nimMember2: '3002805951',
    title: 'Western Reflex Duel',
    description: 'Menguji kecepatan refleks pemain',
    rawLink: 'https://create-link-55b9c4.netlify.app/',
    category: 'Typing & Reflex',
    inputMode: 'Mouse / Keyboard',
    accentColor: 'amber',
    artifactKind: 'vortex',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 18,
    excelId: 18,
    picName: 'SAMUEL ANGKASA',
    nimPic: '2902638691',
    nimMember1: '-',
    nimMember2: '-',
    title: 'Block Number',
    description:
      'Block Number adalah game puzzle angka yang dimainkan di browser. Papan berisi kotak-kotak bernomor, dan tugas pemain adalah membagi seluruh papan menjadi blok persegi panjang. Setiap blok harus berisi tepat satu angka, dan luas blok harus sama dengan angka itu. Pemain cukup menyeret untuk memilih area. Kalau benar, area itu terisi hewan lucu. Papan selesai saat terisi 100%.',
    rawLink: 'https://block-game-minigames.vercel.app/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch Drag',
    accentColor: 'cyan',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 19,
    excelId: 19,
    picName: 'VELICIA FEBRIAN',
    nimPic: '3002823891',
    nimMember1: '3002851926',
    nimMember2: '3002893153',
    title: 'Pose Battle',
    description:
      'Pose Battle adalah game adu pose untuk dua pemain lewat webcam. Berdirilah berdampingan di depan satu kamera, lihat pose yang muncul di layar, lalu tirukan dalam 5 detik. Sensor gerak membaca posisi bahu, siku, tangan, pinggul sampai kaki, dan menilai siapa yang paling mirip. Ada 6 ronde dengan 24 pose lucu, dan yang skornya paling tinggi menang. Hasil permainannya bisa ditonton ulang dan diunduh. Mainnya langsung di browser, tanpa instal dan tanpa akun, di laptop maupun HP.',
    rawLink: 'posebattle.netlify.app',
    category: 'Voice & Motion Control',
    inputMode: 'Webcam Motion Sensor',
    accentColor: 'amber',
    artifactKind: 'ring',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: true,
  },
];

export const INITIAL_EXHIBITION_PROJECTS: GameProject[] = RAW_EXCEL_ROWS.map((row) => ({
  ...row,
  projectCode: formatProjectCode(row.excelId),
  launchUrl: normalizeSafeLaunchUrl(row.rawLink),
  isVisible: true,
}));

export const EXHIBITION_CATEGORIES: ExhibitionCategory[] = [
  'Action & Arena',
  'Stealth & Survival',
  'Simulation & Multitasking',
  'Puzzle & Logic',
  'Typing & Reflex',
  'Voice & Motion Control',
];
