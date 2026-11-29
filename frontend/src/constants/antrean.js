// Status Antrean SABAR
export const STATUS_ANTREAN = {
  MENUNGGU: 'Menunggu',
  DIPANGGIL: 'Dipanggil',
  SEDANG_BIMBINGAN: 'Sedang Bimbingan',
  SELESAI: 'Selesai',
  BATAL: 'Dibatalkan',
  DITOLAK: 'Ditolak',
};

// Styling badge Tailwind untuk status antrean
export const STATUS_BADGE_STYLES = {
  Menunggu: 'bg-amber-50 text-amber-700 border-amber-200 ring-1 ring-amber-400/20',
  Dipanggil: 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-1 ring-emerald-500/30 font-semibold animate-pulse',
  'Sedang Bimbingan': 'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-400/20',
  Selesai: 'bg-slate-50 text-slate-600 border-slate-200',
  Dibatalkan: 'bg-rose-50 text-rose-700 border-rose-200',
  Ditolak: 'bg-rose-50 text-rose-700 border-rose-200',
};

// Rata-rata durasi per sesi dalam menit untuk kalkulasi estimasi
export const ESTIMASI_DURASI_SESI_MENIT = 15;
