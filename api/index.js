// Vercel Serverless ESM entry point for Sanyo Exhibition API
import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import pg from "pg";

var COVER_ACTION_STEALTH = "/src/assets/images/cat_action_stealth_1796053620693.jpg";
var COVER_SIM_REFLEX = "/src/assets/images/cat_sim_reflex_1796053620799.jpg";
var COVER_PUZZLE_MOTION = "/src/assets/images/cat_puzzle_motion_1796053621330.jpg";

function normalizeSafeLaunchUrl(rawLink) {
  const trimmed = rawLink.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatProjectCode(excelId) {
  return `PRJ${String(excelId).padStart(3, "0")}`;
}

var RAW_EXCEL_ROWS = [
  {
    excelRow: 1,
    excelId: 1,
    picName: "Evawaty Tanuar",
    nimPic: "D3564",
    nimMember1: null,
    nimMember2: null,
    title: "Keyfall Typing",
    description: "Aplikasi latihan mengetik, untuk mengetahui keakuratan dan kecepatan dalam mengetik.",
    rawLink: "https://keyfall-typing.hatchable.site/",
    category: "Typing & Reflex",
    inputMode: "Keyboard",
    accentColor: "cyan",
    artifactKind: "vortex",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 2,
    excelId: 2,
    picName: "CARLOUIS WIJAYA",
    nimPic: "2902647494",
    nimMember1: "2902647494",
    nimMember2: "2902647494",
    title: "QUANTIX",
    description: "QUANTIX adalah game memori aritmatika berbasis web yang melatih ketajaman berhitung dan daya ingat dengan mencocokkan dua operasi matematika berbeda yang bernilai sama.",
    rawLink: "ceiss88.github.io/QUANTIX/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "cyan",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 3,
    excelId: 3,
    picName: "SANDY LEONARD",
    nimPic: "3002843464",
    nimMember1: "3002900322",
    nimMember2: "3002851011",
    title: "ATC Tower Indonesia",
    description: "ATC Tower Indonesia adalah game simulasi pengatur lalu lintas udara (Air Traffic Control) yang menempatkan kita sebagai petugas menara pengawas bandara. Di dalamnya tersedia fitur lengkap seperti pengaturan landing, takeoff, dan taxi, dengan berbagai jenis pesawat yang bervariasi. Efek dalam game ini juga terasa lewat efek cuaca seperti hujan, dan kita juga bisa memilih bandara yang ingin dikelola.",
    rawLink: "https://superlative-donut-f0729f.netlify.app/",
    category: "Simulation & Multitasking",
    inputMode: "Mouse / Command",
    accentColor: "cyan",
    artifactKind: "radar",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: true
  },
  {
    excelRow: 4,
    excelId: 4,
    picName: "CARLOUIS WIJAYA",
    nimPic: "2902647494",
    nimMember1: "2902656901",
    nimMember2: "2902734790",
    title: "NEXORA",
    description: "Game balap refleks 360\xB0 yang menantangmu mengemudikan kendaraan menyusuri seluruh dinding terowongan berliku sambil melewati celah gerbang rintangan dan mengumpulkan bola energi bercahaya, serta memanfaatkan kemampuan phase shift dan kombo near-miss untuk mencetak skor tertinggi.",
    rawLink: "ceiss88.github.io/NEXORA/",
    category: "Typing & Reflex",
    inputMode: "Keyboard",
    accentColor: "amber",
    artifactKind: "vortex",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: true
  },
  {
    excelRow: 5,
    excelId: 5,
    picName: "ARIEF BUDIMAN",
    nimPic: "3002736052",
    nimMember1: "3002902593",
    nimMember2: "3002945352",
    title: "SHADOW THIEF",
    description: "Shadow Thief adalah mini-game stealth-puzzle 2D berbasis web yang dibangun menggunakan HTML5 Canvas dan Web Audio API. Pemain berperan sebagai pencuri ulung yang harus menyusup melintasi 5 level museum dengan tingkat kesulitan tinggi. Dilengkapi dengan AI penjaga patroli dinamis, mekanik penyamaran kardus (object-shape stealth) berbatas waktu, pencahayaan raycasting, serta efek audio prosedural yang responsif di setiap aksi, Shadow Thief menghadirkan pengalaman bermain cepat dan adiktif tanpa perlu instalasi.",
    rawLink: "https://mini-games-ten-wine.vercel.app/",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 6,
    excelId: 6,
    picName: "ARIEF BUDIMAN",
    nimPic: "3002736052",
    nimMember1: "3002945352",
    nimMember2: "3002902593",
    title: "SHADOW THIEF",
    description: "Shadow Thief adalah mini-game stealth-puzzle 2D berbasis web yang dibangun menggunakan HTML5 Canvas dan Web Audio API. Pemain berperan sebagai pencuri ulung yang harus menyusup melintasi 5 level museum dengan tingkat kesulitan tinggi. Dilengkapi dengan AI penjaga patroli dinamis, mekanik penyamaran kardus (object-shape stealth) berbatas waktu, pencahayaan raycasting, serta efek audio prosedural yang responsif di setiap aksi, Shadow Thief menghadirkan pengalaman bermain cepat dan adiktif tanpa perlu instalasi.",
    rawLink: "https://mini-games-ten-wine.vercel.app/",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "amber",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 7,
    excelId: 7,
    picName: "REVALDO JORGEN HUANG",
    nimPic: "2902634680",
    nimMember1: "2902676374",
    nimMember2: "2902639800",
    title: "Haunted Crates",
    description: `Haunted Crates adalah game puzzle bergaya klasik Sokoban dengan atmosfer kastil berhantu. Tugasmu adalah menggerakkan peti menuju target yang tersedia dengan strategi dan perhitungan yang tepat.

Jangan terburu-buru mengambil langkah. Satu gerakan yang salah bisa membuat puzzle semakin sulit diselesaikan!

\u2728 Game Features

24 Challenging Levels \u2014 Selesaikan berbagai level dengan tingkat tantangan berbeda.

Hint System \u2014 Dapatkan petunjuk ketika mengalami kesulitan.

Undo & Restart \u2014 Perbaiki langkah atau mulai ulang permainan.

Auto Solution \u2014 Lihat solusi otomatis untuk membantu menyelesaikan puzzle.

Pixel Art Graphics \u2014 Nikmati visual retro dengan atmosfer misterius.

Star Rating \u2014 Dapatkan bintang berdasarkan performa permainanmu.

\u{1F3AE} How to Play

Gunakan WASD atau tombol panah untuk bergerak.

Dorong peti menuju target.

Gunakan Hint jika membutuhkan bantuan.

Selesaikan semua 24 level!

Think carefully. Move wisely. Survive the puzzle.

Good Luck... If You Dare! \u{1F47B}`,
    rawLink: "https://hauntedcrates.vercel.app/",
    category: "Puzzle & Logic",
    inputMode: "Keyboard (WASD / Arrows)",
    accentColor: "amber",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 8,
    excelId: 8,
    picName: "ANJUWITA HAREFA",
    nimPic: "2902720532",
    nimMember1: "2902670585",
    nimMember2: null,
    title: "AMPUN PAK! - Lari Dari Dosen",
    description: "AMPUN PAK! - Lari Dari Dosen adalah mini game runner 2D bergaya Dino Chrome dan Subway Surfers. Kamu berperan sebagai mahasiswa yang dikejar dosen melewati lorong, area loker, dan halaman kampus menuju gerbang. Pemain berlari dengan tombol A/D atau panah kiri-kanan, dan melompati rintangan dengan SUARA: makin keras teriakanmu, makin tinggi lompatanmu. Ada papan Top 10 waktu tercepat yang bikin suasana makin ricuh dan seru. Disarankan memakai headset dan bermain di perangkat dengan mikrofon.",
    rawLink: "benevolent-cranachan-131ca4.netlify.app/",
    category: "Voice & Motion Control",
    inputMode: "Microphone + Keyboard",
    accentColor: "amber",
    artifactKind: "ring",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 9,
    excelId: 9,
    picName: "MICHAEL LIMBERT",
    nimPic: "3002856510",
    nimMember1: "3002833394",
    nimMember2: "3002881903",
    title: "aether blade",
    description: `Aether Blade:
Darah, Pasir, dan Kejayaan di Jantung Kekaisaran Romawi
Masuki arena Colosseum tahun 80 Masehi sebagai Murmillo berjambul biru dan hadapi Secutor dalam duel gladiator 3D di atas pasir harena yang disinari cahaya sore keemasan, disaksikan puluhan ribu warga Romawi yang bersorak serta dikawal formasi legiun Romawi berbaju zirah lorica segmentata dan pembawa panji elang emas Aquila. Setiap tebasan gladius dan tangkisan perisai scutum disinkronkan secara presisi tanpa delay, dan dapat dimainkan baik menggunakan Keyboard & Mouse (A/D bergerak, Shift menghindar, Space/klik kiri menebas, E/klik kanan perisai) maupun Webcam CV secara real-time (condongkan badan ke kiri/kanan untuk mundur/maju, angkat tangan untuk mengangkat perisai, dan ayunkan lengan untuk mengayunkan pedang).`,
    rawLink: "https://swordbfest.netlify.app/",
    category: "Action & Arena",
    inputMode: "Keyboard/Mouse or Webcam CV",
    accentColor: "amber",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true
  },
  {
    excelRow: 10,
    excelId: 10,
    picName: "ARIEF BUDIMAN",
    nimPic: "3002736052",
    nimMember1: "--",
    nimMember2: "--",
    title: "server down",
    description: "SERVER DOWN! adalah game arcade multitasking berbasis ruang kontrol server tempat pemain berperan sebagai admin IT kampus di momen paling genting\u2014mulai dari War KRS, deadline tugas besar, hingga ujian akhir. Dalam satu layar penuh tekanan, pemain harus menjaga Server Uptime tetap stabil selama 2 menit dengan menyambungkan kabel yang korslet, mendinginkan suhu server, memperbaiki jalur flowchart yang terputus, menyusun blok algoritma (drag & drop), mengusir serangan virus lewat terminal, hingga menghadapi pop-up error yang menjebak. Cepat dipahami, penuh kepanikan, dan dirancang untuk menguji refleks serta logika di bawah tekanan waktu.",
    rawLink: "https://server-down-wine.vercel.app/",
    category: "Simulation & Multitasking",
    inputMode: "Mouse & Keyboard",
    accentColor: "cyan",
    artifactKind: "radar",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 11,
    excelId: 11,
    picName: "ANJUWITA HAREFA",
    nimPic: "2902720532",
    nimMember1: "2902670585",
    nimMember2: null,
    title: "AMPUN PAK! - Lari Dari Dosen",
    description: "AMPUN PAK! - Lari Dari Dosen adalah mini game runner 2D yang terinspirasi dari Dino Chrome dan Subway Surfers. Kamu berperan sebagai mahasiswa yang dikejar dosen melewati lorong, area loker, dan halaman kampus menuju gerbang. Pemain berlari dengan tombol A/D atau panah kiri-kanan, dan melompati rintangan dengan SUARA: makin keras teriakanmu, makin tinggi lompatanmu. Ada papan Top 10 waktu tercepat yang bikin suasana makin ricuh dan seru. Disarankan memakai headset dan bermain di perangkat dengan mikrofon.",
    rawLink: "https://guileless-bombolone-d72267.netlify.app",
    category: "Voice & Motion Control",
    inputMode: "Microphone + Keyboard",
    accentColor: "cyan",
    artifactKind: "ring",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 12,
    excelId: 12,
    picName: "NICHOLAS WIJAYA",
    nimPic: "Nicholas Wijaya",
    nimMember1: "2902709965",
    nimMember2: null,
    title: "BitBlade",
    description: "BitBlade adalah game aksi survivor 2D pixel art dengan sudut pandang top-down. Kendalikan seorang Soldier yang terjebak di tengah ladang rumput luas, lalu bertahanlah dari gelombang slime yang terus berdatangan tanpa henti.",
    rawLink: "https://drive.google.com/file/d/1TAXMT0FcGutX9D2s4hfG50f1SDseXZUy/view?usp=sharing",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "amber",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 13,
    excelId: 13,
    picName: "ARIEF BUDIMAN",
    nimPic: "3002736052",
    nimMember1: "3002916112",
    nimMember2: null,
    title: "STICKART",
    description: 'Terinspirasi dari animasi klasik Animator vs. Animation, pemain berperan sebagai karakter sketsa yang hidup di atas kertas buku gambar. Selain harus bertahan dari gelombang musuh coretan tinta, pemain juga harus menghindari serangan langsung dari "Sang Kreator" (The Artist) yang menggunakan alat-alat aplikasi gambar\u2014seperti kursor raksasa, penghapus, spidol merah, dan kotak drag-select.',
    rawLink: "https://stickart-xi.vercel.app/",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 14,
    excelId: 14,
    picName: "ARIEF BUDIMAN",
    nimPic: "3002736052",
    nimMember1: "3002916112",
    nimMember2: null,
    title: "the last",
    description: `"Gravitasi adalah satu-satunya pelarianmu. Kegelapan adalah pemburumu."
SHIFT IN THE DARK adalah game endless runner atmosferik 2D yang menegangkan, dibalut dalam gaya visual siluet monokrom yang mencekam dan penuh misteri. Anda berperan sebagai seorang anak kecil yang terperangkap di dalam labirin pabrik terbengkalai yang gelap gulita. Hanya berbekal kelincahan dan kemampuan memanipulasi gravitasi, Anda harus terus berlari ke depan demi menghindari kejaran laba-laba raksasa yang kelaparan dari dalam kegelapan.`,
    rawLink: "https://the-last-henna.vercel.app/",
    category: "Stealth & Survival",
    inputMode: "Keyboard",
    accentColor: "amber",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 15,
    excelId: 15,
    picName: "SHAKIRA NAZLA",
    nimPic: "3002861233",
    nimMember1: "3002802256",
    nimMember2: "3003882446",
    title: "DUEL ARENA",
    description: `DUEL ARENA adalah game pertarungan robot 2D bertema futuristik dengan arena bernuansa neon. Game ini menghadirkan pertarungan dua pemain yang saling beradu strategi dan kecepatan untuk mengalahkan lawan.

Cara Bermain:
Player 1:Bergerak menggunakan tombol WASD dan menembak dengan tombol F.
Player 2:Bergerak menggunakan tombol panah dan menembak dengan tombol Enter.
Kumpulkan item Health untuk memulihkan HP dan Shield untuk mendapatkan perlindungan.
Setiap pemain memiliki 100 HP. Kalahkan lawan sebelum waktu 120 detik habis untuk memenangkan pertandingan!`,
    rawLink: "https://nickkrey.github.io/DUEL-ARENA/?utm_source=chatgpt.com",
    category: "Action & Arena",
    inputMode: "2-Player Keyboard",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 16,
    excelId: 16,
    picName: "CARLOUIS WIJAYA",
    nimPic: "2902647494",
    nimMember1: "2902701792",
    nimMember2: "2902648351",
    title: "ECHOLON",
    description: "ECHOLON adalah game stealth akustik minimalis tempat anda memetakan ruangan gelap gulita menggunakan suara, sementara setiap gema menarik para pengawas/musuh yang waspada ke arah anda.",
    rawLink: "https://ceiss88.github.io/ECHOLON/",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 17,
    excelId: 17,
    picName: "ZIRAH AZ ZAHRA",
    nimPic: "3002762561",
    nimMember1: "3002916112",
    nimMember2: "3002805951",
    title: "Western Reflex Duel",
    description: "Menguji kecepatan refleks pemain",
    rawLink: "https://create-link-55b9c4.netlify.app/",
    category: "Typing & Reflex",
    inputMode: "Mouse / Keyboard",
    accentColor: "amber",
    artifactKind: "vortex",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 18,
    excelId: 18,
    picName: "SAMUEL ANGKASA",
    nimPic: "2902638691",
    nimMember1: "-",
    nimMember2: "-",
    title: "Block Number",
    description: "Block Number adalah game puzzle angka yang dimainkan di browser. Papan berisi kotak-kotak bernomor, dan tugas pemain adalah membagi seluruh papan menjadi blok persegi panjang. Setiap blok harus berisi tepat satu angka, dan luas blok harus sama dengan angka itu. Pemain cukup menyeret untuk memilih area. Kalau benar, area itu terisi hewan lucu. Papan selesai saat terisi 100%.",
    rawLink: "https://block-game-minigames.vercel.app/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch Drag",
    accentColor: "cyan",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 19,
    excelId: 19,
    picName: "VELICIA FEBRIAN",
    nimPic: "3002823891",
    nimMember1: "3002851926",
    nimMember2: "3002893153",
    title: "Pose Battle",
    description: "Pose Battle adalah game adu pose untuk dua pemain lewat webcam. Berdirilah berdampingan di depan satu kamera, lihat pose yang muncul di layar, lalu tirukan dalam 5 detik. Sensor gerak membaca posisi bahu, siku, tangan, pinggul sampai kaki, dan menilai siapa yang paling mirip. Ada 6 ronde dengan 24 pose lucu, dan yang skornya paling tinggi menang. Hasil permainannya bisa ditonton ulang dan diunduh. Mainnya langsung di browser, tanpa instal dan tanpa akun, di laptop maupun HP.",
    rawLink: "posebattle.netlify.app",
    category: "Voice & Motion Control",
    inputMode: "Webcam Motion Sensor",
    accentColor: "amber",
    artifactKind: "ring",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: true
  },
  {
    excelRow: 20,
    excelId: 20,
    picName: "DAMIAN STEVEN LIEM",
    nimPic: "3002877780",
    nimMember1: "3002809344",
    nimMember2: "3002782134",
    title: "Zombie Outbreak 2",
    description: "game fps single player, tema zombie apocalypse, dengan kontrol aim menggunakan computer vision",
    rawLink: "https://zombie-outbreak2.vercel.app",
    category: "Voice & Motion Control",
    inputMode: "Webcam Computer Vision",
    accentColor: "amber",
    artifactKind: "radar",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 21,
    excelId: 21,
    picName: "KENDY SUANTO",
    nimPic: "2902637940",
    nimMember1: "2902687674",
    nimMember2: "2902693885",
    title: "Prop Hunt Sibandang",
    description: `Prop Hunt Sibandang is a prop hunt game set on Sibandang Island, Lake Toba. Hiders disguise themselves as cultural objects, while Hunters must find them before time runs out. Discover the culture and nature of the island as you play.
How to Play
\u2022 Hider: Transform into a prop, blend in, and survive until time runs out.
\u2022 Hunter: Find and tag the hidden players. Be careful, wrong guesses cost you.
Maps
\u2022 Papande Village: Ulos weaving and sport tourism by the lake.
\u2022 Sibandang Village: Rumah Bolon, the Tomb of Raja Guguk, and the 7 Meeting Chairs.
\u2022 Sampuran Village: Geotourism with rocks, cliffs, and views of Lake Toba.
Hide, seek, and explore the heritage of Sibandang Island!`,
    rawLink: "https://www.roblox.com/share?code=e2654716b21c0d49880456074b39127d&type=ExperienceDetails&stamp=1796053414506",
    category: "Stealth & Survival",
    inputMode: "Roblox (Keyboard & Mouse)",
    accentColor: "cyan",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true
  },
  {
    excelRow: 22,
    excelId: 22,
    picName: "LEANDRO LIMLIUS",
    nimPic: "2902654833",
    nimMember1: "2902672464",
    nimMember2: "2902634043",
    title: "Gyris: Gyro Tetris",
    description: "Permainan tetris dengan Controller IoT yang terintegrasi dengan Gyro sensor.",
    rawLink: "IoT",
    category: "Voice & Motion Control",
    inputMode: "IoT Gyro Controller",
    accentColor: "amber",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 23,
    excelId: 23,
    picName: "RICKY JUANTAN",
    nimPic: "Ricky Juantan",
    nimMember1: "Jayvin Spielberg",
    nimMember2: "Egbert Aurick Limandu",
    title: "ARCADE HUB",
    description: "ARCADE HUB adalah portal web multi-game bertema retro-neon yang menyatukan berbagai game orisinal dalam satu antarmuka terpadu yang siap dimainkan langsung di browser.",
    rawLink: "https://arcade-nu-snowy.vercel.app/",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "vortex",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 24,
    excelId: 24,
    picName: "MERVIN NG",
    nimPic: "3002816103",
    nimMember1: null,
    nimMember2: null,
    title: "slay od odivene",
    description: "Pendaki Menara Kristal adalah game roguelike deckbuilder berbasis web yang menantang pemain untuk menyusun strategi kartu terbaik demi mendaki menara magis, mengelola energi dan perisai, serta mengalahkan monster di setiap lantai.",
    rawLink: "https://slay-od-obsidian.vercel.app/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "cyan",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 25,
    excelId: 25,
    picName: "REVALDO JORGEN HUANG",
    nimPic: "2902634680",
    nimMember1: "2902639800",
    nimMember2: "2902676374",
    title: "GhostHunter",
    description: "",
    rawLink: "https://ghosthunter-ten.vercel.app/",
    category: "Stealth & Survival",
    inputMode: "Keyboard & Mouse",
    accentColor: "amber",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 26,
    excelId: 26,
    picName: "REVALDO JORGEN HUANG",
    nimPic: "2902634680",
    nimMember1: "2902639800",
    nimMember2: "2902676374",
    title: "PixelGrind",
    description: "",
    rawLink: "pixelgrind.itch.io/pixelgrinder",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 27,
    excelId: 27,
    picName: "ENDO TANRIKI",
    nimPic: "3002738221",
    nimMember1: null,
    nimMember2: null,
    title: "Kensei - Blades of Yomi",
    description: "Kensei: Blades of Yomi is a 2D Samurai action-duel game built around precision parrying, Counter Slashes, posture breaks, and elemental Ultimate Arts. Choose from 6 warriors, forge 20 elemental blades, equip armor and Omamori charms, and defeat 10 Yokai Bosses across Single Player, Local 2P, and Online Multiplayer on Desktop and Mobile.",
    rawLink: "https://sites.google.com/view/kensei-blades-of-yomi/",
    category: "Action & Arena",
    inputMode: "Keyboard / Touch",
    accentColor: "amber",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 28,
    excelId: 28,
    picName: "DERICSEN WILLIM",
    nimPic: "29026726464",
    nimMember1: "-",
    nimMember2: "-",
    title: "Subway Surfer",
    description: "memainkan game subway server menggunakan webcam",
    rawLink: "-",
    category: "Voice & Motion Control",
    inputMode: "Webcam Motion Sensor",
    accentColor: "cyan",
    artifactKind: "ring",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 29,
    excelId: 29,
    picName: "TIMOTHY FEBYANT SINULINGGA",
    nimPic: "2902689471",
    nimMember1: "2902655653",
    nimMember2: null,
    title: "Uno-stacko",
    description: "UNO Stacko adalah permainan menara balok digital 3D yang mengharuskan pemain mengambil dan menyusun balok tanpa merobohkan menara. Permainan ini menggabungkan aturan UNO Stacko, fisika realistis, serta teknologi computer vision untuk memungkinkan pemain mengendalikan avatar menggunakan gerakan tangan dan tubuh secara nyata. Pemain dapat bermain melawan AI atau bersama teman dalam pengalaman bermain yang interaktif. Tujuannya adalah menghadirkan permainan yang seru dengan memadukan permainan fisik dan teknologi digital.",
    rawLink: "Aplikasi dekstop",
    category: "Voice & Motion Control",
    inputMode: "Desktop + Computer Vision",
    accentColor: "amber",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 30,
    excelId: 30,
    picName: "LEANDRO LIMLIUS",
    nimPic: "2902654833",
    nimMember1: "2902658453",
    nimMember2: "2902709965",
    title: "CarbonClash",
    description: "Carbon emission guessing to fight game",
    rawLink: "carbonclash.vercel.app",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "cyan",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 31,
    excelId: 31,
    picName: "JOSE KELVIN STEVEN ANDREAN RAMBE",
    nimPic: "2902742413",
    nimMember1: null,
    nimMember2: null,
    title: "Buah!! - Gabung Buah Nusantara",
    description: "Buah!! adalah game puzzle kasual bergaya merge-physics bertema buah-buahan khas Nusantara. Pemain menjatuhkan dan menggabungkan dua buah yang sama hingga berevolusi melalui 11 tingkat buah tropis Indonesia mulai dari Kelengkeng, Rambutan, Salak, Manggis, hingga ikon kebanggaan Nusantara dan Sumatera seperti Markisa dan Durian. Dilengkapi visual 3D clay yang ekspresif, nuansa batik dan audio gamelan, sistem power-up strategis (Shake, Pick, Swap), dukungan 12 bahasa, serta dioptimalkan ringan untuk dimainkan langsung di browser maupun HP Android.",
    rawLink: "https://buah-nusantara.vercel.app/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "amber",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: true
  },
  {
    excelRow: 32,
    excelId: 32,
    picName: "VINCENT HALIM",
    nimPic: "3002851163",
    nimMember1: "3002765853",
    nimMember2: "3002833476",
    title: "Cacing Cacing Naga Naga: Gambit of the Cursed",
    description: `Cacing Cacing Naga Naga: Gambit of the Cursed adalah game action RPG 3D berbasis browser (Three.js) yang bisa dimainkan solo atau co-op 2\u20134 pemain lewat kode room.

Kamu mulai sebagai cacing kecil di arena rumput. Kamu mengumpulkan koin dan EXP sambil menghindari atau melawan musuh. Koin dipakai untuk gacha dengan peluang awal 1% mendapat bentuk naga, dan ada jaminan (pity) kalau belum dapat. Ada juga gacha dengan gem. Saat jadi naga, kamu bisa terbang, menyemburkan api, mengaum, dan memakai skill elemen seperti api, air, tanah, angin, petir, kegelapan, dan cahaya.

Selain itu ada sistem lain:

Progres karakter: kelas, blessing dewa (Zeus, Thor, Odin, dan lainnya), perlengkapan, pet, artefak, dan crafting.
Tantangan: musuh yang makin berat, dua boss akhir (Godzilla dan Penyihir Douyin), mode Extreme, dan risiko game over kalau koinmu terlalu lama minus.
Co-op: arena lebih luas dan event bersama, termasuk Gambit Die.`,
    rawLink: "https://unknown091.github.io/Games-BIfest/",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: true
  },
  {
    excelRow: 33,
    excelId: 33,
    picName: "RICHARD SUDIONO",
    nimPic: "30027796631",
    nimMember1: "3002811960",
    nimMember2: "3002851131",
    title: "Your Past Life",
    description: `YOUR PAST SELF
Your Shadow Remembers.

Terbangun di sebuah fasilitas eksperimen misterius, kamu menyadari bahwa ada sesuatu yang tidak beres: bayanganmu sendiri kini menjadi bagian dari permainan.

Dalam YOUR PAST SELF, setiap gerakan yang kamu lakukan dapat direkam dan diulang oleh versi bayangan dirimu. Manfaatkan kemampuan tersebut untuk memecahkan puzzle, mengaktifkan mekanisme, dan melewati berbagai rintangan mematikan.

Gunakan grappling hook, portal, manipulasi cahaya, dan kekuatan bayangan untuk menaklukkan sektor-sektor penuh tantangan. Namun, berhati-hatilah\u2014semakin jauh kamu melangkah, semakin berbahaya eksperimen yang menantimu.

Bisakah kamu melarikan diri dari fasilitas ini, atau justru terjebak dalam masa lalumu sendiri?`,
    rawLink: "https://yourpastlife.vercel.app",
    category: "Puzzle & Logic",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "prism",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 34,
    excelId: 34,
    picName: "RICHARD SUDIONO",
    nimPic: "3002779631",
    nimMember1: "3002811960",
    nimMember2: "3002851131",
    title: "Liga Kampunk",
    description: `\u26BD LIGA KAMPUNK \u2013 BANGUN KLUBMU, JADI LEGENDA!

Siap membuktikan bahwa klub kampung juga bisa menjadi juara?

Liga Kampunk adalah game sepak bola 3D yang mengajakmu membangun klub sendiri, mengatur strategi, mengembangkan pemain, dan bertanding melawan klub-klub lainnya dalam kompetisi liga.

Rasakan serunya pertandingan 11 vs 11, susun formasi terbaik, cetak gol spektakuler, dan bawa klubmu menuju kemenangan!

Namun, ada satu misi besar: selamatkan lapangan kampung dari ancaman penggusuran!

Bangun klubmu. Menangkan liga. Selamatkan kampungmu!`,
    rawLink: "https://ligakampunk.vercel.app",
    category: "Simulation & Multitasking",
    inputMode: "Mouse / Touch",
    accentColor: "amber",
    artifactKind: "radar",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 35,
    excelId: 35,
    picName: "RICHARD SUDIONO",
    nimPic: "3002779631",
    nimMember1: "3002811960",
    nimMember2: "3002851131",
    title: "Street Hoops 2027",
    description: `Welcome to Street Hoops 2027, the ultimate street basketball experience!

Mulai perjalananmu dari lapangan sekolah, buktikan kemampuanmu di tingkat kampus, hingga menaklukkan kompetisi profesional. Rasakan serunya pertandingan basket dengan aksi spektakuler, tembakan akurat, dribble lincah, hingga dunk yang memukau!

Pilih cara bermainmu: bangun karier sebagai pemain basket, tantang berbagai tim dalam League Mode, atau langsung terjun ke pertandingan melalui Quick Match.

Setiap pertandingan adalah kesempatan untuk membuktikan siapa yang terbaik. Kumpulkan kemenangan, tingkatkan kemampuan, dan ukir namamu sebagai legenda street basketball!

The streets are yours. Own the court. Become a legend. \u{1F3C0}`,
    rawLink: "https://streethoops2027.vercel.app",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "amber",
    artifactKind: "ring",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 36,
    excelId: 36,
    picName: "REVALDO JORGEN HUANG",
    nimPic: "2902634680",
    nimMember1: null,
    nimMember2: null,
    title: "PixelGrinder",
    description: "",
    rawLink: "https://pixelgrind.itch.io/pixelgrinder",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 37,
    excelId: 37,
    picName: "SHAKIRA NAZLA",
    nimPic: "3002861233",
    nimMember1: "3003882446",
    nimMember2: "3002802256",
    title: "Lintas Sumatra Racer",
    description: `Lintas Sumatra Racer adalah game balapan 3D bergaya arcade yang mengajak pemain menjelajahi serunya perjalanan di jalanan Sumatra. Pemain ditantang untuk menghindari kendaraan, mengumpulkan koin, menggunakan nitro, dan menyelesaikan berbagai misi selama balapan.

Game ini menghadirkan pengalaman balapan dengan fitur garasi mobil, pilihan warna kendaraan, sistem achievement, leaderboard, serta pengaturan permainan.

Tantang kecepatanmu, taklukkan jalanan, dan jadilah pembalap terbaik di Lintas Sumatra Racer!`,
    rawLink: "https://shakiranazla48-dot.github.io/LINTAS-SUMATRA-RACER/",
    category: "Action & Arena",
    inputMode: "Keyboard",
    accentColor: "amber",
    artifactKind: "vortex",
    coverImage: COVER_SIM_REFLEX,
    isFeatured: false
  },
  {
    excelRow: 38,
    excelId: 38,
    picName: "REVALDO JORGEN HUANG",
    nimPic: "2902634680",
    nimMember1: "2902639800",
    nimMember2: "2902676374",
    title: "PixelGrinder",
    description: "",
    rawLink: "https://itch.io/game/edit/5492493",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "amber",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 39,
    excelId: 39,
    picName: "LEANDRO LIMLIUS",
    nimPic: "2902654833",
    nimMember1: "2902658453",
    nimMember2: "2902709965",
    title: "Carbon Guess",
    description: "Tebak Mana yang lebih besar emisi karbonnya",
    rawLink: "https://carbonguess.vercel.app/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "cyan",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 40,
    excelId: 40,
    picName: "NICHOLAS JESSE SUSANTO",
    nimPic: "2902650684",
    nimMember1: "2902650684",
    nimMember2: null,
    title: "Sawitnation",
    description: "Pilih kelas, pilih kendaraannya, dan jalan sendiri atau bareng teman. Cari barang di rumah-rumah dan tempat istirahat di pinggir jalan, jual barang berharga, dan pastikan kendaraannya terus diisi bensin dan diperbaiki. Bertahan dari serangan dadakan, berburu bos tersembunyi, dan lihat apakah timmu bisa selamat keluar.",
    rawLink: "https://www.roblox.com/games/78439214242318/Sawitnation",
    category: "Stealth & Survival",
    inputMode: "Roblox (Keyboard & Mouse)",
    accentColor: "amber",
    artifactKind: "prism",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 41,
    excelId: 41,
    picName: "ENDO TANRIKI",
    nimPic: "3002738221",
    nimMember1: "3002881992",
    nimMember2: null,
    title: "Kensei Blades",
    description: "Kensei: Blades of Yomi is a 2D Samurai action-duel game built around precision parrying, Counter Slashes, posture breaks, and elemental Ultimate Arts. Choose from 6 warriors, forge 20 elemental blades, equip armor and Omamori charms, and defeat 10 Yokai Bosses across Single Player, Local 2P, and Online Multiplayer on Desktop and Mobile.",
    rawLink: "https://sites.google.com/view/kensei-blades-of-yomi",
    category: "Action & Arena",
    inputMode: "Keyboard / Touch",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  },
  {
    excelRow: 42,
    excelId: 42,
    picName: "SAMUEL SIMANGUNSONG",
    nimPic: "2902713855",
    nimMember1: "2902647494",
    nimMember2: "2902701552",
    title: "Ludo Chaos",
    description: `Selayaknya game ludo bisa mabar juga tapi yang membedakan terdapat fitur
-boost (x jumlah dadu)
-roket (kill lawan)
-proteksi
-change posisi pion`,
    rawLink: "https://pixelcapital.github.io/ludo-chaos/",
    category: "Puzzle & Logic",
    inputMode: "Mouse / Touch",
    accentColor: "amber",
    artifactKind: "cube",
    coverImage: COVER_PUZZLE_MOTION,
    isFeatured: false
  },
  {
    excelRow: 43,
    excelId: 43,
    picName: "RAFFA ALVARO TIRTA",
    nimPic: "3002893286",
    nimMember1: "3002882673",
    nimMember2: "3002916850",
    title: "Pc Dungeon",
    description: "Game grinding di dalam dungeon dengan hadiah quest berupa komponen komponen pc yg dibentuk menjadi satu pc lengkap",
    rawLink: "itsprofitcode.github.io/pcdungeontest/",
    category: "Action & Arena",
    inputMode: "Keyboard & Mouse",
    accentColor: "cyan",
    artifactKind: "blade",
    coverImage: COVER_ACTION_STEALTH,
    isFeatured: false
  }
];

var INITIAL_EXHIBITION_PROJECTS = RAW_EXCEL_ROWS.map((row) => ({
  ...row,
  projectCode: formatProjectCode(row.excelId),
  launchUrl: normalizeSafeLaunchUrl(row.rawLink),
  isVisible: true
}));

var NFC_UNLOCK_DURATION_MS = 60 * 60 * 1e3;

var DatabaseConfigError = class extends Error {
  constructor(message) {
    super(message);
    this.status = 503;
    this.name = "DatabaseConfigError";
  }
};

function generateNfcTapToken() {
  return crypto.randomBytes(12).toString("base64url");
}

function hashVisitorFingerprint(projectCode, visitorToken) {
  return crypto.createHash("sha256").update(`${projectCode}:${visitorToken}`).digest("hex");
}

function hashGlobalDeviceFingerprint(visitorToken) {
  return crypto.createHash("sha256").update(`GLOBAL_EXHIBITION:${visitorToken}`).digest("hex");
}

function timingSafeTokenMatch(expected, provided) {
  const a = crypto.createHash("sha256").update(expected).digest();
  const b = crypto.createHash("sha256").update(provided).digest();
  return crypto.timingSafeEqual(a, b);
}

function mapProjectRow(row, reviewsForProject) {
  const activeReviews = reviewsForProject.filter((r) => Number(r.is_hidden) === 0);
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  for (const r of activeReviews) {
    const score = Number(r.rating);
    if (distribution[score] !== void 0) {
      distribution[score] += 1;
      sum += score;
    }
  }
  const ratingCount = activeReviews.length;
  const avgRating = ratingCount > 0 ? Math.round((sum / ratingCount) * 10) / 10 : null;
  return {
    projectCode: row.project_code,
    excelRow: Number(row.excel_row),
    excelId: Number(row.excel_id),
    picName: row.pic_name,
    nimPic: row.nim_pic,
    nimMember1: row.nim_member_1,
    nimMember2: row.nim_member_2,
    title: row.title,
    description: row.description,
    rawLink: row.raw_link,
    launchUrl: row.launch_url,
    category: row.category,
    inputMode: row.input_mode,
    accentColor: row.accent_color === "amber" ? "amber" : "cyan",
    artifactKind: row.artifact_kind,
    coverImage: row.cover_image,
    isFeatured: Number(row.is_featured) === 1,
    isVisible: Number(row.is_visible) === 1,
    avgRating,
    ratingCount,
    distribution
  };
}

function hashScryptPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyScryptPassword(password, stored) {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

var EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32);

function getSigningKey() {
  const envKey = process.env.SESSION_SECRET?.trim();
  return envKey && envKey.length >= 16 ? envKey : EPHEMERAL_SIGNING_KEY;
}

function issueAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      exp: Date.now() + 12 * 60 * 60 * 1e3
    })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac("sha256", getSigningKey()).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

