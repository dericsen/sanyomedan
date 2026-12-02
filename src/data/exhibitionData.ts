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
    rawLink: 'https://drive.google.com/file/d/1TAXMT0FcGutX9D2s4hfG50f1SDseXZUy/view?usp=sharing',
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
  {
    excelRow: 20,
    excelId: 20,
    picName: 'DAMIAN STEVEN LIEM',
    nimPic: '3002877780',
    nimMember1: '3002809344',
    nimMember2: '3002782134',
    title: 'Zombie Outbreak 2',
    description: 'game fps single player, tema zombie apocalypse, dengan kontrol aim menggunakan computer vision',
    rawLink: 'https://zombie-outbreak2.vercel.app',
    category: 'Voice & Motion Control',
    inputMode: 'Webcam Computer Vision',
    accentColor: 'amber',
    artifactKind: 'radar',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 21,
    excelId: 21,
    picName: 'KENDY SUANTO',
    nimPic: '2902637940',
    nimMember1: '2902687674',
    nimMember2: '2902693885',
    title: 'Prop Hunt Sibandang',
    description: `Prop Hunt Sibandang is a prop hunt game set on Sibandang Island, Lake Toba. Hiders disguise themselves as cultural objects, while Hunters must find them before time runs out. Discover the culture and nature of the island as you play.
How to Play
• Hider: Transform into a prop, blend in, and survive until time runs out.
• Hunter: Find and tag the hidden players. Be careful, wrong guesses cost you.
Maps
• Papande Village: Ulos weaving and sport tourism by the lake.
• Sibandang Village: Rumah Bolon, the Tomb of Raja Guguk, and the 7 Meeting Chairs.
• Sampuran Village: Geotourism with rocks, cliffs, and views of Lake Toba.
Hide, seek, and explore the heritage of Sibandang Island!`,
    rawLink: 'https://www.roblox.com/share?code=e2654716b21c0d49880456074b39127d&type=ExperienceDetails&stamp=1796053414506',
    category: 'Stealth & Survival',
    inputMode: 'Roblox (Keyboard & Mouse)',
    accentColor: 'cyan',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true,
  },
  {
    excelRow: 22,
    excelId: 22,
    picName: 'LEANDRO LIMLIUS',
    nimPic: '2902654833',
    nimMember1: '2902672464',
    nimMember2: '2902634043',
    title: 'Gyris: Gyro Tetris',
    description: 'Permainan tetris dengan Controller IoT yang terintegrasi dengan Gyro sensor.',
    rawLink: 'IoT',
    category: 'Voice & Motion Control',
    inputMode: 'IoT Gyro Controller',
    accentColor: 'amber',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 23,
    excelId: 23,
    picName: 'RICKY JUANTAN',
    nimPic: 'Ricky Juantan',
    nimMember1: 'Jayvin Spielberg',
    nimMember2: 'Egbert Aurick Limandu',
    title: 'ARCADE HUB',
    description:
      'ARCADE HUB adalah portal web multi-game bertema retro-neon yang menyatukan berbagai game orisinal dalam satu antarmuka terpadu yang siap dimainkan langsung di browser.',
    rawLink: 'https://arcade-nu-snowy.vercel.app/',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'vortex',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 24,
    excelId: 24,
    picName: 'MERVIN NG',
    nimPic: '3002816103',
    nimMember1: null,
    nimMember2: null,
    title: 'slay od odivene',
    description:
      'Pendaki Menara Kristal adalah game roguelike deckbuilder berbasis web yang menantang pemain untuk menyusun strategi kartu terbaik demi mendaki menara magis, mengelola energi dan perisai, serta mengalahkan monster di setiap lantai.',
    rawLink: 'https://slay-od-obsidian.vercel.app/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'cyan',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 25,
    excelId: 25,
    picName: 'REVALDO JORGEN HUANG',
    nimPic: '2902634680',
    nimMember1: '2902639800',
    nimMember2: '2902676374',
    title: 'GhostHunter',
    description: '',
    rawLink: 'https://ghosthunter-ten.vercel.app/',
    category: 'Stealth & Survival',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'amber',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 26,
    excelId: 26,
    picName: 'REVALDO JORGEN HUANG',
    nimPic: '2902634680',
    nimMember1: '2902639800',
    nimMember2: '2902676374',
    title: 'PixelGrind',
    description: '',
    rawLink: 'pixelgrind.itch.io/pixelgrinder',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 27,
    excelId: 27,
    picName: 'ENDO TANRIKI',
    nimPic: '3002738221',
    nimMember1: null,
    nimMember2: null,
    title: 'Kensei - Blades of Yomi',
    description:
      'Kensei: Blades of Yomi is a 2D Samurai action-duel game built around precision parrying, Counter Slashes, posture breaks, and elemental Ultimate Arts. Choose from 6 warriors, forge 20 elemental blades, equip armor and Omamori charms, and defeat 10 Yokai Bosses across Single Player, Local 2P, and Online Multiplayer on Desktop and Mobile.',
    rawLink: 'https://sites.google.com/view/kensei-blades-of-yomi/',
    category: 'Action & Arena',
    inputMode: 'Keyboard / Touch',
    accentColor: 'amber',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 28,
    excelId: 28,
    picName: 'DERICSEN WILLIM',
    nimPic: '29026726464',
    nimMember1: '-',
    nimMember2: '-',
    title: 'Subway Surfer',
    description: 'memainkan game subway server menggunakan webcam',
    rawLink: '-',
    category: 'Voice & Motion Control',
    inputMode: 'Webcam Motion Sensor',
    accentColor: 'cyan',
    artifactKind: 'ring',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 29,
    excelId: 29,
    picName: 'TIMOTHY FEBYANT SINULINGGA',
    nimPic: '2902689471',
    nimMember1: '2902655653',
    nimMember2: null,
    title: 'Uno-stacko',
    description:
      'UNO Stacko adalah permainan menara balok digital 3D yang mengharuskan pemain mengambil dan menyusun balok tanpa merobohkan menara. Permainan ini menggabungkan aturan UNO Stacko, fisika realistis, serta teknologi computer vision untuk memungkinkan pemain mengendalikan avatar menggunakan gerakan tangan dan tubuh secara nyata. Pemain dapat bermain melawan AI atau bersama teman dalam pengalaman bermain yang interaktif. Tujuannya adalah menghadirkan permainan yang seru dengan memadukan permainan fisik dan teknologi digital.',
    rawLink: 'Aplikasi dekstop',
    category: 'Voice & Motion Control',
    inputMode: 'Desktop + Computer Vision',
    accentColor: 'amber',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 30,
    excelId: 30,
    picName: 'LEANDRO LIMLIUS',
    nimPic: '2902654833',
    nimMember1: '2902658453',
    nimMember2: '2902709965',
    title: 'CarbonClash',
    description: 'Carbon emission guessing to fight game',
    rawLink: 'carbonclash.vercel.app',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'cyan',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 31,
    excelId: 31,
    picName: 'JOSE KELVIN STEVEN ANDREAN RAMBE',
    nimPic: '2902742413',
    nimMember1: null,
    nimMember2: null,
    title: 'Buah!! - Gabung Buah Nusantara',
    description:
      'Buah!! adalah game puzzle kasual bergaya merge-physics bertema buah-buahan khas Nusantara. Pemain menjatuhkan dan menggabungkan dua buah yang sama hingga berevolusi melalui 11 tingkat buah tropis Indonesia mulai dari Kelengkeng, Rambutan, Salak, Manggis, hingga ikon kebanggaan Nusantara dan Sumatera seperti Markisa dan Durian. Dilengkapi visual 3D clay yang ekspresif, nuansa batik dan audio gamelan, sistem power-up strategis (Shake, Pick, Swap), dukungan 12 bahasa, serta dioptimalkan ringan untuk dimainkan langsung di browser maupun HP Android.',
    rawLink: 'https://buah-nusantara.vercel.app/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'amber',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: true,
  },
  {
    excelRow: 32,
    excelId: 32,
    picName: 'VINCENT HALIM',
    nimPic: '3002851163',
    nimMember1: '3002765853',
    nimMember2: '3002833476',
    title: 'Cacing Cacing Naga Naga: Gambit of the Cursed',
    description: `Cacing Cacing Naga Naga: Gambit of the Cursed adalah game action RPG 3D berbasis browser (Three.js) yang bisa dimainkan solo atau co-op 2–4 pemain lewat kode room.

Kamu mulai sebagai cacing kecil di arena rumput. Kamu mengumpulkan koin dan EXP sambil menghindari atau melawan musuh. Koin dipakai untuk gacha dengan peluang awal 1% mendapat bentuk naga, dan ada jaminan (pity) kalau belum dapat. Ada juga gacha dengan gem. Saat jadi naga, kamu bisa terbang, menyemburkan api, mengaum, dan memakai skill elemen seperti api, air, tanah, angin, petir, kegelapan, dan cahaya.

Selain itu ada sistem lain:

Progres karakter: kelas, blessing dewa (Zeus, Thor, Odin, dan lainnya), perlengkapan, pet, artefak, dan crafting.
Tantangan: musuh yang makin berat, dua boss akhir (Godzilla dan Penyihir Douyin), mode Extreme, dan risiko game over kalau koinmu terlalu lama minus.
Co-op: arena lebih luas dan event bersama, termasuk Gambit Die.`,
    rawLink: 'https://unknown091.github.io/Games-BIfest/',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true,
  },
  {
    excelRow: 33,
    excelId: 33,
    picName: 'RICHARD SUDIONO',
    nimPic: '30027796631',
    nimMember1: '3002811960',
    nimMember2: '3002851131',
    title: 'Your Past Life',
    description: `YOUR PAST SELF
Your Shadow Remembers.

Terbangun di sebuah fasilitas eksperimen misterius, kamu menyadari bahwa ada sesuatu yang tidak beres: bayanganmu sendiri kini menjadi bagian dari permainan.

Dalam YOUR PAST SELF, setiap gerakan yang kamu lakukan dapat direkam dan diulang oleh versi bayangan dirimu. Manfaatkan kemampuan tersebut untuk memecahkan puzzle, mengaktifkan mekanisme, dan melewati berbagai rintangan mematikan.

Gunakan grappling hook, portal, manipulasi cahaya, dan kekuatan bayangan untuk menaklukkan sektor-sektor penuh tantangan. Namun, berhati-hatilah—semakin jauh kamu melangkah, semakin berbahaya eksperimen yang menantimu.

Bisakah kamu melarikan diri dari fasilitas ini, atau justru terjebak dalam masa lalumu sendiri?`,
    rawLink: 'https://yourpastlife.vercel.app',
    category: 'Puzzle & Logic',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'prism',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 34,
    excelId: 34,
    picName: 'RICHARD SUDIONO',
    nimPic: '3002779631',
    nimMember1: '3002811960',
    nimMember2: '3002851131',
    title: 'Liga Kampunk',
    description: `⚽ LIGA KAMPUNK – BANGUN KLUBMU, JADI LEGENDA!

Siap membuktikan bahwa klub kampung juga bisa menjadi juara?

Liga Kampunk adalah game sepak bola 3D yang mengajakmu membangun klub sendiri, mengatur strategi, mengembangkan pemain, dan bertanding melawan klub-klub lainnya dalam kompetisi liga.

Rasakan serunya pertandingan 11 vs 11, susun formasi terbaik, cetak gol spektakuler, dan bawa klubmu menuju kemenangan!

Namun, ada satu misi besar: selamatkan lapangan kampung dari ancaman penggusuran!

Bangun klubmu. Menangkan liga. Selamatkan kampungmu!`,
    rawLink: 'https://ligakampunk.vercel.app',
    category: 'Simulation & Multitasking',
    inputMode: 'Mouse / Touch',
    accentColor: 'amber',
    artifactKind: 'radar',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 35,
    excelId: 35,
    picName: 'RICHARD SUDIONO',
    nimPic: '3002779631',
    nimMember1: '3002811960',
    nimMember2: '3002851131',
    title: 'Street Hoops 2027',
    description: `Welcome to Street Hoops 2027, the ultimate street basketball experience!

Mulai perjalananmu dari lapangan sekolah, buktikan kemampuanmu di tingkat kampus, hingga menaklukkan kompetisi profesional. Rasakan serunya pertandingan basket dengan aksi spektakuler, tembakan akurat, dribble lincah, hingga dunk yang memukau!

Pilih cara bermainmu: bangun karier sebagai pemain basket, tantang berbagai tim dalam League Mode, atau langsung terjun ke pertandingan melalui Quick Match.

Setiap pertandingan adalah kesempatan untuk membuktikan siapa yang terbaik. Kumpulkan kemenangan, tingkatkan kemampuan, dan ukir namamu sebagai legenda street basketball!

The streets are yours. Own the court. Become a legend. 🏀`,
    rawLink: 'https://streethoops2027.vercel.app',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'amber',
    artifactKind: 'ring',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 36,
    excelId: 36,
    picName: 'REVALDO JORGEN HUANG',
    nimPic: '2902634680',
    nimMember1: null,
    nimMember2: null,
    title: 'PixelGrinder',
    description: '',
    rawLink: 'https://pixelgrind.itch.io/pixelgrinder',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 37,
    excelId: 37,
    picName: 'SHAKIRA NAZLA',
    nimPic: '3002861233',
    nimMember1: '3003882446',
    nimMember2: '3002802256',
    title: 'Lintas Sumatra Racer',
    description: `Lintas Sumatra Racer adalah game balapan 3D bergaya arcade yang mengajak pemain menjelajahi serunya perjalanan di jalanan Sumatra. Pemain ditantang untuk menghindari kendaraan, mengumpulkan koin, menggunakan nitro, dan menyelesaikan berbagai misi selama balapan.

Game ini menghadirkan pengalaman balapan dengan fitur garasi mobil, pilihan warna kendaraan, sistem achievement, leaderboard, serta pengaturan permainan.

Tantang kecepatanmu, taklukkan jalanan, dan jadilah pembalap terbaik di Lintas Sumatra Racer!`,
    rawLink: 'https://shakiranazla48-dot.github.io/LINTAS-SUMATRA-RACER/',
    category: 'Action & Arena',
    inputMode: 'Keyboard',
    accentColor: 'amber',
    artifactKind: 'vortex',
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false,
  },
  {
    excelRow: 38,
    excelId: 38,
    picName: 'REVALDO JORGEN HUANG',
    nimPic: '2902634680',
    nimMember1: '2902639800',
    nimMember2: '2902676374',
    title: 'PixelGrinder',
    description: '',
    rawLink: 'https://itch.io/game/edit/5492493',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'amber',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 39,
    excelId: 39,
    picName: 'LEANDRO LIMLIUS',
    nimPic: '2902654833',
    nimMember1: '2902658453',
    nimMember2: '2902709965',
    title: 'Carbon Guess',
    description: 'Tebak Mana yang lebih besar emisi karbonnya',
    rawLink: 'https://carbonguess.vercel.app/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'cyan',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 40,
    excelId: 40,
    picName: 'NICHOLAS JESSE SUSANTO',
    nimPic: '2902650684',
    nimMember1: '2902650684',
    nimMember2: null,
    title: 'Sawitnation',
    description:
      'Pilih kelas, pilih kendaraannya, dan jalan sendiri atau bareng teman. Cari barang di rumah-rumah dan tempat istirahat di pinggir jalan, jual barang berharga, dan pastikan kendaraannya terus diisi bensin dan diperbaiki. Bertahan dari serangan dadakan, berburu bos tersembunyi, dan lihat apakah timmu bisa selamat keluar.',
    rawLink: 'https://www.roblox.com/games/78439214242318/Sawitnation',
    category: 'Stealth & Survival',
    inputMode: 'Roblox (Keyboard & Mouse)',
    accentColor: 'amber',
    artifactKind: 'prism',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 41,
    excelId: 41,
    picName: 'ENDO TANRIKI',
    nimPic: '3002738221',
    nimMember1: '3002881992',
    nimMember2: null,
    title: 'Kensei Blades',
    description:
      'Kensei: Blades of Yomi is a 2D Samurai action-duel game built around precision parrying, Counter Slashes, posture breaks, and elemental Ultimate Arts. Choose from 6 warriors, forge 20 elemental blades, equip armor and Omamori charms, and defeat 10 Yokai Bosses across Single Player, Local 2P, and Online Multiplayer on Desktop and Mobile.',
    rawLink: 'https://sites.google.com/view/kensei-blades-of-yomi',
    category: 'Action & Arena',
    inputMode: 'Keyboard / Touch',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
  },
  {
    excelRow: 42,
    excelId: 42,
    picName: 'SAMUEL SIMANGUNSONG',
    nimPic: '2902713855',
    nimMember1: '2902647494',
    nimMember2: '2902701552',
    title: 'Ludo Chaos',
    description: `Selayaknya game ludo bisa mabar juga tapi yang membedakan terdapat fitur
-boost (x jumlah dadu)
-roket (kill lawan)
-proteksi
-change posisi pion`,
    rawLink: 'https://pixelcapital.github.io/ludo-chaos/',
    category: 'Puzzle & Logic',
    inputMode: 'Mouse / Touch',
    accentColor: 'amber',
    artifactKind: 'cube',
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false,
  },
  {
    excelRow: 43,
    excelId: 43,
    picName: 'RAFFA ALVARO TIRTA',
    nimPic: '3002893286',
    nimMember1: '3002882673',
    nimMember2: '3002916850',
    title: 'Pc Dungeon',
    description:
      'Game grinding di dalam dungeon dengan hadiah quest berupa komponen komponen pc yg dibentuk menjadi satu pc lengkap',
    rawLink: 'itsprofitcode.github.io/pcdungeontest/',
    category: 'Action & Arena',
    inputMode: 'Keyboard & Mouse',
    accentColor: 'cyan',
    artifactKind: 'blade',
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false,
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
