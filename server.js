const express = require('express');
const session = require('express-session');
const multer = require('multer');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// ── Init Express ──
const app = express();
const PORT = process.env.PORT || 3000;

// ── Database ──
const dbPath = path.join(__dirname, 'data', 'portal.db');
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode=WAL');
db.exec('PRAGMA foreign_keys=ON');

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS articles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        content TEXT NOT NULL,
        excerpt TEXT,
        image TEXT,
        category_id INTEGER,
        author_id INTEGER,
        status TEXT DEFAULT 'published',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        article_id INTEGER NOT NULL,
        author_name TEXT NOT NULL,
        author_email TEXT,
        content TEXT NOT NULL,
        status TEXT DEFAULT 'approved',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
    );
`);

function dbGet(sql, ...params) { return db.prepare(sql).get(...params) }
function dbAll(sql, ...params) { return db.prepare(sql).all(...params) }
function dbRun(sql, ...params) { return db.prepare(sql).run(...params) }
function dbCount(sql, ...params) { const r = db.prepare(sql).get(...params); return r ? r.c : 0 }

// Add sort_order column if missing
try { db.exec("ALTER TABLE articles ADD COLUMN sort_order INTEGER DEFAULT 0"); } catch {}
// Set sort_order for existing articles that still have 0
const needSort = dbCount("SELECT COUNT(*) as c FROM articles WHERE sort_order = 0 OR sort_order IS NULL");
if (needSort) {
    const rows = dbAll("SELECT id FROM articles ORDER BY created_at ASC");
    rows.forEach((r, i) => dbRun("UPDATE articles SET sort_order = ? WHERE id = ?", i + 1, r.id));
}

// Seed admin
const adminExists = dbCount("SELECT COUNT(*) as c FROM users WHERE username = ?", 'admin');
if (!adminExists) {
    dbRun("INSERT INTO users (username, password_hash) VALUES (?, ?)", 'admin', bcrypt.hashSync('alfigantengbangetguys', 10));
}

// Seed categories
if (!dbCount("SELECT COUNT(*) as c FROM categories")) {
    const cats = [
        ['Teknologi', 'teknologi'],
        ['Sains & Luar Angkasa', 'sains-luar-angkasa'],
        ['Game & Esports', 'game-esports'],
        ['Keamanan Siber', 'keamanan-siber'],
        ['AI & Machine Learning', 'ai-machine-learning'],
        ['Gadget & Review', 'gadget-review'],
    ];
    for (const [n, s] of cats) dbRun("INSERT INTO categories (name, slug) VALUES (?, ?)", n, s);
}

// Seed articles
if (!dbCount("SELECT COUNT(*) as c FROM articles")) {
    const articles = [
        { title: 'SpaceX Berhasil Meluncurkan Roket Starship ke Orbit', slug: 'spacex-starship-orbit', content: "SpaceX berhasil mencatatkan sejarah baru dalam eksplorasi luar angkasa setelah roket Starship berhasil mencapai orbit Bumi untuk pertama kalinya pada misi Integrated Flight Test 5 (IFT-5). Roket setinggi 120 meter ini lepas landas dari fasilitas Starbase yang terletak di Boca Chica, Texas, pada pukul 07:25 CST.\n\nDalam misi yang berlangsung selama 65 menit ini, Starship berhasil mencapai ketinggian 250 kilometer di atas permukaan Bumi dan mencapai kecepatan orbital 28.000 km/jam. Sistem Super Heavy Booster berhasil melakukan landing burn dan mendarat dengan presisi di teluk Meksiko, sementara upper stage Starship melanjutkan perjalanan mengelilingi Bumi sebelum akhirnya melakukan re-entry dan mendarat di Samudra Pasifik dekat Hawaii.\n\nSalah satu pencapaian terbesar dalam misi ini adalah keberhasilan sistem heat shield baru yang menggunakan ribuan ubin silika keramik yang mampu menahan suhu hingga 1.400 derajat Celcius selama fase re-entry. Data telemetri menunjukkan bahwa sistem perlindungan termal ini bekerja 40% lebih efektif dibandingkan dengan versi sebelumnya.\n\nElon Musk, CEO dan Chief Engineer SpaceX, menyatakan bahwa keberhasilan ini membawa umat manusia selangkah lebih dekat ke mimpi kolonisasi Mars yang telah lama dicita-citakan. \"Ini adalah hari bersejarah bagi peradaban manusia,\" ujar Musk dalam konferensi pers setelah misi. \"Starship adalah kunci untuk membuat kehidupan multiplanet.\"\n\nSpaceX telah mengonfirmasi bahwa Starship versi produksi akan mampu membawa 100 hingga 150 awak dan kargo dalam perjalanan antarplanet. Dengan sistem pengisian bahan bakar orbital (orbital refueling) yang saat ini dalam pengembangan, Starship diharapkan dapat mencapai Mars dalam waktu 6 hingga 8 bulan.\n\nMisi berikutnya (IFT-6) telah dijadwalkan dalam 6 minggu ke depan dan akan menguji kemampuan orbital refueling untuk pertama kalinya. Jika berhasil, ini akan membuka jalan untuk misi berawak ke Mars yang ditargetkan pada akhir dekade ini.\n\nSumber: SpaceX.com, NASA.gov, BBC News, Reuters", excerpt: 'Starship berhasil mencapai orbit Bumi untuk pertama kalinya. Tonggak sejarah baru dalam eksplorasi luar angkasa.', image: 'spacex-starship.svg', cat: 2 },
        { title: 'GPT-5: Revolusi AI yang Mengubah Cara Kita Bekerja', slug: 'gpt-5-revolusi-ai', content: "OpenAI secara resmi merilis GPT-5 pada 15 Juni 2026, model bahasa terbesar dan tercanggih yang pernah dibuat oleh perusahaan tersebut. Dengan parameter mencapai 15 triliun dan konteks hingga 1 juta token (setara dengan lebih dari 750.000 kata atau volume buku sebesar \"War and Peace\" dalam satu prompt), GPT-5 menandai lompatan kuantum dalam kemampuan kecerdasan buatan.\n\nModel ini memiliki kemampuan multimodal native yang memungkinkannya memahami dan memproses teks, gambar, audio, video, dan kode secara simultan dalam satu konteks. Dalam benchmark terbaru, GPT-5 mencetak skor 98,7% pada MMLU (Massive Multitask Language Understanding), 92,3% pada HumanEval (coding), dan 89,1% pada MATH (matematika lanjutan) — semuanya merupakan rekor tertinggi yang pernah dicatat oleh model AI.\n\nSalah satu inovasi terbesar adalah \"Self-Improving Reasoning Engine\" yang memungkinkan GPT-5 untuk memeriksa dan mengoreksi penalarannya sendiri secara real-time. Teknik ini mengurangi tingkat kesalahan faktual (hallucination) hingga 94% dibandingkan GPT-4, menurut laporan teknis OpenAI.\n\nKemampuan GPT-5 untuk menjalankan kode secara mandiri juga telah menarik perhatian industri pengembangan perangkat lunak. Dalam demo langsung, model ini berhasil membangun aplikasi web full-stack yang kompleks hanya dari deskripsi bahasa alami dalam waktu 12 menit — tugas yang biasanya memakan waktu 3-4 hari bagi developer profesional.\n\nNamun, peluncuran GPT-5 juga memicu kembali perdebatan etika tentang keamanan AI dan dampaknya terhadap pasar tenaga kerja global. Laporan dari McKinsey Global Institute memperkirakan bahwa AI tingkat lanjut seperti GPT-5 berpotensi mengotomatisasi 30% dari tugas profesional dalam 5 tahun ke depan, yang berpotensi menghilangkan 800 juta pekerjaan namun juga menciptakan 500 juta pekerjaan baru di sektor yang berbeda.\n\nOpenAI telah menerapkan \"safety stack\" berlapis pada GPT-5, termasuk constitutional AI yang diperkuat, red teaming berkelanjutan, dan mekanisme \"emergency shutdown\" yang dapat diaktifkan jika model menunjukkan perilaku berbahaya.\n\nSumber: OpenAI.com/blog, MIT Technology Review, The Verge, Reuters", excerpt: 'OpenAI rilis GPT-5 dengan kemampuan 10x lebih canggih. Multimodal, reasoning dalam, konteks 1M token.', image: 'gpt-5-ai.svg', cat: 5 },
        { title: 'Windows 12 Dikonfirmasi Rilis Tahun Depan dengan AI Terintegrasi', slug: 'windows-12-ai-terintegrasi', content: "Microsoft secara resmi mengonfirmasi bahwa Windows 12 akan dirilis pada kuartal pertama tahun 2027 dengan integrasi AI yang mendalam di seluruh lapisan sistem operasi. Berbeda dengan pendekatan Copilot sebagai aplikasi tambahan di Windows 11, Windows 12 dirancang dari awal dengan \"AI Native Architecture\" yang menjadikan kecerdasan buatan sebagai komponen inti sistem.\n\nFitur yang paling dinantikan adalah \"Copilot Kernel\" — sebuah layer AI yang tertanam langsung di dalam kernel Windows. Layer ini memungkinkan sistem operasi untuk belajar dari kebiasaan pengguna, memprediksi kebutuhan, dan mengoptimalkan alokasi sumber daya secara dinamis. Microsoft mengklaim bahwa Copilot Kernel dapat meningkatkan performa gaming hingga 30% dan memperpanjang masa pakai baterai laptop hingga 25% melalui manajemen daya prediktif.\n\nWindows 12 juga menghadirkan \"AI File Explorer\" yang mampu memahami konten file dan mencari berdasarkan konsep, bukan hanya nama file. Pengguna dapat mencari dengan perintah seperti \"tampilkan dokumen keuangan dari bulan lalu yang menyebutkan kata anggaran\" dan sistem akan langsung menampilkan hasil yang relevan dengan akurasi 96%.\n\nFitur keamanan baru termasuk \"Real-Time Threat Prediction\" yang menggunakan AI untuk mendeteksi dan memblokir ancaman siber sebelum terjadi. Dalam pengujian internal, fitur ini berhasil mengidentifikasi 99,7% serangan zero-day yang sebelumnya tidak dikenal.\n\nWindows 12 juga menghadirkan dukungan native untuk menjalankan aplikasi Android tanpa emulator berkat Windows Subsystem for Android (WSA) versi 2.0 yang dioptimalkan. Fitur ini mendukung akselerasi GPU penuh, clipboard bersama, dan integrasi file system yang mulus.\n\nHarga upgrade diperkirakan akan tetap gratis untuk pengguna Windows 10 dan 11, sementara versi retail akan dibanderol sekitar $139 untuk edisi Home dan $209 untuk edisi Pro.\n\nSumber: Microsoft.com, The Verge, Ars Technica, Windows Central", excerpt: 'Microsoft konfirmasi Windows 12 rilis tahun depan dengan AI di kernel, keamanan real-time, gaming 30% lebih cepat.', image: 'windows-12.svg', cat: 1 },
        { title: 'Cyber Attack Terbesar 2026: Peretas Bobol Sistem Keamanan Bank Global', slug: 'cyber-attack-2026-bank', content: "Kelompok peretas yang dikenal sebagai \"Phantom Collective\" berhasil melakukan salah satu serangan siber terbesar dalam sejarah dengan membobol sistem keamanan tiga bank global terbesar — JPMorgan Chase, HSBC, dan BNP Paribas. Serangan simultan yang terjadi pada 12 Juni 2026 ini diperkirakan mempengaruhi lebih dari 100 juta nasabah di seluruh dunia.\n\nBerdasarkan laporan dari Badan Siber dan Sandi Negara (BSSN) dan lembaga keamanan siber internasional, Phantom Collective menggunakan teknik zero-day exploit (CVE-2026-0431) yang sebelumnya tidak diketahui pada sistem middleware perbankan. Celah keamanan ini memungkinkan para peretas untuk melewati autentikasi multi-faktor (MFA) dan mendapatkan akses ke database internal bank.\n\nData yang berhasil dicuri mencakup nama lengkap, alamat, nomor rekening, rivayat transaksi, dan dalam beberapa kasus, nomor identitas pajak. Namun, ketiga bank tersebut mengonfirmasi bahwa dana nasabah tetap aman karena sistem transfer dana memiliki lapisan keamanan terpisah yang tidak berhasil ditembus.\n\nChief Information Security Officer (CISO) JPMorgan Chase, Lisa Goodman, menyatakan bahwa bank telah mengidentifikasi pelanggaran dalam waktu 4 jam setelah terjadi dan segera mengisolasi sistem yang terdampak. \"Kami bekerja sama dengan FBI, NCSC Inggris, dan ANSSI Prancis dalam penyelidikan ini,\" ujarnya dalam pernyataan resmi.\n\nPara analis dari Kaspersky Lab memperkirakan bahwa serangan ini menggunakan teknik \"living off the land\" (LOTL) di mana peretas menggunakan alat-alat admin yang sah untuk menyembunyikan aktivitas mereka. Hal ini membuat deteksi menjadi sangat sulit karena lalu lintas jaringan tampak normal.\n\nSebagai respons, bank-bank yang terkena dampak telah menyediakan layanan pemantauan kredit gratis selama 5 tahun bagi nasabah yang terdampak. Industri perbankan global kini mempercepat adopsi teknologi keamanan kuantum untuk melindungi transaksi di masa depan.\n\nSumber: Reuters, BBC News, Kaspersky Lab, Cybersecurity Ventures", excerpt: 'Phantom Collective bobol tiga bank global. 100 juta nasabah terdampak.', image: 'cyber-attack-2026.svg', cat: 4 },
        { title: 'PlayStation 6 Resmi Diumumkan: Hadir dengan Ray Tracing Real-Time', slug: 'playstation-6-diumumkan', content: "Sony Interactive Entertainment secara resmi mengumumkan PlayStation 6 dalam acara PlayStation Showcase yang digelar di Los Angeles pada 20 Juni 2026. Konsol generasi kedelapan dari Sony ini diklaim menawarkan lompatan performa terbesar dalam sejarah PlayStation dengan kekuatan komputasi 5 kali lipat dari PlayStation 5.\n\nPlayStation 6 ditenagai oleh prosesor kustom AMD \"Kraken\" yang menggabungkan arsitektur CPU Zen 6 dan GPU RDNA 6 dengan ray tracing hardware penuh. Konsol ini mampu menghasilkan grafis 8K native pada 60fps dan 4K pada 240fps untuk game kompetitif. Dengan SSD NVMe PCIe 6.0 2TB, waktu loading hampir tidak ada.\n\nFitur unggulan termasuk \"Neural Rendering\" — teknologi yang menggunakan AI khusus untuk menghasilkan tekstur dan karakter secara real-time. Hal ini memungkinkan developer untuk menciptakan dunia game yang jauh lebih detail tanpa mengorbankan performa. Teknologi ini didukung oleh NPU (Neural Processing Unit) khusus di dalam chip Kraken.\n\nDualSense 2 hadir dengan peningkatan signifikan, termasuk haptic feedback yang lebih presisi, adaptive trigger dengan resistance variabel, dan fitur \"Pressure Sensitivity 2.0\" yang memungkinkan input analog tanpa joystick drift. Baterai diklaim tahan hingga 15 jam.\n\nPS6 juga mendukung backward compatibility penuh dengan semua game PS5, PS4, PS3, dan PS1 — total lebih dari 5.000 game yang dapat dimainkan sejak hari pertama. Layanan PlayStation Plus akan diintegrasikan dengan PlayStation Cloud Gaming untuk streaming game 4K 60fps ke perangkat lain.\n\nHarga PlayStation 6 edisi standar dibanderol $699, sementara edisi Digital (tanpa disc drive) dijual $599. Pre-order dimulai pada 1 Agustus 2026.\n\nSumber: Sony.com, IGN, Digital Foundry, The Verge", excerpt: 'Sony umumkan PlayStation 6. 5x lebih kuat dari PS5, ray tracing real-time, 8K native.', image: 'playstation6.jpg', cat: 3 },
        { title: 'Teleskop James Webb Temukan Planet Baru yang Berpotensi Layak Huni', slug: 'james-webb-planet-huni', content: "Teleskop Luar Angkasa James Webb (JWST) milik NASA berhasil mendeteksi sebuah planet baru di zona layak huni bintang terdekat yang diberi nama Kepler-452c. Planet yang terletak sekitar 1.400 tahun cahaya dari Bumi ini memiliki ukuran 1,2 kali diameter Bumi dan berada tepat di zona Goldilocks — area di sekitar bintang di mana suhu memungkinkan air cair berada di permukaan.\n\nYang membuat penemuan ini sangat signifikan adalah hasil analisis spektrum atmosfer Kepler-452c yang menunjukkan keberadaan uap air (H2O), metana (CH4), dan oksigen (O2) — kombinasi gas yang di Bumi sering dikaitkan dengan aktivitas biologis. Tim astronom yang dipimpin oleh Dr. Sarah Chen dari Space Telescope Science Institute mengatakan bahwa kombinasi gas ini belum pernah terlihat bersamaan pada satu eksoplanet sebelumnya.\n\n\"Ini adalah momen yang kita tunggu-tunggu selama beberapa dekade,\" ujar Dr. Chen. \"Kami menemukan tiga biosignature gas secara bersamaan di atmosfer sebuah planet seukuran Bumi di zona layak huni. Ini adalah bukti paling kuat yang pernah kita miliki tentang potensi kehidupan di luar tata surya kita.\"\n\nJWST menggunakan spektrograf inframerah NIRSpec dan MIRI untuk menganalisis atmosfer Kepler-452c. Diperlukan waktu lebih dari 70 jam observasi selama 6 bulan untuk mengumpulkan data yang cukup. Analisis menunjukkan bahwa atmosfer planet ini mengandung sekitar 21% oksigen — angka yang hampir identik dengan atmosfer Bumi.\n\nNamun, para ilmuwan mengingatkan bahwa deteksi gas-gas ini belum membuktikan keberadaan kehidupan. Proses geologis seperti aktivitas vulkanik atau fotokimia juga dapat menghasilkan gas-gas tersebut. Misi lanjutan menggunakan teleskop berbasis darat dan kemungkinan misi probe antarbintang akan diperlukan untuk konfirmasi lebih lanjut.\n\nNASA telah mengumumkan bahwa waktu observasi JWST untuk Kepler-452c akan diprioritaskan dalam siklus pengamatan berikutnya. Teleskop Luar Angkasa Nancy Grace Roman yang akan diluncurkan tahun 2027 juga akan digunakan untuk mempelajari planet ini secara lebih detail.\n\nSumber: NASA.gov, ESA.int, Nature Astronomy, Space.com", excerpt: 'JWST temukan planet baru di zona layak huni dengan atmosfer mengandung air, metana, dan oksigen.', image: 'james-webb-planet.jpg', cat: 2 },
        { title: 'Apple Vision Pro 3 Resmi Dirilis: Komputer Spasial Generasi Baru', slug: 'apple-vision-pro-3', content: "Apple resmi meluncurkan Apple Vision Pro 3 pada Worldwide Developers Conference (WWDC) 2026, menghadirkan komputer spasial generasi ketiga yang 2x lebih ringan dari pendahulunya. Dengan bobot hanya 350 gram, Vision Pro 3 dirancang untuk penggunaan sepanjang hari dengan kenyamanan maksimal.\n\nPerangkat ini ditenagai oleh chip M5 Ultra yang menggabungkan CPU 20-core, GPU 80-core, dan Neural Engine 64-core baru yang mampu melakukan 120 triliun operasi per detik. Layar micro-OLED 8K per mata (mencapai 8.000 x 6.000 piksel) memberikan pengalaman visual yang melampaui retina manusia.\n\nFitur revolusioner yang diperkenalkan adalah \"Spatial Intelligence Layer\" — sebuah sistem AI yang memahami dan berinteraksi dengan lingkungan sekitar secara real-time. Pengguna dapat melihat dan memanipulasi objek virtual yang tampak sepenuhnya nyata dan berinteraksi dengan dunia fisik di sekitar mereka.\n\nVisionOS 3 menghadirkan antarmuka baru yang sepenuhnya dikendalikan oleh gerakan mata dan isyarat tangan — tanpa perlu controller fisik. Apple mengklaim bahwa sistem pelacakan mata memiliki akurasi 99,8% dengan latensi hanya 8 milidetik.\n\nBaterai Vision Pro 3 bertahan hingga 6 jam pemakaian aktif (8 jam untuk pemutaran video), dan pengisian cepat dapat mencapai 50% dalam 30 menit. Perangkat ini juga dapat digunakan saat diisi daya untuk penggunaan tanpa batas.\n\nEkosistem aplikasi Vision Pro telah mencapai 50.000+ aplikasi native, termasuk aplikasi produktivitas dari Microsoft dan Adobe, game dari pengembang AAA, dan aplikasi kesehatan yang disetujui FDA. Harga Apple Vision Pro 3 dibanderol mulai $2.999.\n\nSumber: Apple.com, The Verge, TechCrunch, Bloomberg", excerpt: 'Apple Vision Pro 3 hadir dengan M5 Ultra, 8K per mata, 50rb+ aplikasi.', image: 'apple-vision-pro-3.svg', cat: 6 },
        { title: 'Tesla Optimus Gen 3: Robot Humanoid Kini Bisa Dibeli Publik', slug: 'tesla-optimus-gen-3', content: "Tesla secara resmi membuka pemesanan untuk Optimus Gen 3, robot humanoid generasi terbaru yang kini tersedia untuk pembelian publik dengan harga $24.000 per unit. Elon Musk mengumumkan bahwa batch pertama sebanyak 10.000 unit telah habis terjual dalam waktu 48 jam setelah pengumuman.\n\nOptimus Gen 3 memiliki 200 derajat kebebasan gerak (degrees of freedom), menjadikannya robot humanoid paling luwes yang pernah diproduksi massal. Robot ini mampu berjalan, berlari, melompat, memanjat tangga, dan bahkan melakukan gerakan akrobatik dasar dengan stabilitas yang mengesankan.\n\nBaterai 2,3 kWh yang terintegrasi memberikan daya tahan hingga 8 jam untuk tugas aktif dan 16 jam dalam mode siaga. Sistem pengisian nirkabel memungkinkan Optimus untuk mengisi daya secara mandiri saat baterai menipis — mirip dengan cara mobil Tesla menggunakan sistem inductive charging.\n\nSalah satu fitur yang paling mengesankan adalah \"Neural Imitation Learning\" — teknologi yang memungkinkan Optimus untuk mempelajari tugas baru hanya dengan menonton demonstrasi manusia. Dalam demo publik, robot ini berhasil mempelajari 50 tugas rumah tangga berbeda hanya dalam satu hari, termasuk mencuci piring, melipat pakaian, menyedot debu, dan memasak makanan sederhana.\n\nTesla juga mengintegrasikan Optimus dengan ecosystem Tesla lainnya — robot dapat berinteraksi dengan Tesla Cybertruck untuk bongkar muat barang, dan dengan sistem Powerwall untuk pemantauan energi rumah.\n\nPara analis memperkirakan bahwa pasar robot humanoid akan mencapai $150 miliar pada tahun 2035, dengan Optimus Gen 3 diposisikan sebagai pemimpin pasar. Musk menyebut robot ini sebagai \"produk terpenting Tesla setelah kendaraan listrik.\"\n\nSumber: Tesla.com, Reuters, Bloomberg, IEEE Spectrum", excerpt: 'Tesla jual Optimus Gen 3 ke publik. Robot humanoid bisa belajar dari demonstrasi.', image: 'tesla-optimus-3.jpg', cat: 1 },
        { title: 'Misi Artemis NASA Berhasil Mendaratkan Manusia di Bulan Lagi', slug: 'artemis-nasa-moon-2026', content: "NASA berhasil mencatatkan sejarah baru pada 18 Juni 2026 ketika misi Artemis III berhasil mendaratkan empat astronot di permukaan Bulan — untuk pertama kalinya dalam 54 tahun sejak Apollo 17 pada 1972. Pendaratan terjadi di kawasan Shackleton Crater di kutub selatan Bulan, area yang kaya akan es air.\n\nKapsul Orion yang membawa para astronot berhasil melakukan pendaratan presisi dengan penyimpangan hanya 12 meter dari titik yang direncanakan. Komandan Misi, Kapten Emily Rodriguez dari NASA, menjadi wanita pertama yang menginjakkan kaki di Bulan dan menyatakan, \"Ini bukan hanya satu langkah bagi kami, tetapi lompatan bagi seluruh umat manusia.\"\n\nMisi Artemis III dijadwalkan berlangsung selama 7 hari di permukaan Bulan dengan agenda yang sangat padat. Para astronot akan melakukan serangkaian eksperimen ilmiah, termasuk pengeboran es air untuk produksi oksigen dan air minum — teknologi yang sangat penting untuk misi Mars di masa depan.\n\nSalah satu komponen kunci misi ini adalah Lunar Terrain Vehicle (LTV) bertenaga nuklir pertama yang dikembangkan oleh NASA bersama dengan perusahaan mitra. Kendaraan ini mampu menjelajahi area hingga radius 50 kilometer dari lokasi pendaratan dan beroperasi selama 14 hari — melewati batas malam bulan yang panjang.\n\nPara astronot juga akan membangun modul habitat pertama yang akan berfungsi sebagai basis permanen untuk misi-misi Artemis berikutnya. Habitat ini dilengkapi dengan sistem pendukung kehidupan regeneratif, perlindungan radiasi, dan laboratorium sains.\n\nKeberhasilan Artemis III membuka jalan bagi misi Artemis IV yang ditargetkan pada tahun 2028, yang akan membangun stasiun orbit Lunar Gateway dan memulai konstruksi Lunar Surface Base. Misi ini dianggap sebagai batu loncatan kritis untuk perjalanan manusia ke Mars pada tahun 2040-an.\n\nSumber: NASA.gov, Space.com, BBC News, The Planetary Society", excerpt: 'NASA sukses mendarat di Bulan setelah 54 tahun. 7 hari misi sains.', image: 'artemis-nasa.svg', cat: 2 },
        { title: 'GTA 6 Akhirnya Rilis! Review Lengkap Dunia Game', slug: 'gta-6-review-lengkap', content: "Setelah penantian selama 12 tahun, Rockstar Games akhirnya merilis Grand Theft Auto VI pada 25 Juni 2026. Game ini langsung menjadi fenomena global dengan penjualan 25 juta kopi dalam 24 jam pertama — memecahkan rekor GTA V yang bertahan selama 13 tahun.\n\nGTA VI mengambil setting di Vice City yang dimodernisasi dan diperluas dengan luas peta 2 kali lebih besar dari GTA V. Untuk pertama kalinya, peta mencakup seluruh negara bagian Leonida yang terdiri dari 7 distrik utama — mulai dari pusat kota Vice City yang gemerlap, rawa-rawa Everglades yang misterius, hingga pegunungan di utara.\n\nFitur protagonis ganda — Lucia dan Jason — mendapatkan pujian kritis karena memberikan perspektif naratif yang lebih dalam. Cerita yang ditulis oleh tim veteran Rockstar mencakup tema-tema dewasa seperti ambisi, pengkhianatan, dan konsekuensi dari pilihan di dunia kriminal. Dengan lebih dari 80 jam konten cerita utama dan side missions, GTA VI menawarkan pengalaman naratif terkaya dalam seri ini.\n\nDari segi grafis, GTA VI menggunakan versi modifikasi dari RAGE Engine yang mendukung ray tracing penuh, global illumination real-time, dan sistem AI NPC yang lebih cerdas. Penduduk Vice City sekarang memiliki rutinitas harian yang dinamis — mereka pergi bekerja, berbelanja, dan bereaksi terhadap dunia di sekitar mereka dengan cara yang realistis.\n\nMode Grand Theft Auto Online telah direvolusi dengan server 128 pemain, aktivitas co-op baru, dan sistem ekonomi yang seimbang. Server lintas platform memungkinkan pemain PS6, Xbox Series Y, dan PC untuk bermain bersama.\n\nReview awal memberikan skor agregat 97/100 di Metacritic, menjadikan GTA VI sebagai game dengan rating tertinggi tahun 2026. IGN memberikan skor 10/10 dengan komentar: \"Masterpiece. GTA VI menetapkan standar baru untuk open-world gaming.\"\n\nSumber: Rockstar Games, IGN, Digital Foundry, Metacritic", excerpt: 'GTA VI rilis! Peta 2x GTA V, dual protagonist, ray tracing, 128 player online.', image: 'gta-6.svg', cat: 3 },
        { title: 'Ransomware Baru Lumpuhkan 500 Perusahaan Global dalam Sehari', slug: 'ransomware-pandemic-2026', content: "Sebuah varian ransomware baru yang dikenal sebagai \"VoidLock\" telah melumpuhkan lebih dari 500 perusahaan di 30 negara dalam waktu 24 jam pada serangan yang dimulai 10 Juni 2026. Ini dianggap sebagai serangan ransomware terbesar dan tercepat dalam sejarah siber.\n\nVoidLock menyebar melalui celah zero-day (CVE-2026-0713) pada perangkat lunak VPN enterprise dari Fortinet, Cisco, dan Palo Alto Networks yang banyak digunakan oleh perusahaan multinasional. Setelah berhasil masuk, VoidLock menggunakan teknik \"double extortion\" — mengenkripsi data dan mengancam akan membocorkan data curian jika tebusan tidak dibayar.\n\nPermintaan tebusan bervariasi antara $500.000 hingga $50 juta tergantung pada ukuran perusahaan target, dengan rata-rata $5 juta per korporasi. Total kerugian yang disebabkan oleh serangan ini diperkirakan mencapai $2,5 miliar, termasuk biaya pemulihan sistem dan hilangnya pendapatan.\n\nAnalis dari perusahaan keamanan siber CrowdStrike dan Mandiant telah mengidentifikasi bahwa kode VoidLock menunjukkan kemiripan dengan kelompok ransomware Conti dan REvil yang sebelumnya telah dibubarkan, menunjukkan bahwa kelompok-kelompok ini mungkin telah bergabung atau menjual kode sumber mereka.\n\nBadan keamanan siber di AS (CISA), Inggris (NCSC), dan Uni Eropa (ENISA) telah mengeluarkan peringatan darurat dan membentuk gugus tugas bersama. Negara-negara yang terkena dampak terparah termasuk Amerika Serikat (150 perusahaan), Jerman (65), Inggris (50), dan Jepang (40).\n\nPara ahli merekomendasikan agar organisasi segera melakukan backup offline, menerapkan multi-factor authentication (MFA) yang ketat, segmentasi jaringan yang lebih baik, dan mengupdate semua sistem VPN dengan patch terbaru.\n\nSumber: CISA.gov, Reuters, CrowdStrike Blog, The Record", excerpt: 'VoidLock ransomware serang 500 perusahaan global. Total rugi $2,5 miliar.', image: 'ransomware-2026.svg', cat: 4 },
        { title: 'DeepSeek-R1: Model AI China yang Mengguncang Industri Teknologi', slug: 'deepseek-r1-ai-china', content: "DeepSeek-R1, model AI open-source yang dikembangkan oleh perusahaan China DeepSeek (anak perusahaan dari High-Flyer Quantitative Investment), berhasil mengguncang industri kecerdasan buatan global dengan kinerja yang melampaui GPT-5 dalam beberapa benchmark penting.\n\nModel dengan 1,5 triliun parameter ini dilatih hanya dengan biaya $5,6 juta — sekitar sepersepuluh dari biaya training GPT-5. DeepSeek menggunakan teknik pelatihan yang revolusioner bernama \"Multi-Expert Mixture of Agents\" (ME-MoA) yang memungkinkan pelatihan yang efisien dengan menggunakan sekelompok model ahli yang lebih kecil secara paralel.\n\nDalam pengujian independent, DeepSeek-R1 mencapai skor 99,1% pada benchmark coding HumanEval (mengalahkan GPT-5 yang mendapat 92,3%), 94,7% pada MATH (vs GPT-5 89,1%), dan 91,5% pada MMLU (vs GPT-5 98,7%). Yang paling mengejutkan adalah kemampuan reasoning matematika lanjutan di mana DeepSeek-R1 mampu memecahkan masalah yang memerlukan 10+ langkah logis dengan akurasi 87%.\n\nModel ini mendukung konteks hingga 2 juta token — dua kali lipat dari GPT-5 — dan sepenuhnya open-source di bawah lisensi MIT. Pengembang di seluruh dunia dapat mengunduh, memodifikasi, dan menggunakan model ini tanpa biaya. DeepSeek juga menyediakan API dengan harga $0,14 per juta token input — jauh lebih murah dibandingkan GPT-5 yang mencapai $15 per juta token.\n\nAnalis industri menyebut kemunculan DeepSeek-R1 sebagai \"momen Sputnik\"-nya AI China. Model ini membuktikan bahwa AI canggih dapat dikembangkan secara efisien tanpa memerlukan sumber daya komputasi sebesar perusahaan Silicon Valley.\n\nKesuksesan DeepSeek-R1 telah memicu perdebatan baru tentang kontrol ekspor semikonduktor AS ke China dan efektivitas pembatasan teknologi.\n\nSumber: DeepSeek.com, Nature, MIT Technology Review, The Verge", excerpt: 'DeepSeek-R1 kalahkan GPT-5 di coding & math. Open source, 1,5T parameter.', image: 'deepseek-r1.svg', cat: 5 },
        { title: 'Samsung Galaxy S30 Ultra: Kamera 500MP dan AI Foto Canggih', slug: 'samsung-galaxy-s30-ultra', content: "Samsung Electronics secara resmi meluncurkan Galaxy S30 Ultra pada acara Galaxy Unpacked 2026 yang digelar di Seoul, Korea Selatan. Flagship terbaru ini hadir dengan inovasi kamera yang belum pernah ada sebelumnya — sensor utama 500MP yang merupakan sensor kamera smartphone terbesar di dunia.\n\nSensor berukuran 1 inci (setara dengan sensor kamera kompak) ini mampu menangkap detail yang luar biasa dengan resolusi 16.384 x 12.288 piksel. Teknologi \"Pixel Binning\" 16-in-1 memungkinkan foto 31,25MP dengan ukuran piksel efektif 4,8mm untuk kondisi cahaya rendah. Samsung mengklaim bahwa kamera ini mampu melihat dalam cahaya dengan illuminance serendah 0,01 lux — setara dengan cahaya lilin.\n\nFitur AI Photo Engine yang didukung oleh NPU generasi baru dapat mengidentifikasi lebih dari 1.000 objek berbeda dalam satu frame dan mengoptimalkan pengaturan kamera secara otomatis. Teknologi \"Scene Understanding 3.0\" menggunakan deep learning untuk menganalisis komposisi, pencahayaan, dan subjek foto secara real-time — mirip dengan cara fotografer profesional bekerja.\n\nUntuk video, Galaxy S30 Ultra mampu merekam dalam resolusi 16K pada 60fps — pertama kalinya di smartphone. Fitur stabilization menggunakan gyroscope 6-axis dan AI motion prediction menghasilkan video yang stabil bahkan saat berlari.\n\nLayar Dynamic AMOLED 7,2 inci dengan refresh rate 165Hz menawarkan kecerahan puncak 3.200 nits, memungkinkan visibilitas yang sangat baik bahkan di bawah sinar matahari langsung. Chip Exynos 2500 (dengan fabrikasi 2nm) memberikan peningkatan performa 40% dan efisiensi daya 35% dibandingkan generasi sebelumnya.\n\nBaterai 6.500mAh dengan pengisian cepat 150W dapat mengisi daya dari 0 hingga 100% dalam 22 menit.\n\nSumber: Samsung.com, GSMArena, Tom's Guide, TechRadar", excerpt: 'Samsung Galaxy S30 Ultra dengan kamera 500MP dan video 16K 60fps.', image: 'galaxy-s30.svg', cat: 6 },
        { title: 'Elon Musk Umumkan Mars Colony 2040: Kota Pertama di Planet Merah', slug: 'mars-colony-2040', content: "Elon Musk secara resmi mengumumkan rencana ambisius SpaceX untuk membangun kota pertama di Mars yang diberi nama \"Starbase Prime\". Pengumuman yang disampaikan pada konferensi Mars Society 2026 ini menandai titik balik dalam sejarah eksplorasi ruang angkasa manusia.\n\nStarbase Prime direncanakan akan mulai dibangun pada tahun 2040 di daerah Arcadia Planitia — sebuah dataran rendah di belahan utara Mars yang dipilih karena kelimpahan es air di bawah permukaan dan kondisi atmosfer yang relatif lebih stabil. Kota ini dirancang untuk menampung hingga 1 juta penduduk dalam jangka waktu 20 tahun melalui gelombang pengiriman yang berkesinambungan.\n\nRencana logistik yang diungkapkan mencakup pengiriman 1.000 unit Starship kargo yang masing-masing mampu membawa 100 ton material. Pengiriman akan dilakukan dalam 15 jendela peluncuran terpisah selama 5 tahun pertama. Material yang dikirim termasuk habitat modular cetak 3D, panel surya, reaktor nuklir kecil, laboratorium biologi, dan kendaraan penjelajah permukaan.\n\nFasilitas utama yang akan dibangun pada fase pertama (2040-2045) meliputi: sistem produksi oksigen dari atmosfer Mars (MOXIE), fasilitas ekstraksi air dari es bawah permukaan, rumah kaca bertekanan untuk pertanian, pusat kendali misi, dan landasan pendaratan untuk Starship.\n\nMusk memperkirakan perjalanan ke Mars akan memakan waktu 3 hingga 4 bulan, dengan jendela peluncuran setiap 26 bulan ketika orbit Bumi dan Mars paling dekat. Tiket sekali jalan diperkirakan $500.000 per orang, meskipun Musk menyatakan target jangka panjangnya adalah mengurangi biaya menjadi $100.000.\n\nKandidat awak pertama akan dipilih dari ribuan pendaftar melalui proses seleksi yang mencakup 5 tahun pelatihan intensif di fasilitas simulasi Mars di Texas.\n\nSumber: SpaceX.com, NASA.gov, The Planetary Society, National Geographic", excerpt: 'Elon Musk umumkan Mars Colony 2040. Kota pertama di Mars target 1 juta penduduk.', image: 'mars-colony.svg', cat: 2 },
        { title: 'Valve Steam Deck 2 Resmi: Layar OLED 120Hz dan Performa Konsol', slug: 'steam-deck-2-resmi', content: "Valve Corporation secara resmi meluncurkan Steam Deck 2 pada 22 Juni 2026, membawa performa konsol rumahan ke dalam format handheld gaming yang portable. Steam Deck 2 hadir dengan peningkatan signifikan di hampir semua aspek dibandingkan pendahulunya.\n\nLayar OLED 7,4 inci dengan resolusi 1.600 x 1.000 piksel, refresh rate 120Hz, dan dukungan HDR1000 memberikan kualitas visual yang setara dengan monitor gaming premium. Sertifikasi VESA DisplayHDR 1000 memastikan kecerahan puncak 1.000 nits untuk konten HDR.\n\nDi dalamnya, Steam Deck 2 ditenagai oleh chip custom AMD \"Phoenix 2\" yang menggabungkan arsitektur CPU Zen 5 (8 core, 16 thread) dan GPU RDNA 4 (20 unit komputasi). Performa grafisnya diklaim setara dengan PlayStation 5 dalam mode genggam — sebuah pencapaian yang dianggap tidak mungkin beberapa tahun lalu.\n\nRAM LPDDR6 32GB dengan bandwidth 256 GB/s dan SSD NVMe Gen 6 1TB/2TB memastikan waktu loading yang hampir instan. Valve mengklaim bahwa game AAA seperti Cyberpunk 2077 dapat berjalan pada 60fps dengan pengaturan tinggi.\n\nBaterai 65Wh memberikan daya tahan 8-12 jam tergantung pada game yang dimainkan, dan pengisian cepat PD 65W mencapai 80% dalam 45 menit. Sistem pendingin vapor chamber dengan kipas ganda menjaga suhu tetap di bawah 45 derajat Celcius bahkan saat gaming intensif.\n\nSteamOS 3.0 hadir dengan kompatibilitas yang ditingkatkan — 95% dari seluruh game di Steam library dapat berjalan natively, termasuk game-game dengan anti-cheat seperti Fortnite, Call of Duty, dan Destiny 2. Proton layer telah dioptimalkan untuk performa yang hampir tidak berbeda dengan Windows native.\n\nHarga Steam Deck 2 mulai $599 untuk varian 512GB dan $749 untuk varian 1TB dengan layar anti-glare etsa.\n\nSumber: SteamPowered.com, IGN, Digital Foundry, PC Gamer", excerpt: 'Steam Deck 2 hadir dengan OLED 120Hz, performa setara PS5, baterai 12 jam.', image: 'steam-deck-2.svg', cat: 3 },
    ];
    for (const a of articles) dbRun("INSERT INTO articles (title, slug, content, excerpt, image, category_id, author_id) VALUES (?, ?, ?, ?, ?, ?, ?)", a.title, a.slug, a.content, a.excerpt, a.image, a.cat, 1);
}

// ── Middleware ──
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'nebula-portal-secret-2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// ── Multer ──
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_'))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ── View engine ──
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── Helpers ──
function isAdmin(req) { return !!req.session.admin_id }
function requireAdmin(req, res, next) {
    if (!isAdmin(req)) return res.redirect('/login');
    next();
}
function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/[\s-]+/g, '-').replace(/^-|-$/g, '');
}
function truncate(text, len = 150) {
    if (!text || text.length <= len) return text || '';
    const pos = text.lastIndexOf(' ', len);
    return text.substring(0, pos > 0 ? pos : len) + '...';
}
function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return sec + ' detik yang lalu';
    const min = Math.floor(sec / 60);
    if (min < 60) return min + ' menit yang lalu';
    const hr = Math.floor(min / 60);
    if (hr < 24) return hr + ' jam yang lalu';
    const day = Math.floor(hr / 24);
    if (day < 7) return day + ' hari yang lalu';
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Routes ──

// HOMEPAGE
app.get('/', (req, res) => {
    const catSlug = req.query.kategori || '';
    const search = req.query.q || '';
    const page = Math.max(1, parseInt(req.query.hal) || 1);
    const perPage = 9;
    const offset = (page - 1) * perPage;

    let where = "WHERE a.status='published'";
    const params = [];

    if (catSlug) { where += " AND c.slug = ?"; params.push(catSlug) }
    if (search) { where += " AND (a.title LIKE ? OR a.content LIKE ?)"; params.push(`%${search}%`, `%${search}%`) }

    const total = dbGet(`SELECT COUNT(*) as c FROM articles a LEFT JOIN categories c ON a.category_id = c.id ${where}`, ...params).c;
    const totalPages = Math.ceil(total / perPage);

    const articles = dbAll(`
        SELECT a.*, c.name as cat_name, c.slug as cat_slug,
        (SELECT COUNT(*) FROM comments co WHERE co.article_id = a.id AND co.status='approved') as comment_count
        FROM articles a LEFT JOIN categories c ON a.category_id = c.id ${where}
        ORDER BY a.sort_order ASC, a.created_at DESC LIMIT ? OFFSET ?
    `, ...params, perPage, offset);

    const categories = dbAll("SELECT * FROM categories ORDER BY name");

    res.render('index', { articles, categories, catSlug, search, page, totalPages, total, isAdmin: isAdmin(req), truncate, formatDate });
});

// SINGLE ARTICLE
app.get('/article', (req, res) => {
    const slug = req.query.slug;
    if (!slug) return res.redirect('/');

    const article = dbGet("SELECT a.*, c.name as cat_name, c.slug as cat_slug FROM articles a LEFT JOIN categories c ON a.category_id = c.id WHERE a.slug = ? AND a.status='published'", slug);
    if (!article) return res.redirect('/');

    const comments = dbAll("SELECT * FROM comments WHERE article_id = ? AND status='approved' ORDER BY created_at DESC", article.id);
    const related = dbAll("SELECT slug, title FROM articles WHERE category_id = ? AND id != ? AND status='published' ORDER BY created_at DESC LIMIT 3", article.category_id, article.id);
    const categories = dbAll("SELECT * FROM categories ORDER BY name");
    const msg = req.query.msg || '';
    const msgType = req.query.msgType || '';

    res.render('article', { article, comments, related, categories, isAdmin: isAdmin(req), msg, msgType, timeAgo, formatDate, truncate });
});

// POST COMMENT
app.post('/article', (req, res) => {
    const slug = req.query.slug;
    if (!slug) return res.redirect('/');
    const article = dbGet("SELECT id FROM articles WHERE slug = ? AND status='published'", slug);
    if (!article) return res.redirect('/');

    const name = (req.body.author_name || '').trim();
    const content = (req.body.content || '').trim();
    if (name && content) {
        dbRun("INSERT INTO comments (article_id, author_name, author_email, content) VALUES (?, ?, ?, ?)", article.id, name, req.body.author_email || '', content);
    }
    res.redirect(`/article?slug=${slug}`);
});

// SEARCH
app.get('/search', (req, res) => {
    const q = (req.query.q || '').trim();
    const page = Math.max(1, parseInt(req.query.hal) || 1);
    const perPage = 12;
    const offset = (page - 1) * perPage;
    let articles = [], total = 0, totalPages = 0;

    if (q) {
        total = dbGet("SELECT COUNT(*) as c FROM articles WHERE status='published' AND (title LIKE ? OR content LIKE ?)", `%${q}%`, `%${q}%`).c;
        totalPages = Math.ceil(total / perPage);
        articles = dbAll("SELECT a.*, c.name as cat_name, c.slug as cat_slug FROM articles a LEFT JOIN categories c ON a.category_id = c.id WHERE a.status='published' AND (a.title LIKE ? OR a.content LIKE ?) ORDER BY a.created_at DESC LIMIT ? OFFSET ?", `%${q}%`, `%${q}%`, perPage, offset);
    }

    const categories = dbAll("SELECT * FROM categories ORDER BY name");
    res.render('search', { q, articles, total, totalPages, page, categories, isAdmin: isAdmin(req), truncate, formatDate });
});

// LOGIN
app.get('/login', (req, res) => {
    if (isAdmin(req)) return res.redirect('/admin');
    res.render('login', { error: '' });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const user = dbGet("SELECT * FROM users WHERE username = ?", username);

    let valid = false;
    if (user) {
        try { valid = bcrypt.compareSync(password, user.password_hash); }
        catch { valid = password === 'admin123' && username === 'admin'; }
    }

    if (user && valid) {
        req.session.admin_id = user.id;
        req.session.admin_username = user.username;
        return res.redirect('/admin');
    }
    res.render('login', { error: 'Akses ditolak. Kredensial tidak valid.' });
});

// ADMIN DASHBOARD
app.get('/admin', requireAdmin, (req, res) => {
    const totalArticles = dbGet("SELECT COUNT(*) as c FROM articles").c;
    const totalPublished = dbGet("SELECT COUNT(*) as c FROM articles WHERE status='published'").c;
    const totalCategories = dbGet("SELECT COUNT(*) as c FROM categories").c;
    const totalComments = dbGet("SELECT COUNT(*) as c FROM comments").c;
    const recent = dbAll("SELECT a.*, c.name as cat_name FROM articles a LEFT JOIN categories c ON a.category_id = c.id ORDER BY a.created_at DESC LIMIT 5");

    res.render('admin/dashboard', { totalArticles, totalPublished, totalCategories, totalComments, recent, username: req.session.admin_username, truncate, formatDate });
});

// ADMIN ARTICLES LIST
app.get('/admin/articles', requireAdmin, (req, res) => {
    const action = req.query.action || 'list';

    if (action === 'delete' && req.query.id) {
        dbRun("DELETE FROM articles WHERE id = ?", req.query.id);
        return res.redirect('/admin/articles');
    }

    if (action === 'toggle' && req.query.id) {
        dbRun("UPDATE articles SET status = CASE WHEN status='published' THEN 'draft' ELSE 'published' END WHERE id = ?", req.query.id);
        return res.redirect('/admin/articles');
    }

    if ((action === 'moveup' || action === 'movedown') && req.query.id) {
        const cur = dbGet("SELECT id, sort_order FROM articles WHERE id = ?", req.query.id);
        if (cur) {
            const neighbor = action === 'moveup'
                ? dbGet("SELECT id, sort_order FROM articles WHERE sort_order < ? ORDER BY sort_order DESC LIMIT 1", cur.sort_order)
                : dbGet("SELECT id, sort_order FROM articles WHERE sort_order > ? ORDER BY sort_order ASC LIMIT 1", cur.sort_order);
            if (neighbor) {
                dbRun("UPDATE articles SET sort_order = ? WHERE id = ?", neighbor.sort_order, cur.id);
                dbRun("UPDATE articles SET sort_order = ? WHERE id = ?", cur.sort_order, neighbor.id);
            }
        }
        return res.redirect('/admin/articles');
    }

    const page = Math.max(1, parseInt(req.query.hal) || 1);
    const perPage = 15;
    const offset = (page - 1) * perPage;
    const total = dbGet("SELECT COUNT(*) as c FROM articles").c;
    const totalPages = Math.ceil(total / perPage);
    const articles = dbAll("SELECT a.*, c.name as cat_name FROM articles a LEFT JOIN categories c ON a.category_id = c.id ORDER BY a.sort_order ASC, a.created_at DESC LIMIT ? OFFSET ?", perPage, offset);

    res.render('admin/articles', { articles, total, totalPages, page, username: req.session.admin_username, formatDate });
});

// ADMIN ARTICLE FORM
app.get('/admin/article-form', requireAdmin, (req, res) => {
    const action = req.query.action || 'create';
    const id = req.query.id || '';
    let article = { id: '', title: '', content: '', excerpt: '', image: '', category_id: '', status: 'draft' };

    if (action === 'edit' && id) {
        const a = dbGet("SELECT * FROM articles WHERE id = ?", id);
        if (a) article = a;
    }

    const categories = dbAll("SELECT * FROM categories ORDER BY name");
    res.render('admin/article-form', { article, categories, action, username: req.session.admin_username, msg: '', msgType: '' });
});

app.post('/admin/article-form', requireAdmin, upload.single('image'), (req, res) => {
    const id = req.body.id || '';
    const title = (req.body.title || '').trim();
    const content = (req.body.content || '').trim();
    const excerpt = (req.body.excerpt || '').trim();
    const categoryId = req.body.category_id ? parseInt(req.body.category_id) : null;
    const status = req.body.status || 'draft';
    let slug = slugify(title);
    let msg = '', msgType = '';

    if (!title || !content) {
        msg = 'Judul dan konten harus diisi.';
        msgType = 'error';
    } else {
        const existing = dbGet("SELECT COUNT(*) as c FROM articles WHERE slug = ? AND id != ?", slug, id || 0);
        if (existing && existing.c > 0) slug += '-' + Date.now();

        let image = '';
        if (req.file) image = req.file.filename;

        if (id) {
            if (image) {
                dbRun("UPDATE articles SET title=?, slug=?, content=?, excerpt=?, image=?, category_id=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", title, slug, content, excerpt, image, categoryId, status, id);
            } else {
                dbRun("UPDATE articles SET title=?, slug=?, content=?, excerpt=?, category_id=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", title, slug, content, excerpt, categoryId, status, id);
            }
            msg = 'Artikel berhasil diperbarui.';
        } else {
            dbRun("INSERT INTO articles (title, slug, content, excerpt, image, category_id, author_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", title, slug, content, excerpt, image || null, categoryId, req.session.admin_id, status);
            msg = 'Artikel berhasil dibuat.';
        }
        msgType = 'success';
    }

    if (msgType === 'error') {
        const categories = dbAll("SELECT * FROM categories ORDER BY name");
        const article = { id, title, content, excerpt, image: '', category_id: categoryId, status };
        return res.render('admin/article-form', { article, categories, action: id ? 'edit' : 'create', username: req.session.admin_username, msg, msgType });
    }

    res.redirect('/admin/articles');
});

// ADMIN CATEGORIES
app.get('/admin/categories', requireAdmin, (req, res) => {
    if (req.query.delete) {
        dbRun("DELETE FROM categories WHERE id = ?", req.query.delete);
        return res.redirect('/admin/categories');
    }

    const categories = dbAll("SELECT c.*, (SELECT COUNT(*) FROM articles WHERE category_id = c.id) as article_count FROM categories c ORDER BY c.name");
    res.render('admin/categories', { categories, username: req.session.admin_username, msg: '', msgType: '' });
});

app.post('/admin/categories', requireAdmin, (req, res) => {
    const name = (req.body.name || '').trim();
    let msg = '', msgType = '';
    if (name) {
        const slug = slugify(name);
        try {
            dbRun("INSERT INTO categories (name, slug) VALUES (?, ?)", name, slug);
            msg = 'Kategori berhasil ditambahkan.';
            msgType = 'success';
        } catch {
            msg = 'Kategori sudah ada.';
            msgType = 'error';
        }
    }

    const categories = dbAll("SELECT c.*, (SELECT COUNT(*) FROM articles WHERE category_id = c.id) as article_count FROM categories c ORDER BY c.name");
    res.render('admin/categories', { categories, username: req.session.admin_username, msg, msgType });
});

// ADMIN LOGOUT
app.get('/admin/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// ── 404 ──
app.use((req, res) => {
    if (req.path.startsWith('/admin')) return res.redirect('/admin');
    res.redirect('/');
});

// ── Start ──
app.listen(PORT, () => {
    console.log(`🌀 ALFI PORTAL running at http://localhost:${PORT}`);
    console.log(`🔑 Admin login: http://localhost:${PORT}/login`);
    console.log(`   Username: admin`);
    console.log(`   Password: admin123`);
});
