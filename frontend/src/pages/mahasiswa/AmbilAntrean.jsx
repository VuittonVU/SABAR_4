import BatalkanAntrean from '../../components/BatalkanAntrean.jsx';
import { useEffectEvent } from 'react';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  X,
  RefreshCw,
  Users,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  Lock,
  Check,
  Loader2,
  ArrowLeft,
  CalendarDays,
  Info,
} from 'lucide-react';
import { STATUS_BADGE_STYLES } from '../../constants/index.js';

export function AmbilAntrean({ onNavigate }) {
  const [jadwalList, setJadwalList] = useState([]);
  const [antreanAktif, setAntreanAktif] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [penolakan, setPenolakan] = useState(null);
  const [sukses, setSukses] = useState(null);

  const token = localStorage.getItem('token');

  async function muatData() {
    setLoading(true);
    setPenolakan(null);
    try {
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      // Status antrean aktif mahasiswa saat ini
      const resAktif = await fetch('/api/antrean/aktif', { headers });
      const dataAktif = await resAktif.json();
      if (resAktif.ok && dataAktif.success && dataAktif.data) {
        setAntreanAktif(dataAktif.data);
      } else {
        setAntreanAktif(null);
      }

      // Daftar jadwal aktif beserta kalkulasi kuota
      let resJadwal = await fetch('/api/jadwal/aktif', { headers });
      if (!resJadwal.ok) {
        resJadwal = await fetch('/api/antrean/jadwal-tersedia', { headers });
      }
      const dataJadwal = await resJadwal.json();
      if (resJadwal.ok && dataJadwal.success) {
        setJadwalList(dataJadwal.data || []);
      }
    } catch (err) {
      setPenolakan({
        judul: 'Gagal Memuat Data',
        pesan: err.message || 'Tidak dapat terhubung ke server SABAR.',
      });
    } finally {
      setLoading(false);
    }
  }

  const onLoad = useEffectEvent(() => {
    muatData();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  async function handleAmbilAntrean(idJadwal) {
    setSubmittingId(idJadwal);
    setPenolakan(null);
    setSukses(null);

    try {
      const res = await fetch('/api/antrean/ambil', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id_jadwal: idJadwal }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        setPenolakan({
          judul: 'Pengambilan Antrean Ditolak',
          pesan: json.message || 'Kuota jadwal penuh atau Anda sudah terdaftar dalam antrean aktif.',
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setSukses({
        judul: 'Nomor Antrean Berhasil Didapatkan!',
        pesan: `Anda terdaftar pada urutan #${json.data.nomor_antrian} dengan dosen ${json.data.jadwal.nama_dosen}.`,
      });
      setAntreanAktif(json.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setPenolakan({
        judul: 'Terjadi Kesalahan Koneksi',
        pesan: err.message || 'Gagal mengirim permintaan pengambilan antrean.',
      });
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* Header Halaman */}
      <header className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
              Ambil Nomor Antrean
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Pilih sesi jadwal bimbingan yang dibuka oleh dosen pembimbing Anda dan ambil tiket antrean secara mandiri.
            </p>
          </div>
          <button
            type="button"
            onClick={muatData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#153b36] transition-colors cursor-pointer w-fit shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan Jadwal</span>
          </button>
        </div>
      </header>

      {/* Alert Penolakan */}
      {penolakan && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-sm block">{penolakan.judul}</span>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">{penolakan.pesan}</p>
              <span className="text-[11px] text-amber-700/80 block mt-1">
                Sistem mencegah nomor ganda dan kuota terlampaui saat akses bersamaan.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPenolakan(null)}
            className="text-amber-500 hover:text-amber-700 p-1 cursor-pointer"
            title="Tutup pesan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Alert Sukses */}
      {sukses && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-sm block">{sukses.judul}</span>
              <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">{sukses.pesan}</p>
              <span className="text-[11px] text-emerald-700/80 block mt-1">
                Transaksi atomik berhasil dicatat pada basis data antrean.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSukses(null)}
            className="text-emerald-500 hover:text-emerald-700 p-1 cursor-pointer"
            title="Tutup pesan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Kartu Antrean Aktif (Jika Sudah Memiliki Tiket) */}
      {antreanAktif && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-[#153b36]">
              Tiket Antrean Aktif Anda
            </h2>
            <span className="text-xs text-slate-500 font-medium">
              Satu mahasiswa hanya dapat memiliki 1 tiket aktif.
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-gradient-to-r from-emerald-50/40 via-white to-transparent">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Nomor Antrean Anda
                </span>
                <span className="text-4xl font-black text-[#153b36] tracking-tight">
                  #{antreanAktif.nomor_antrian}
                </span>
              </div>

              <div className="flex flex-col sm:items-end gap-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border w-fit ${
                    STATUS_BADGE_STYLES[antreanAktif.status_antrian] ||
                    'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  {antreanAktif.status_antrian}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  Waktu Daftar: {antreanAktif.waktu_daftar}
                </span>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white text-xs">
              <div>
                <span className="text-slate-400 font-semibold block">Dosen Pembimbing</span>
                <span className="text-slate-800 font-bold text-sm block mt-0.5">
                  {antreanAktif.jadwal?.nama_dosen}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Tanggal</span>
                <span className="text-slate-800 font-bold text-sm block mt-0.5">
                  {antreanAktif.jadwal?.tanggal}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Jam Sesi</span>
                <span className="text-slate-800 font-bold text-sm block mt-0.5">
                  {antreanAktif.jadwal?.jam_mulai?.slice(0, 5)} - {antreanAktif.jadwal?.jam_selesai?.slice(0, 5)} WIB
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Ruang</span>
                <span className="text-slate-800 font-bold text-sm block mt-0.5">
                  {antreanAktif.jadwal?.ruang || 'Online'}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 flex items-center justify-end gap-3 border-t border-slate-100">
              <BatalkanAntrean antrean={antreanAktif} onSuccess={async () => {
                setAntreanAktif(null);
                await muatData();
                setSukses({ judul: 'Antrean berhasil dibatalkan', pesan: 'Kuota tersedia kembali. Pembatalan juga tercatat di Pusat Notifikasi.' });
              }} />
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/dashboard-mahasiswa')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section Daftar Jadwal Bimbingan Tersedia */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#153b36]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#153b36]">
              Jadwal Bimbingan yang Tersedia
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-semibold">
            Total: <strong className="text-slate-800">{jadwalList.length}</strong> sesi aktif
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
            <p className="text-sm font-semibold text-slate-600">
              Memuat jadwal bimbingan aktif...
            </p>
          </div>
        ) : jadwalList.length === 0 ? (
          <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800 mb-1">
              Belum Ada Jadwal Aktif
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Saat ini belum ada sesi bimbingan yang dibuka oleh dosen. Silakan periksa kembali secara berkala.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {jadwalList.map((j) => {
              const isSubmitting = submittingId === j.id_jadwal;
              const isSudah = antreanAktif && String(antreanAktif.id_jadwal) === String(j.id_jadwal);
              const isPenuh = j.is_penuh;

              return (
                <div
                  key={j.id_jadwal}
                  className={`bg-white rounded-2xl border transition-all flex flex-col justify-between overflow-hidden ${
                    isSudah
                      ? 'border-emerald-300 ring-2 ring-emerald-500/20 shadow-xs'
                      : isPenuh
                        ? 'border-slate-200 opacity-75'
                        : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="p-5">
                    {/* Header Kartu Jadwal */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                          Dosen Pembimbing
                        </span>
                        <h3 className="text-base font-bold text-slate-800 mt-0.5 leading-snug">
                          {j.nama_dosen}
                        </h3>
                      </div>

                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border flex-shrink-0 ${
                          isPenuh
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {isPenuh ? 'Penuh' : `Sisa ${j.sisa_kuota}/${j.kuota_mhs}`}
                      </span>
                    </div>

                    {/* Detail Sesi */}
                    <div className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-3.5">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span className="font-semibold text-slate-700">{j.tanggal}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Clock className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span>
                          {j.jam_mulai?.slice(0, 5)} - {j.jam_selesai?.slice(0, 5)} WIB
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{j.ruang || 'Online / Belum ditentukan'}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span>± {j.durasi_menit || 15} menit / mahasiswa</span>
                      </div>
                    </div>
                  </div>

                  {/* Tombol Aksi di Bawah Kartu */}
                  <div className="p-4 bg-slate-50/60 border-t border-slate-100">
                    {isSudah ? (
                      <div className="w-full py-2.5 px-3 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        <span>Terdaftar pada Sesi Ini</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isPenuh || isSubmitting || Boolean(antreanAktif)}
                        onClick={() => handleAmbilAntrean(j.id_jadwal)}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs ${
                          isPenuh
                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            : antreanAktif
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              : 'bg-[#153b36] hover:bg-[#1f524b] text-white'
                        }`}
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Memproses Tiket...</span>
                          </>
                        ) : isPenuh ? (
                          <>
                            <Lock className="w-4 h-4" />
                            <span>Kuota Penuh</span>
                          </>
                        ) : antreanAktif ? (
                          <>
                            <Info className="w-4 h-4" />
                            <span>Ada Antrean Aktif</span>
                          </>
                        ) : (
                          <>
                            <Ticket className="w-4 h-4 text-[#c4f036]" />
                            <span>Ambil Nomor Antrean</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default AmbilAntrean;