var { Pool } = pg;
var pool = null;
var initPromise = null;

function getConnectionString() {
  const url =
    process.env.DATABASE_URL_POOLED?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new DatabaseConfigError(
      "PostgreSQL database not configured. Add DATABASE_URL_POOLED or DATABASE_URL in Vercel Environment Variables."
    );
  }
  return url;
}

function getPool() {
  if (!pool) {
    const connectionString = getConnectionString();
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1") ||
      connectionString.includes("sslmode=disable");
    pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 1e4,
      connectionTimeoutMillis: 1e4,
      ssl: isLocal ? false : { rejectUnauthorized: false }
    });
  }
  return pool;
}

async function ensureReady() {
  const pgPool = getPool();
  if (!initPromise) {
    initPromise = (async () => {
      await pgPool.query(`
        CREATE TABLE IF NOT EXISTS projects (
          project_code TEXT PRIMARY KEY,
          excel_row INTEGER NOT NULL,
          excel_id INTEGER NOT NULL,
          pic_name TEXT NOT NULL,
          nim_pic TEXT NOT NULL,
          nim_member_1 TEXT,
          nim_member_2 TEXT,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          raw_link TEXT NOT NULL,
          launch_url TEXT,
          category TEXT NOT NULL,
          input_mode TEXT NOT NULL,
          accent_color TEXT NOT NULL,
          artifact_kind TEXT NOT NULL,
          cover_image TEXT NOT NULL,
          is_featured INTEGER NOT NULL DEFAULT 0,
          is_visible INTEGER NOT NULL DEFAULT 1,
          nfc_tap_token TEXT NOT NULL DEFAULT ''
        );

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS nfc_tap_token TEXT NOT NULL DEFAULT '';

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS nfc_tap_count INTEGER NOT NULL DEFAULT 0;

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS qr_scan_count INTEGER NOT NULL DEFAULT 0;

        CREATE TABLE IF NOT EXISTS reviews (
          id SERIAL PRIMARY KEY,
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          visitor_name TEXT NOT NULL,
          rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
          comment TEXT NOT NULL,
          fingerprint_hash TEXT NOT NULL,
          is_hidden INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS device_fingerprint_hash TEXT NOT NULL DEFAULT '';

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '';

        CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_visitor
          ON reviews(project_code, fingerprint_hash);

        CREATE INDEX IF NOT EXISTS idx_reviews_device_fp
          ON reviews(device_fingerprint_hash);

        CREATE TABLE IF NOT EXISTS nfc_unlocks (
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          fingerprint_hash TEXT NOT NULL,
          unlocked_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          unlock_method TEXT NOT NULL DEFAULT 'nfc',
          PRIMARY KEY (project_code, fingerprint_hash)
        );

        ALTER TABLE nfc_unlocks
          ADD COLUMN IF NOT EXISTS unlock_method TEXT NOT NULL DEFAULT 'nfc';

        CREATE TABLE IF NOT EXISTS booth_access_logs (
          id SERIAL PRIMARY KEY,
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          access_method TEXT NOT NULL CHECK (access_method IN ('nfc', 'qr')),
          fingerprint_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        ALTER TABLE booth_access_logs
          ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';

        ALTER TABLE booth_access_logs
          ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '';

        CREATE INDEX IF NOT EXISTS idx_booth_access_logs_lookup
          ON booth_access_logs(project_code, fingerprint_hash, access_method);

        CREATE TABLE IF NOT EXISTS admin_config (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
      for (const p of INITIAL_EXHIBITION_PROJECTS) {
        await pgPool.query(
          `INSERT INTO projects (
            project_code, excel_row, excel_id, pic_name, nim_pic,
            nim_member_1, nim_member_2, title, description, raw_link,
            launch_url, category, input_mode, accent_color, artifact_kind,
            cover_image, is_featured, is_visible, nfc_tap_token
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15,
            $16, $17, $18, $19
          )
          ON CONFLICT (project_code) DO UPDATE
            SET raw_link = EXCLUDED.raw_link,
                launch_url = EXCLUDED.launch_url
            WHERE TRIM(projects.raw_link) = '' AND TRIM(EXCLUDED.raw_link) <> ''`,
          [
            p.projectCode,
            p.excelRow,
            p.excelId,
            p.picName,
            p.nimPic,
            p.nimMember1,
            p.nimMember2,
            p.title,
            p.description,
            p.rawLink,
            p.launchUrl,
            p.category,
            p.inputMode,
            p.accentColor,
            p.artifactKind,
            p.coverImage,
            p.isFeatured ? 1 : 0,
            p.isVisible ? 1 : 0,
            generateNfcTapToken()
          ]
        );
      }
      const missingRes = await pgPool.query(
        "SELECT project_code FROM projects WHERE nfc_tap_token IS NULL OR TRIM(nfc_tap_token) = ''"
      );
      for (const row of missingRes.rows) {
        await pgPool.query(
          "UPDATE projects SET nfc_tap_token = $1 WHERE project_code = $2",
          [generateNfcTapToken(), row.project_code]
        );
      }
      const resetClaim = await pgPool.query(
        `INSERT INTO admin_config (key, value)
         VALUES ('migration_reset_ratings_2026_12_02_batch2', $1)
         ON CONFLICT (key) DO NOTHING
         RETURNING key`,
        [new Date().toISOString()]
      );
      if (resetClaim.rows[0]) {
        await pgPool.query("DELETE FROM reviews");
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return pgPool;
}

async function resolveProjectCode(pgPool, inputCode) {
  const cleaned = inputCode.trim().toUpperCase();
  if (!cleaned) return null;
  const byCode = await pgPool.query(
    "SELECT project_code FROM projects WHERE UPPER(project_code) = $1",
    [cleaned]
  );
  if (byCode.rows[0]) return byCode.rows[0].project_code;
  if (/^\d+$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    const byId = await pgPool.query(
      "SELECT project_code FROM projects WHERE excel_id = $1",
      [num]
    );
    if (byId.rows[0]) return byId.rows[0].project_code;
  }
  return null;
}

async function getAllActiveReviewsGrouped(pgPool) {
  const res = await pgPool.query(
    `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
     FROM reviews
     WHERE is_hidden = 0
     ORDER BY id DESC`
  );
  const map = new Map();
  for (const r of res.rows) {
    const list = map.get(r.project_code) ?? [];
    list.push(r);
    map.set(r.project_code, list);
  }
  return map;
}

function normalizeVisitorTokens(tokens) {
  const seen = new Set();
  for (const raw of tokens) {
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    if (trimmed.length >= 8 && trimmed.length <= 128) {
      seen.add(trimmed);
    }
  }
  return Array.from(seen);
}

async function getRatingLimitMode(pgPool) {
  const res = await pgPool.query(
    "SELECT value FROM admin_config WHERE key = 'rating_limit_mode'"
  );
  return res.rows[0]?.value === "per_booth" ? "per_booth" : "global";
}

async function getActiveTapUnlock(pgPool, projectCode, fingerprintHashes) {
  if (!fingerprintHashes || fingerprintHashes.length === 0) return null;
  const res = await pgPool.query(
    "SELECT expires_at FROM nfc_unlocks WHERE project_code = $1 AND fingerprint_hash = ANY($2)",
    [projectCode, fingerprintHashes]
  );
  const now = Date.now();
  let bestRow = null;
  let bestMs = 0;
  for (const row of res.rows) {
    const expiresMs = Date.parse(row.expires_at);
    if (Number.isFinite(expiresMs) && expiresMs > now && expiresMs > bestMs) {
      bestMs = expiresMs;
      bestRow = row;
    }
  }
  return bestRow;
}

var db = {
  async listPublicProjects() {
    const pgPool = await ensureReady();
    const projectRes = await pgPool.query(
      "SELECT * FROM projects WHERE is_visible = 1 ORDER BY excel_row ASC"
    );
    const reviewsByCode = await getAllActiveReviewsGrouped(pgPool);
    return projectRes.rows.map(
      (row) => mapProjectRow(row, reviewsByCode.get(row.project_code) ?? [])
    );
  },

  async getPublicProjectDetail(codeOrId, visitorTokens) {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, codeOrId);
    if (!resolved) return null;
    const projRes = await pgPool.query(
      "SELECT * FROM projects WHERE project_code = $1 AND is_visible = 1",
      [resolved]
    );
    const row = projRes.rows[0];
    if (!row) return null;
    const revRes = await pgPool.query(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
       FROM reviews
       WHERE project_code = $1 AND is_hidden = 0
       ORDER BY id DESC`,
      [resolved]
    );
    const cleanTokens = normalizeVisitorTokens(visitorTokens || []);
    const ratingLimitMode = await getRatingLimitMode(pgPool);
    let hasReviewed = false;
    let ratedOtherProjectCode = null;
    let canRate = false;
    let tapUnlockExpiresAt = null;
    if (cleanTokens.length > 0) {
      const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
      const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));
      const existing = await pgPool.query(
        "SELECT id FROM reviews WHERE project_code = $1 AND fingerprint_hash = ANY($2) LIMIT 1",
        [resolved, perProjectFps]
      );
      hasReviewed = Boolean(existing.rows[0]);
      if (!hasReviewed && ratingLimitMode === "global") {
        const otherRes = await pgPool.query(
          "SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash = ANY($1) LIMIT 1",
          [globalFps]
        );
        if (otherRes.rows[0]) {
          ratedOtherProjectCode = otherRes.rows[0].project_code;
        }
      }
      const activeUnlock = await getActiveTapUnlock(pgPool, resolved, perProjectFps);
      if (activeUnlock) {
        tapUnlockExpiresAt = activeUnlock.expires_at;
      }
      canRate = Boolean(activeUnlock) && !hasReviewed && !ratedOtherProjectCode;
    }
    return {
      project: mapProjectRow(row, revRes.rows),
      reviews: revRes.rows.map((r) => ({
        id: Number(r.id),
        projectCode: r.project_code,
        visitorName: r.visitor_name,
        rating: Number(r.rating),
        comment: r.comment,
        isHidden: Number(r.is_hidden) === 1,
        createdAt: r.created_at
      })),
      hasReviewed,
      ratedOtherProjectCode,
      ratingLimitMode,
      canRate,
      tapUnlockExpiresAt
    };
  },

  async unlockProjectViaTap(params) {
    const pgPool = await ensureReady();
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens || []);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: "Invalid visitor session identifier." };
    }
    const resolved = await resolveProjectCode(pgPool, params.codeOrId);
    if (!resolved) {
      return { ok: false, status: 404, error: "Project not found." };
    }
    const projRes = await pgPool.query(
      "SELECT project_code, nfc_tap_token FROM projects WHERE project_code = $1 AND is_visible = 1",
      [resolved]
    );
    const projectRow = projRes.rows[0];
    if (!projectRow) {
      return { ok: false, status: 404, error: "Project is not publicly visible." };
    }
    const cleanedTap = params.tapToken.trim();
    if (!cleanedTap || !timingSafeTokenMatch(projectRow.nfc_tap_token, cleanedTap)) {
      return {
        ok: false,
        status: 403,
        error: "Invalid booth token. Please tap the NFC card or scan the QR code at this game booth."
      };
    }
    const accessMethod = params.method === "qr" ? "qr" : "nfc";
    const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
    const now = Date.now();
    const unlockedAt = new Date(now).toISOString();
    const expiresAt = new Date(now + NFC_UNLOCK_DURATION_MS).toISOString();
    for (const fp of perProjectFps) {
      await pgPool.query(
        `INSERT INTO nfc_unlocks (project_code, fingerprint_hash, unlocked_at, expires_at, unlock_method)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (project_code, fingerprint_hash)
         DO UPDATE SET unlocked_at = EXCLUDED.unlocked_at,
                       expires_at = EXCLUDED.expires_at,
                       unlock_method = EXCLUDED.unlock_method`,
        [resolved, fp, unlockedAt, expiresAt, accessMethod]
      );
    }
    const recentLog = await pgPool.query(
      `SELECT created_at
       FROM booth_access_logs
       WHERE project_code = $1 AND fingerprint_hash = ANY($2) AND access_method = $3
       ORDER BY id DESC
       LIMIT 1`,
      [resolved, perProjectFps, accessMethod]
    );
    const lastTs = recentLog.rows[0] ? Date.parse(recentLog.rows[0].created_at) : 0;
    const isDuplicateBurst = Number.isFinite(lastTs) && now - lastTs < 15e3;
    if (!isDuplicateBurst) {
      await pgPool.query(
        `INSERT INTO booth_access_logs (project_code, access_method, fingerprint_hash, ip_address, user_agent, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          resolved,
          accessMethod,
          perProjectFps[0],
          params.ipAddress ?? "",
          params.userAgent ?? "",
          unlockedAt
        ]
      );
      if (accessMethod === "qr") {
        await pgPool.query(
          "UPDATE projects SET qr_scan_count = COALESCE(qr_scan_count, 0) + 1 WHERE project_code = $1",
          [resolved]
        );
      } else {
        await pgPool.query(
          "UPDATE projects SET nfc_tap_count = COALESCE(nfc_tap_count, 0) + 1 WHERE project_code = $1",
          [resolved]
        );
      }
    }
    const detail = await this.getPublicProjectDetail(resolved, cleanTokens);
    if (!detail) {
      return { ok: false, status: 500, error: "Failed to load unlocked project." };
    }
    return { ok: true, detail };
  },

  async createProjectReview(params) {
    const pgPool = await ensureReady();
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens || []);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: "Invalid visitor session identifier." };
    }
    const resolved = await resolveProjectCode(pgPool, params.codeOrId);
    if (!resolved) {
      return { ok: false, status: 404, error: "Project not found." };
    }
    const visibleRes = await pgPool.query(
      "SELECT project_code FROM projects WHERE project_code = $1 AND is_visible = 1",
      [resolved]
    );
    if (!visibleRes.rows[0]) {
      return { ok: false, status: 404, error: "Project is not publicly visible." };
    }
    const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
    const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));
    const existingRes = await pgPool.query(
      "SELECT id FROM reviews WHERE project_code = $1 AND fingerprint_hash = ANY($2) LIMIT 1",
      [resolved, perProjectFps]
    );
    if (existingRes.rows[0]) {
      return {
        ok: false,
        status: 409,
        error: "A rating from this device has already been recorded for this project."
      };
    }
    const ratingLimitMode = await getRatingLimitMode(pgPool);
    if (ratingLimitMode === "global") {
      const otherRes = await pgPool.query(
        "SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash = ANY($1) LIMIT 1",
        [globalFps]
      );
      if (otherRes.rows[0]) {
        return {
          ok: false,
          status: 409,
          error: `This device has already submitted its 1 exhibition rating (for ${otherRes.rows[0].project_code}). Only 1 rating per device is allowed.`
        };
      }
    }
    const activeUnlock = await getActiveTapUnlock(pgPool, resolved, perProjectFps);
    if (!activeUnlock) {
      return {
        ok: false,
        status: 403,
        error: "Rating is locked. Please tap the NFC card or scan the QR code at this game booth to unlock rating."
      };
    }
    const nowIso = new Date().toISOString();
    try {
      await pgPool.query(
        `INSERT INTO reviews (
          project_code, visitor_name, rating, comment, fingerprint_hash, device_fingerprint_hash, ip_address, user_agent, is_hidden, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9)`,
        [
          resolved,
          params.visitorName,
          params.rating,
          params.comment,
          perProjectFps[0],
          globalFps[0],
          params.ipAddress ?? "",
          params.userAgent ?? "",
          nowIso
        ]
      );
    } catch (err) {
      if (err && err.code === "23505") {
        return {
          ok: false,
          status: 409,
          error: "A rating from this device has already been recorded for this project."
        };
      }
      throw err;
    }
    const detail = await this.getPublicProjectDetail(resolved, cleanTokens);
    if (!detail) {
      return { ok: false, status: 500, error: "Failed to reload updated project detail." };
    }
    return { ok: true, detail };
  },

  async getAdminAuthStatus() {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      return { configured: true, source: "env" };
    }
    const pgPool = await ensureReady();
    const res = await pgPool.query(
      "SELECT value FROM admin_config WHERE key = 'admin_password_hash'"
    );
    if (res.rows[0]?.value) {
      return { configured: true, source: "claimed" };
    }
    return { configured: false, source: "unclaimed" };
  },

  async claimInitialAdminPassword(password) {
    const status = await this.getAdminAuthStatus();
    if (status.configured) return false;
    const pgPool = await ensureReady();
    const hashed = hashScryptPassword(password);
    const res = await pgPool.query(
      "INSERT INTO admin_config (key, value) VALUES ('admin_password_hash', $1) ON CONFLICT (key) DO NOTHING",
      [hashed]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async verifyAdminPassword(password) {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      const a = crypto.createHash("sha256").update(password).digest();
      const b = crypto.createHash("sha256").update(envPass).digest();
      return crypto.timingSafeEqual(a, b);
    }
    const pgPool = await ensureReady();
    const res = await pgPool.query(
      "SELECT value FROM admin_config WHERE key = 'admin_password_hash'"
    );
    const row = res.rows[0];
    if (!row) return false;
    return verifyScryptPassword(password, row.value);
  },

  async getAdminOverview() {
    const pgPool = await ensureReady();
    const projRes = await pgPool.query("SELECT * FROM projects ORDER BY excel_row ASC");
    const reviewsByCode = await getAllActiveReviewsGrouped(pgPool);
    const projects = projRes.rows.map((row) => ({
      ...mapProjectRow(row, reviewsByCode.get(row.project_code) ?? []),
      nfcTapToken: row.nfc_tap_token,
      nfcTapCount: Number(row.nfc_tap_count ?? 0),
      qrScanCount: Number(row.qr_scan_count ?? 0)
    }));
    const titleByCode = new Map();
    for (const p of projects) {
      titleByCode.set(p.projectCode, p.title);
    }
    const revRes = await pgPool.query(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at, device_fingerprint_hash, ip_address, user_agent
       FROM reviews
       ORDER BY id DESC`
    );
    const reviews = revRes.rows.map((r) => ({
      id: Number(r.id),
      projectCode: r.project_code,
      projectTitle: titleByCode.get(r.project_code) ?? r.project_code,
      visitorName: r.visitor_name,
      rating: Number(r.rating),
      comment: r.comment,
      isHidden: Number(r.is_hidden) === 1,
      createdAt: r.created_at,
      ipAddress: r.ip_address ?? "",
      userAgent: r.user_agent ?? "",
      deviceHash: r.device_fingerprint_hash ? r.device_fingerprint_hash.slice(0, 12) : ""
    }));
    const ratingLimitMode = await getRatingLimitMode(pgPool);
    return {
      projects,
      reviews,
      ratingLimitMode,
      stats: {
        totalProjects: projects.length,
        visibleProjects: projects.filter((p) => p.isVisible).length,
        totalReviews: reviews.length,
        hiddenReviews: reviews.filter((r) => r.isHidden).length,
        totalNfcTaps: projects.reduce((sum, p) => sum + p.nfcTapCount, 0),
        totalQrScans: projects.reduce((sum, p) => sum + p.qrScanCount, 0)
      }
    };
  },

  async setAdminRatingLimitMode(mode) {
    const pgPool = await ensureReady();
    const normalized = mode === "per_booth" ? "per_booth" : "global";
    await pgPool.query(
      `INSERT INTO admin_config (key, value)
       VALUES ('rating_limit_mode', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [normalized]
    );
  },

  async rotateProjectTapToken(code) {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, code);
    if (!resolved) return false;
    const res = await pgPool.query(
      "UPDATE projects SET nfc_tap_token = $1 WHERE project_code = $2",
      [generateNfcTapToken(), resolved]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async updateProjectAdminFlags(code, updates) {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, code);
    if (!resolved) return false;
    const existingRes = await pgPool.query(
      "SELECT is_visible, is_featured FROM projects WHERE project_code = $1",
      [resolved]
    );
    const existing = existingRes.rows[0];
    if (!existing) return false;
    const nextVisible =
      typeof updates.isVisible === "boolean" ? (updates.isVisible ? 1 : 0) : existing.is_visible;
    const nextFeatured =
      typeof updates.isFeatured === "boolean" ? (updates.isFeatured ? 1 : 0) : existing.is_featured;
    const res = await pgPool.query(
      "UPDATE projects SET is_visible = $1, is_featured = $2 WHERE project_code = $3",
      [nextVisible, nextFeatured, resolved]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async moderateReviewVisibility(reviewId, isHidden) {
    const pgPool = await ensureReady();
    const res = await pgPool.query("UPDATE reviews SET is_hidden = $1 WHERE id = $2", [
      isHidden ? 1 : 0,
      reviewId
    ]);
    return (res.rowCount ?? 0) > 0;
  },

  async deleteReviewById(reviewId) {
    const pgPool = await ensureReady();
    const res = await pgPool.query("DELETE FROM reviews WHERE id = $1", [reviewId]);
    return (res.rowCount ?? 0) > 0;
  },

  async resetAllReviews() {
    const pgPool = await ensureReady();
    const res = await pgPool.query("DELETE FROM reviews");
    return res.rowCount ?? 0;
  }
};

var DEVICE_COOKIE_NAME = "sanyo_device_id";

function parseCookieValue(req, name) {
  const cookieHeader = req.header("cookie");
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

function isValidDeviceToken(value) {
  if (!value) return false;
  const trimmed = String(value).trim();
  return trimmed.length >= 8 && trimmed.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

function resolveVisitorTokens(req, res, bodyToken, issueIfMissing = false) {
  const cookieToken = parseCookieValue(req, DEVICE_COOKIE_NAME);
  const headerToken = req.header("x-visitor-token");
  const payloadToken = typeof bodyToken === "string" ? bodyToken : void 0;
  const validCookie = isValidDeviceToken(cookieToken) ? cookieToken.trim() : null;
  const validHeader = isValidDeviceToken(headerToken) ? headerToken.trim() : null;
  const validPayload = isValidDeviceToken(payloadToken) ? payloadToken.trim() : null;
  let activeCookie = validCookie;
  if (!activeCookie && (validHeader || validPayload || issueIfMissing)) {
    activeCookie = validHeader || validPayload || crypto.randomBytes(16).toString("hex");
    const isHttps = req.secure || req.header("x-forwarded-proto") === "https";
    const cookieParts = [
      `${DEVICE_COOKIE_NAME}=${encodeURIComponent(activeCookie)}`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      "Max-Age=31536000"
    ];
    if (isHttps) {
      cookieParts.push("Secure");
    }
    res.setHeader("Set-Cookie", cookieParts.join("; "));
  }
  const tokens = new Set();
  if (activeCookie) tokens.add(activeCookie);
  if (validHeader) tokens.add(validHeader);
  if (validPayload) tokens.add(validPayload);
  return Array.from(tokens);
}

function sanitizeClientIp(raw) {
  if (!raw) return "";
  let candidate = String(raw).split(",")[0]?.trim() ?? "";
  if (!candidate) return "";
  if (candidate.startsWith("::ffff:")) {
    candidate = candidate.slice(7);
  }
  if (candidate.startsWith("[")) {
    const closeIdx = candidate.indexOf("]");
    if (closeIdx > 1) {
      candidate = candidate.slice(1, closeIdx);
    }
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.split(":")[0] ?? candidate;
  }
  const cleaned = candidate.replace(/[^a-fA-F0-9:.]/g, "").slice(0, 64);
  return /^[a-fA-F0-9:.]{3,64}$/.test(cleaned) ? cleaned : "";
}

function sanitizeUserAgent(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(/[\r\n\t\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 256);
}

function extractClientMetadata(req) {
  const ipCandidates = [
    req.header("x-vercel-forwarded-for"),
    req.header("x-real-ip"),
    req.header("cf-connecting-ip"),
    req.header("x-forwarded-for"),
    req.ip,
    req.socket?.remoteAddress
  ];
  let ipAddress = "";
  for (const candidate of ipCandidates) {
    const parsed = sanitizeClientIp(candidate);
    if (parsed) {
      ipAddress = parsed;
      break;
    }
  }
  const userAgent = sanitizeUserAgent(req.header("user-agent"));
  return { ipAddress, userAgent };
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.header("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !verifyAdminToken(match[1].trim())) {
    res.status(401).json({ error: "Unauthorized. Please sign in to the admin console." });
    return;
  }
  next();
}

function createApiApp() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req, res) => {
    const dbDriver =
      process.env.DATABASE_URL_POOLED?.trim() ||
      process.env.POSTGRES_URL?.trim() ||
      process.env.DATABASE_URL?.trim()
        ? "postgres"
        : "unconfigured";
    res.json({ ok: true, db: dbDriver });
  });

  app.get(
    "/api/projects",
    asyncHandler(async (req, res) => {
      const projects = await db.listPublicProjects();
      const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
      const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
      const featured = req.query.featured === "true";
      const filtered = projects.filter((p) => {
        if (featured && !p.isFeatured) return false;
        if (category && category !== "All" && p.category !== category) return false;
        if (search) {
          const haystack = [
            p.projectCode,
            p.title,
            p.picName,
            p.nimPic,
            p.nimMember1 ?? "",
            p.nimMember2 ?? "",
            p.description,
            p.category
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      });
      res.json({ projects: filtered });
    })
  );

  app.get(
    "/api/projects/:code",
    asyncHandler(async (req, res) => {
      const code = String(req.params.code ?? "");
      const visitorTokens = resolveVisitorTokens(req, res, void 0, false);
      const detail = await db.getPublicProjectDetail(code, visitorTokens);
      if (!detail) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      res.json(detail);
    })
  );

  app.post(
    "/api/projects/:code/unlock",
    asyncHandler(async (req, res) => {
      const code = String(req.params.code ?? "");
      const body = req.body ?? {};
      const visitorTokens = resolveVisitorTokens(req, res, body.visitorToken, true);
      if (visitorTokens.length === 0) {
        res.status(400).json({ error: "Invalid visitor session identifier." });
        return;
      }
      const tapToken = typeof body.tapToken === "string" ? body.tapToken.trim() : "";
      if (!tapToken || tapToken.length > 128) {
        res.status(400).json({ error: "Invalid booth token." });
        return;
      }
      const method = body.method === "qr" ? "qr" : "nfc";
      const { ipAddress, userAgent } = extractClientMetadata(req);
      const result = await db.unlockProjectViaTap({
        codeOrId: code,
        tapToken,
        visitorTokens,
        method,
        ipAddress,
        userAgent
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json(result.detail);
    })
  );

  app.post(
    "/api/projects/:code/reviews",
    asyncHandler(async (req, res) => {
      const code = String(req.params.code ?? "");
      const body = req.body ?? {};
      const visitorTokens = resolveVisitorTokens(req, res, body.visitorToken, true);
      if (visitorTokens.length === 0) {
        res.status(400).json({ error: "Invalid visitor session identifier." });
        return;
      }
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: "Rating must be an integer between 1 and 5." });
        return;
      }
      const rawName = typeof body.visitorName === "string" ? body.visitorName.trim() : "";
      const visitorName = rawName || "Exhibition Visitor";
      if (visitorName.length > 60) {
        res.status(400).json({ error: "Visitor name must be 60 characters or fewer." });
        return;
      }
      const comment = typeof body.comment === "string" ? body.comment.trim() : "";
      if (comment.length > 1500) {
        res.status(400).json({ error: "Feedback must be 1500 characters or fewer." });
        return;
      }
      const { ipAddress, userAgent } = extractClientMetadata(req);
      const result = await db.createProjectReview({
        codeOrId: code,
        visitorName,
        rating,
        comment,
        visitorTokens,
        ipAddress,
        userAgent
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json(result.detail);
    })
  );

  app.get(
    "/api/admin/status",
    asyncHandler(async (_req, res) => {
      res.json(await db.getAdminAuthStatus());
    })
  );

  app.post(
    "/api/admin/setup",
    asyncHandler(async (req, res) => {
      const body = req.body ?? {};
      const password = typeof body.password === "string" ? body.password.trim() : "";
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: "Admin password must be between 6 and 128 characters." });
        return;
      }
      const claimed = await db.claimInitialAdminPassword(password);
      if (!claimed) {
        res.status(409).json({ error: "Admin passcode is already configured." });
        return;
      }
      res.status(201).json({ token: issueAdminToken() });
    })
  );

  app.post(
    "/api/admin/login",
    asyncHandler(async (req, res) => {
      const status = await db.getAdminAuthStatus();
      if (!status.configured) {
        res.status(409).json({ error: "Admin password has not been initialized yet." });
        return;
      }
      const body = req.body ?? {};
      const password = typeof body.password === "string" ? body.password : "";
      if (!password || !(await db.verifyAdminPassword(password))) {
        res.status(401).json({ error: "Invalid admin passcode." });
        return;
      }
      res.json({ token: issueAdminToken() });
    })
  );

  app.get(
    "/api/admin/overview",
    requireAdminAuth,
    asyncHandler(async (_req, res) => {
      res.json(await db.getAdminOverview());
    })
  );

  app.patch(
    "/api/admin/settings",
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const body = req.body ?? {};
      if (body.ratingLimitMode !== "global" && body.ratingLimitMode !== "per_booth") {
        res.status(400).json({ error: "Invalid ratingLimitMode value." });
        return;
      }
      await db.setAdminRatingLimitMode(body.ratingLimitMode);
      res.json(await db.getAdminOverview());
    })
  );

  app.patch(
    "/api/admin/projects/:code",
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const code = String(req.params.code ?? "");
      const body = req.body ?? {};
      const updates = {};
      if (typeof body.isVisible === "boolean") updates.isVisible = body.isVisible;
      if (typeof body.isFeatured === "boolean") updates.isFeatured = body.isFeatured;
      if (Object.keys(updates).length === 0) {
        res.status(400).json({ error: "No valid update fields provided." });
        return;
      }
      const updated = await db.updateProjectAdminFlags(code, updates);
      if (!updated) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      res.json(await db.getAdminOverview());
    })
  );

  app.post(
    "/api/admin/projects/:code/rotate-tap",
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const code = String(req.params.code ?? "");
      const ok = await db.rotateProjectTapToken(code);
      if (!ok) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      res.json(await db.getAdminOverview());
    })
  );

  app.patch(
    "/api/admin/reviews/:id",
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const reviewId = Number.parseInt(String(req.params.id ?? ""), 10);
      const body = req.body ?? {};
      if (!Number.isInteger(reviewId) || reviewId <= 0 || typeof body.isHidden !== "boolean") {
        res.status(400).json({ error: "Invalid review moderation request." });
        return;
      }
      const ok = await db.moderateReviewVisibility(reviewId, body.isHidden);
      if (!ok) {
        res.status(404).json({ error: "Review not found." });
        return;
      }
      res.json(await db.getAdminOverview());
    })
  );

  app.delete(
    "/api/admin/reviews/:id",
    requireAdminAuth,
    asyncHandler(async (req, res) => {
      const reviewId = Number.parseInt(String(req.params.id ?? ""), 10);
      if (!Number.isInteger(reviewId) || reviewId <= 0) {
        res.status(400).json({ error: "Invalid review ID." });
        return;
      }
      const ok = await db.deleteReviewById(reviewId);
      if (!ok) {
        res.status(404).json({ error: "Review not found." });
        return;
      }
      res.json(await db.getAdminOverview());
    })
  );

  app.post(
    "/api/admin/reviews/reset",
    requireAdminAuth,
    asyncHandler(async (_req, res) => {
      await db.resetAllReviews();
      res.json(await db.getAdminOverview());
    })
  );

  app.use((err, _req, res, _next) => {
    if (err instanceof DatabaseConfigError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error("API Error:", err);
    res.status(500).json({ error: "Internal server error." });
  });

  return app;
}

var app = createApiApp();

export default function handler(req, res) {
  const parsed = new URL(req.url || "/", "http://localhost");
  const rewrittenPath = parsed.searchParams.get("__path");
  if (rewrittenPath !== null) {
    parsed.searchParams.delete("__path");
    const cleanPath = rewrittenPath.replace(/^\/+/, "");
    const qs = parsed.searchParams.toString();
    req.url = `/api/${cleanPath}${qs ? `?${qs}` : ""}`;
  }
  return app(req, res);
}
