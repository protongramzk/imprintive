Rangkuman Fitur Baru Imprintive
 * 1. Project Home Dashboard (Multi-Project Management)
   * Halaman utama (Home) yang menampilkan seluruh koleksi proyek dalam bentuk grid card preview mini.
   * Memudahkan kamu untuk membuat, membuka, mengedit, atau menghapus proyek desain yang pernah dibuat.
 * 2. Multi-Page Canvas Support (Tab/Page Manager)
   * Fitur multi-page dalam satu proyek tunggal.
   * Memungkinkan pembuatan beberapa slide atau halaman desain sekaligus (cocok untuk presentasi, modul, atau carousel media sosial).
 * 3. Bulk & Multi-Format Export Engine
   * Sistem ekspor massal seluruh halaman (pages) dalam proyek secara sekaligus.
   * Mendukung format presentasi PPTX, dokumen PDF (multipage), serta bundel gambar Bulk PNG (zip/pack).
 * 4. External CSS & Framework Integration (Bootstrap Support)
   * Dukungan penuh untuk load stylesheet eksternal via CDN, termasuk framework populer seperti Bootstrap, Tailwind, atau custom CSS library.
   * Elemen UI dapat langsung memanfaatkan utility class dan komponen pra-desain tanpa perlu nulis CSS dari nol.

1. Project Storage Engine (IndexedDB)
 * Penyimpanan Lokal: Menggunakan IndexedDB untuk menyimpan seluruh data proyek secara permanen di browser tanpa batas memori yang sempit.
 * Struktur Metadata: Setiap proyek menyimpan id, nama_proyek, timestamp (tanggal buat/ubah), selected_size, dan data AIO langsung dalam bentuk string mentah (tidak perlu di-parse ke JSON internal agar ringan dan cepat).
2. Canvas Resizer System (Change Size Modal)
 * Modal Interaktif: Pop-up kontrol untuk merubah dimensi canvas/capture target.
 * Preset Rasio Cepat:
   * 1:1 (Square - Instagram Post)
   * 1:2 (Tall Banner)
   * 4:5 (Portrait Feed)
   * 16:9 (Widescreen - PPTX Slide / Header)
   * 9:16 (Story / Reels / Mobile UI)
 * Custom Size Input: Form input angka (width \times height dalam unit piksel) untuk ukuran bebas.
 * Target Penerapan:
   * Tombol Apply to Current Page (Hanya mengubah halaman yang aktif saat ini).
   * Tombol Apply to All Pages (Mengubah seluruh halaman dalam proyek secara serentak).
3. Bottom Navigation Bar Layout
Sistem navigasi bawah yang responsif dan ramah sentuhan (touch-friendly), terbagi menjadi dua area utama:
 * Atas Navbar (Tab Page Bar): Tempat bertukarnya halaman/slide dalam proyek yang sedang dibuka (contoh: [HOME] [MENU] [SETTINGS PAGE]).
 * Bawah Navbar (Action Control Bar):
   * [MENU] — Membuka navigasi utama / Project Home Dashboard.
   * [CHANGE SIZE] — Membuka modal pengatur ukuran canvas.
   * [EXPORT] — Membuka menu ekspor (PNG, SVG, PDF, PPTX) dan Scaling untuk PNG (1X,2X,4X)
