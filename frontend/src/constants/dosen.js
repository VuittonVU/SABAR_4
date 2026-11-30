// Konstanta Modul Dosen SABAR

export const STATUS_JADWAL = {
  AKTIF: 'Aktif',
  NONAKTIF: 'Nonaktif',
};

export const STATUS_JADWAL_BADGE = {
  Aktif: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Nonaktif: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const FORM_JADWAL_DEFAULT = {
  tanggal: '',
  jamMulai: '',
  jamSelesai: '',
  ruang: '',
  kuota: '',
  durasiRataRata: '15',
  status: 'Aktif',
};

export const PILIHAN_DURASI_SESI = [10, 15, 20, 25, 30, 45, 60];

// Format Tanggal Bahasa Indonesia
export const formatTanggalIndo = (tanggal) => {
  if (!tanggal) return '-';
  const cleanDate = tanggal.slice(0, 10);
  const [tahun, bulan, hari] = cleanDate.split('-');
  const tanggalObj = new Date(Number(tahun), Number(bulan) - 1, Number(hari));
  return tanggalObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export const formatTanggalSingkatIndo = (tanggal) => {
  if (!tanggal) return '-';
  const cleanDate = tanggal.slice(0, 10);
  const [tahun, bulan, hari] = cleanDate.split('-');
  const tanggalObj = new Date(Number(tahun), Number(bulan) - 1, Number(hari));
  return tanggalObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};
