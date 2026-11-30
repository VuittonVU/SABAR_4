import { showMessage, askConfirmation } from '../../utils/dialogs.jsx';
import { useEffectEvent } from 'react';
import { useEffect, useState } from 'react';
import { Clock, Users, MapPin, Plus, Edit3, Trash2, CheckCircle2, AlertTriangle, ArrowLeft, Check, Loader2, CalendarDays, Timer } from 'lucide-react';
import {
  formatTanggalIndo,
  STATUS_JADWAL_BADGE,
  FORM_JADWAL_DEFAULT,
} from '../../constants/index.js';

export const KelolaJadwal = () => {
  const [daftarJadwal, setDaftarJadwal] = useState([]);
  const [tersembunyi, setTersembunyi] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem('sabar.hiddenSchedules') || '[]'); return Array.isArray(value) ? value.map(String) : []; } catch { return []; }
  });
  const [lihatTersembunyi, setLihatTersembunyi] = useState(false);
  const daftarTerlihat = daftarJadwal.filter(j => lihatTersembunyi || j.status !== 'Nonaktif' || !tersembunyi.includes(String(j.id)));
  function simpanTersembunyi(value) {
    try { localStorage.setItem('sabar.hiddenSchedules', JSON.stringify(value)); } catch { setPesanError('Preferensi tampilan tidak dapat disimpan di browser ini.'); return; }
    setTersembunyi(value);
    setJadwalTerpilih(null);
  }

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pesanError, setPesanError] = useState('');

  // tampilan: 'list' | 'edit' | 'success'
  const [tampilan, setTampilan] = useState('list');
  const [jadwalTerpilih, setJadwalTerpilih] = useState(null);
  const [jadwalTersimpan, setJadwalTersimpan] = useState(null);
  const [modeForm, setModeForm] = useState('create'); // 'create' | 'edit'

  const [formEdit, setFormEdit] = useState(FORM_JADWAL_DEFAULT);
  const token = localStorage.getItem('token');

  const normalisasiJadwal = (item) => ({
    id: item.id_jadwal,
    id_jadwal: item.id_jadwal,
    id_dosen: item.id_dosen,
    tanggal: item.tanggal,
    jamMulai: (item.jam_mulai || '').slice(0, 5),
    jamSelesai: (item.jam_selesai || '').slice(0, 5),
    ruang: item.ruang || '',
    kuota: item.kuota_mhs,
    durasiRataRata: item.durasi_menit,
    status: item.status_jadwal || 'Aktif',
    peserta: item.peserta !== undefined ? Number(item.peserta) : Number(item.total_terdaftar || 0),
    sisaKuota: item.sisa_kuota !== undefined ? Number(item.sisa_kuota) : Math.max(0, item.kuota_mhs - Number(item.peserta || 0)),
  });

  const muatDaftarJadwal = async () => {
    setLoading(true);
    setPesanError('');
    try {
      const response = await fetch('/api/jadwal', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Gagal memuat daftar jadwal bimbingan.');
      }

      const listNormal = (result.data || []).map(normalisasiJadwal);
      setDaftarJadwal(listNormal);
    } catch (err) {
      setPesanError(err.message || 'Terjadi kesalahan saat menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  const onLoad = useEffectEvent(() => {
    muatDaftarJadwal();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  const handlePilihJadwal = (jadwal) => {
    if (jadwalTerpilih?.id === jadwal.id) {
      setJadwalTerpilih(null);
    } else {
      setJadwalTerpilih(jadwal);
    }
  };

  const handleEdit = () => {
    if (!jadwalTerpilih) return;

    setModeForm('edit');
    setPesanError('');

    setFormEdit({
      tanggal: jadwalTerpilih.tanggal,
      jamMulai: jadwalTerpilih.jamMulai,
      jamSelesai: jadwalTerpilih.jamSelesai,
      ruang: jadwalTerpilih.ruang || '',
      kuota: String(jadwalTerpilih.kuota),
      durasiRataRata: String(jadwalTerpilih.durasiRataRata),
      status: jadwalTerpilih.status,
    });

    setTampilan('edit');
  };

  const handleBuatJadwal = () => {
    setJadwalTerpilih(null);
    setModeForm('create');
    setPesanError('');
    setFormEdit(FORM_JADWAL_DEFAULT);
    setTampilan('edit');
  };

  const handleChangeEdit = (e) => {
    const { name, value } = e.target;
    setFormEdit((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSimpanEdit = async (e) => {
    e.preventDefault();
    setPesanError('');

    const kuotaBaru = Number(formEdit.kuota);
    const durasiBaru = Number(formEdit.durasiRataRata);

    if (
      !formEdit.tanggal ||
      !formEdit.jamMulai ||
      !formEdit.jamSelesai ||
      !formEdit.kuota ||
      !formEdit.durasiRataRata ||
      !formEdit.status
    ) {
      setPesanError('Semua kolom wajib harus diisi.');
      return;
    }

    if (formEdit.jamMulai >= formEdit.jamSelesai) {
      setPesanError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    if (!Number.isInteger(kuotaBaru) || kuotaBaru <= 0) {
      setPesanError('Kuota peserta harus berupa bilangan bulat lebih dari 0.');
      return;
    }

    if (!Number.isInteger(durasiBaru) || durasiBaru <= 0) {
      setPesanError('Durasi rata-rata sesi harus berupa bilangan bulat lebih dari 0 menit.');
      return;
    }

    if (modeForm === 'edit' && kuotaBaru < (jadwalTerpilih?.peserta || 0)) {
      setPesanError(
        `Kuota tidak boleh lebih kecil dari jumlah peserta yang sudah terdaftar (${jadwalTerpilih.peserta}).`
      );
      return;
    }

    const payload = {
      tanggal: formEdit.tanggal,
      jam_mulai: formEdit.jamMulai,
      jam_selesai: formEdit.jamSelesai,
      ruang: formEdit.ruang.trim() || null,
      kuota_mhs: kuotaBaru,
      durasi_menit: durasiBaru,
      status_jadwal: formEdit.status,
    };

    setSubmitting(true);

    try {
      const endpoint = modeForm === 'create'
        ? '/api/jadwal'
        : `/api/jadwal/${jadwalTerpilih.id_jadwal}`;
      const method = modeForm === 'create' ? 'POST' : 'PATCH';

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Gagal menyimpan jadwal bimbingan.');
      }

      const tersimpanNormal = normalisasiJadwal(result.data);
      setJadwalTersimpan(tersimpanNormal);

      await muatDaftarJadwal();
      setTampilan('success');
    } catch (err) {
      setPesanError(err.message || 'Terjadi kesalahan saat menyimpan jadwal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBatal = () => {
    setTampilan('list');
    setJadwalTerpilih(null);
    setPesanError('');
  };

  const handleKembaliJadwal = () => {
    setTampilan('list');
    setJadwalTerpilih(null);
    setJadwalTersimpan(null);
    setPesanError('');
  };

  const handleSembunyikan = async (jadwal) => {
    if (jadwal.status !== 'Nonaktif') {
      await showMessage('Nonaktifkan jadwal terlebih dahulu sebelum memilih Delete. Klik Ubah Jadwal, pilih status Nonaktif, lalu simpan perubahan.');
      return;
    }
    if (tersembunyi.includes(String(jadwal.id))) {
      simpanTersembunyi(tersembunyi.filter(id => id !== String(jadwal.id)));
      return;
    }
    if (await askConfirmation('Sembunyikan jadwal Nonaktif ini dari daftar? Riwayat tetap tersimpan. Anda dapat menampilkannya kembali melalui Lihat jadwal tersembunyi. Preferensi ini hanya berlaku di browser ini.')) {
      simpanTersembunyi([...tersembunyi, String(jadwal.id)]);
    }
  };

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* Header Halaman */}
      {tampilan !== 'success' && (
        <header className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
                {tampilan === 'edit'
                  ? modeForm === 'create'
                    ? 'Buat Jadwal & Kuota Bimbingan'
                    : 'Ubah Jadwal & Kuota Bimbingan'
                  : 'Kelola Jadwal & Kuota'}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {tampilan === 'edit'
                  ? 'Atur tanggal, jam sesi, ruangan, kuota mahasiswa, dan durasi rata-rata.'
                  : 'Atur sesi bimbingan aktif, pantau kuota terisi, dan kelola ketersediaan waktu bimbingan Anda.'}
              </p>
            </div>

            {tampilan === 'list' && (
              <button
                type="button"
                onClick={handleBuatJadwal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer w-fit"
              >
                <Plus className="w-4 h-4 text-[#c4f036]" />
                <span>Buat Jadwal Baru</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Feedback Error */}
      {pesanError && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* TAMPILAN DAFTAR JADWAL */}
      {tampilan === 'list' && (
        <section>
          <label className="mb-4 flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={lihatTersembunyi} onChange={e => setLihatTersembunyi(e.target.checked)} />
            Lihat jadwal tersembunyi (browser ini)
          </label>
          {loading ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
              <p className="text-sm font-semibold text-slate-600">
                Memuat data jadwal bimbingan...
              </p>
            </div>
          ) : daftarTerlihat.length === 0 ? (
            <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#153b36] flex items-center justify-center mx-auto mb-4">
                <CalendarDays className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800 mb-1">
                Tidak Ada Jadwal untuk Ditampilkan
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed mb-6">
                Buat jadwal baru atau centang Lihat jadwal tersembunyi untuk menampilkan kembali jadwal yang disembunyikan.
              </p>
              <button
                type="button"
                onClick={handleBuatJadwal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4 text-[#c4f036]" />
                <span>Buat Jadwal Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {daftarTerlihat.map((jadwal) => {
                const isSelected = jadwalTerpilih?.id === jadwal.id;
                const badgeClass = STATUS_JADWAL_BADGE[jadwal.status] || 'bg-slate-100 text-slate-700';

                return (
                  <div
                    key={jadwal.id}
                    onClick={() => handlePilihJadwal(jadwal)}
                    className={`bg-white rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-400 ring-2 ring-emerald-500/20 shadow-md bg-emerald-50/20'
                        : 'border-slate-200/90 hover:border-slate-300 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                          <span className="text-base sm:text-lg font-extrabold text-[#153b36]">
                            {formatTanggalIndo(jadwal.tanggal)}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}`}>
                            ● {jadwal.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 mt-2">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{jadwal.jamMulai} - {jadwal.jamSelesai} WIB</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              Peserta (selain dibatalkan): <strong className="text-slate-800">{jadwal.peserta}</strong> / {jadwal.kuota} mahasiswa
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Timer className="w-3.5 h-3.5 text-slate-400" />
                            <span>± {jadwal.durasiRataRata} m / sesi</span>
                          </div>

                          {jadwal.ruang && (
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              <span className="font-medium text-slate-700">{jadwal.ruang}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-semibold text-slate-400 block">
                          Sisa Kuota
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-slate-800">
                          {jadwal.sisaKuota}
                        </span>
                      </div>
                    </div>

                    {/* Tombol Aksi saat Kartu Dipilih */}
                    {isSelected && (
                      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          disabled={submitting}
                          title={jadwal.status !== 'Nonaktif' ? 'Ubah status menjadi Nonaktif sebelum menyembunyikan jadwal' : 'Hanya menyembunyikan di browser ini'}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEdit();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#153b36]" />
                          <span>Ubah Jadwal</span>
                        </button>

                        <button
                          type="button"
                          disabled={submitting}
                          title={jadwal.status !== 'Nonaktif' ? 'Ubah status menjadi Nonaktif sebelum menyembunyikan jadwal' : 'Hanya menyembunyikan di browser ini'}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSembunyikan(jadwal);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span>{tersembunyi.includes(String(jadwal.id)) ? 'Tampilkan Kembali' : 'Delete'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* FORM BUAT / EDIT JADWAL */}
      {tampilan === 'edit' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-2xl mx-auto">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <button
              type="button"
              onClick={handleBatal}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors mr-1 cursor-pointer"
              title="Kembali"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-bold text-[#153b36]">
              {modeForm === 'create' ? 'Buat Jadwal Baru' : 'Perbarui Data Jadwal'}
            </h2>
          </div>

          <form onSubmit={handleSimpanEdit} className="space-y-4">
            {/* Tanggal */}
            <div>
              <label htmlFor="tanggal-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tanggal Sesi Bimbingan
              </label>
              <input
                id="tanggal-jadwal"
                type="date"
                name="tanggal"
                required
                disabled={submitting}
                value={formEdit.tanggal}
                onChange={handleChangeEdit}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
              />
            </div>

            {/* Jam Mulai & Jam Selesai */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="jam-mulai-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jam Mulai
                </label>
                <input
                  id="jam-mulai-jadwal"
                  type="time"
                  name="jamMulai"
                  required
                  disabled={submitting}
                  value={formEdit.jamMulai}
                  onChange={handleChangeEdit}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                />
              </div>

              <div>
                <label htmlFor="jam-selesai-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jam Selesai
                </label>
                <input
                  id="jam-selesai-jadwal"
                  type="time"
                  name="jamSelesai"
                  required
                  disabled={submitting}
                  value={formEdit.jamSelesai}
                  onChange={handleChangeEdit}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                />
              </div>
            </div>

            {/* Ruangan */}
            <div>
              <label htmlFor="ruang-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                Ruangan (Opsional)
              </label>
              <input
                id="ruang-jadwal"
                type="text"
                name="ruang"
                placeholder="Contoh: R. Dosen 204 atau Google Meet"
                maxLength={100}
                disabled={submitting}
                value={formEdit.ruang}
                onChange={handleChangeEdit}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
              />
            </div>

            {/* Kuota & Durasi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="kuota-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kuota Peserta (Mahasiswa)
                </label>
                <input
                  id="kuota-jadwal"
                  type="number"
                  name="kuota"
                  required
                  min={modeForm === 'edit' ? (jadwalTerpilih?.peserta || 1) : 1}
                  disabled={submitting}
                  value={formEdit.kuota}
                  onChange={handleChangeEdit}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                />
                {modeForm === 'edit' && (
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Peserta terdaftar saat ini: {jadwalTerpilih?.peserta || 0} orang
                  </span>
                )}
              </div>

              <div>
                <label htmlFor="durasi-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Durasi Rata-rata per Sesi (Menit)
                </label>
                <input
                  id="durasi-jadwal"
                  type="number"
                  name="durasiRataRata"
                  required
                  min="1"
                  disabled={submitting}
                  value={formEdit.durasiRataRata}
                  onChange={handleChangeEdit}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                />
              </div>
            </div>

            {/* Status Jadwal */}
            <div>
              <label htmlFor="status-jadwal" className="block text-xs font-bold text-slate-700 mb-1.5">
                Status Ketersediaan Jadwal
              </label>
              <select
                id="status-jadwal"
                name="status"
                disabled={submitting}
                value={formEdit.status}
                onChange={handleChangeEdit}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100 bg-white"
              >
                <option value="Aktif">Aktif (Mahasiswa dapat mendaftar)</option>
                <option value="Nonaktif">Nonaktif (Sesi ditutup sementara)</option>
              </select>
            </div>

            {/* Tombol Aksi Form */}
            <div className="pt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={handleBatal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-[#c4f036]" />
                    <span>{modeForm === 'create' ? 'Simpan Jadwal' : 'Simpan Perubahan'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* KONFIRMASI BERHASIL */}
      {tampilan === 'success' && jadwalTersimpan && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 shadow-xs max-w-xl mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h2 className="text-xl font-bold text-[#153b36] mb-2">
            {modeForm === 'create'
              ? 'Jadwal Bimbingan Berhasil Dibuat!'
              : 'Perubahan Jadwal Berhasil Disimpan!'}
          </h2>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 my-5 text-xs text-slate-600 text-left space-y-1.5">
            <div>
              Tanggal Sesi: <strong className="text-slate-800">{formatTanggalIndo(jadwalTersimpan.tanggal)}</strong>
            </div>
            <div>
              Waktu: <strong className="text-slate-800">{jadwalTersimpan.jamMulai} - {jadwalTersimpan.jamSelesai} WIB</strong>
            </div>
            <div>
              Kapasitas: <strong className="text-slate-800">{jadwalTersimpan.kuota} mahasiswa</strong> (± {jadwalTersimpan.durasiRataRata} m/sesi)
            </div>
            {jadwalTersimpan.ruang && (
              <div>
                Ruang: <strong className="text-slate-800">{jadwalTersimpan.ruang}</strong>
              </div>
            )}
            <div>
              Status: <span className="font-bold text-emerald-700">{jadwalTersimpan.status}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleKembaliJadwal}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Jadwal</span>
          </button>
        </div>
      )}
    </main>
  );
};

export default KelolaJadwal;
