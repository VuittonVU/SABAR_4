import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  Clock,
  AlertTriangle,
  BookOpen,
  Ticket,
  Bell,
  Mail,
  MailCheck,
  ArrowRight,
  User,
  Calendar,
  MapPin,
  CheckCircle2,
  FileCheck,
  Radio,
  Loader2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { STATUS_BADGE_STYLES } from '../../constants/index.js';

export function DashboardMahasiswa({ user, onNavigate }) {
  const [antreanAktif, setAntreanAktif] = useState(null);
  const [notifikasiTerbaru, setNotifikasiTerbaru] = useState([]);
  const [pembimbing, setPembimbing] = useState({ pembimbing_1: null, pembimbing_2: null, daftar: [] });
  const [pembimbingLoaded, setPembimbingLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [batalLoading, setBatalLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const token = localStorage.getItem('token');

  async function fetchPembimbing() {
    try {
      const res = await fetch('/api/antrean/pembimbing', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setPembimbing(json.data);
      }
    } catch {
      // Abaikan jika gagal
    } finally {
      setPembimbingLoaded(true);
    }
  }

  async function fetchNotifikasi() {
    try {
      const res = await fetch('/api/notifikasi?limit=5', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotifikasiTerbaru(json.data || []);
      }
    } catch {
      // Abaikan jika gagal
    }
  }

  async function fetchAntreanAktif() {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/antrean/aktif', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAntreanAktif(json.data);
      } else {
        setAntreanAktif(null);
      }
    } catch {
      setErrorMsg('Gagal memuat status antrean terbaru.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAntreanAktif();
    fetchNotifikasi();
    fetchPembimbing();
  }, []);

  async function handleTandaiDibaca(idNotifikasi) {
    try {
      const res = await fetch(`/api/notifikasi/${idNotifikasi}/dibaca`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        setNotifikasiTerbaru((prev) =>
          prev.map((n) => (n.id_notifikasi === idNotifikasi ? { ...n, status_dibaca: true } : n))
        );
      }
    } catch {
      // Abaikan jika error
    }
  }

  async function handleBatalAntrean(idAntrian) {
    if (!window.confirm('Apakah Anda yakin ingin membatalkan nomor antrean ini?')) {
      return;
    }

    setBatalLoading(true);
    try {
      const res = await fetch(`/api/antrean/${idAntrian}/batal`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || 'Gagal membatalkan nomor antrean.');
        return;
      }
      alert('Antrean bimbingan berhasil dibatalkan.');
      fetchAntreanAktif();
    } catch {
      alert('Terjadi kesalahan saat membatalkan antrean.');
    } finally {
      setBatalLoading(false);
    }
  }

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* Pesan Kesalahan */}
      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Section Kartu Antrean Aktif */}
      <section className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#153b36] tracking-tight">
            Status Antrean Anda
          </h2>
          {antreanAktif && (
            <button
              type="button"
              onClick={fetchAntreanAktif}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#153b36] transition-colors cursor-pointer w-fit"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Perbarui</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
            <p className="text-sm font-semibold text-slate-600">
              Memeriksa status antrean aktif...
            </p>
          </div>
        ) : antreanAktif ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {/* Bagian Atas Kartu: Nomor & Status */}
            <div className="p-6 sm:p-8 border-b border-slate-100 flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-gradient-to-r from-emerald-50/40 via-white to-transparent">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Nomor Antrean Anda
                </span>
                <span className="text-4xl sm:text-5xl font-black text-[#153b36] tracking-tight">
                  #{antreanAktif.nomor_antrian}
                </span>
              </div>

              <div className="flex flex-col sm:items-end gap-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold border w-fit ${
                    STATUS_BADGE_STYLES[antreanAktif.status_antrian] ||
                    'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  {antreanAktif.status_antrian}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  Waktu Ambil: {antreanAktif.waktu_daftar}
                </span>
              </div>
            </div>

            {/* Grid Informasi Sesi */}
            <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 bg-white">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-slate-100 text-[#153b36]">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">
                    Dosen Pembimbing
                  </span>
                  <span className="text-sm font-bold text-slate-800 block mt-0.5">
                    {antreanAktif.jadwal?.nama_dosen || '-'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-slate-100 text-[#153b36]">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">
                    Tanggal Bimbingan
                  </span>
                  <span className="text-sm font-bold text-slate-800 block mt-0.5">
                    {antreanAktif.jadwal?.tanggal || '-'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-slate-100 text-[#153b36]">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">
                    Jam Sesi
                  </span>
                  <span className="text-sm font-bold text-slate-800 block mt-0.5">
                    {antreanAktif.jadwal?.jam_mulai?.slice(0, 5)} - {antreanAktif.jadwal?.jam_selesai?.slice(0, 5)} WIB
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-slate-100 text-[#153b36]">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">
                    Ruang Sesi
                  </span>
                  <span className="text-sm font-bold text-slate-800 block mt-0.5">
                    {antreanAktif.jadwal?.ruang || 'Online / Belum ditentukan'}
                  </span>
                </div>
              </div>
            </div>

            {/* Banner Estimasi Waktu & Posisi Antrean */}
            {antreanAktif.estimasi && (
              <div className="p-6 bg-slate-50/80 border-t border-b border-slate-100">
                <div className="flex items-center gap-2 mb-4">
                  <Radio className="w-4 h-4 text-[#153b36] animate-pulse" />
                  <h3 className="text-sm font-bold text-[#153b36] uppercase tracking-wider">
                    Kalkulasi Posisi &amp; Estimasi Waktu Dilayani
                  </h3>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-white p-4 rounded-xl border border-emerald-200/60 shadow-2xs">
                    <span className="text-2xl sm:text-3xl font-black text-[#153b36] block">
                      #{antreanAktif.estimasi.posisi_antrean}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 mt-1 block">
                      Posisi Anda
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
                    <span className="text-2xl sm:text-3xl font-black text-slate-700 block">
                      {antreanAktif.estimasi.antrean_di_depan}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 mt-1 block">
                      Antrean di Depan
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
                    <span className="text-2xl sm:text-3xl font-black text-slate-700 block">
                      {antreanAktif.estimasi.estimasi_menit_tunggu} m
                    </span>
                    <span className="text-xs font-semibold text-slate-500 mt-1 block">
                      Estimasi Tunggu
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-emerald-200/60 shadow-2xs">
                    <span className="text-2xl sm:text-3xl font-black text-[#153b36] block">
                      {antreanAktif.estimasi.estimasi_waktu_dilayani || '-'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 mt-1 block">
                      Perkiraan Dilayani
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 mt-3 italic">
                  * Estimasi waktu dihitung otomatis berdasarkan durasi rata-rata ({antreanAktif.estimasi.durasi_per_sesi_menit || 15} menit) dan jumlah antrean di depan Anda.
                </p>
              </div>
            )}

            {/* Aksi Cepat Kartu Antrean */}
            <div className="p-6 bg-white flex flex-wrap items-center justify-end gap-3">
              {antreanAktif.status_antrian === 'Menunggu' && (
                <button
                  type="button"
                  disabled={batalLoading}
                  onClick={() => handleBatalAntrean(antreanAktif.id_antrian)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>{batalLoading ? 'Membatalkan...' : 'Batalkan Antrean'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/berkas-revisi')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#153b36]" />
                <span>Catatan &amp; Berkas Revisi</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate && onNavigate('/ambil-antrean')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
              >
                <span>Lihat Jadwal Lain</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#153b36] flex items-center justify-center mx-auto mb-4">
              <Ticket className="w-7 h-7 text-[#153b36]" />
            </div>
            <h3 className="text-lg font-bold text-[#153b36] mb-2">
              Belum Ada Antrean Aktif
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              Anda belum mengambil nomor antrean untuk bimbingan hari ini. Silakan periksa jadwal aktif dosen pembimbing dan ambil tiket antrean Anda.
            </p>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('/ambil-antrean')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white font-bold text-sm shadow-xs transition-all cursor-pointer w-full sm:w-auto"
            >
              <Ticket className="w-4 h-4 text-[#c4f036]" />
              <span>Ambil Nomor Antrean Sekarang</span>
            </button>
          </div>
        )}
      </section>

      {/* Section Dosen Pembimbing */}
      {pembimbingLoaded && (
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <UserCheck className="w-5 h-5 text-[#153b36]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#153b36]">
              Dosen Pembimbing Anda
            </h2>
          </div>

          {pembimbing.daftar.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-2xs">
              <UserX className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-sm font-bold block">Belum Ada Dosen Pembimbing</span>
                <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  Admin belum menetapkan 2 dosen pembimbing untuk akun Anda. Jadwal bimbingan akan muncul setelah penetapan selesai.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Dosen Pembimbing 1', data: pembimbing.pembimbing_1 },
                { label: 'Dosen Pembimbing 2', data: pembimbing.pembimbing_2 },
              ].map((slot) => (
                <div
                  key={slot.label}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs flex items-center gap-3.5"
                >
                  <div
                    className={`p-2.5 rounded-xl flex-shrink-0 ${
                      slot.data ? 'bg-emerald-50 text-[#153b36]' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                      {slot.label}
                    </span>
                    <span
                      className={`text-sm font-bold block truncate mt-0.5 ${
                        slot.data ? 'text-slate-800' : 'text-slate-400 italic font-medium'
                      }`}
                    >
                      {slot.data ? slot.data.nama : 'Belum ditetapkan oleh Admin'}
                    </span>
                    {slot.data?.email_npm && (
                      <span className="text-xs text-slate-500 block truncate">
                        {slot.data.email_npm}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section Widget Notifikasi Terbaru */}
      <section className="mb-8">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#153b36]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#153b36]">
              Notifikasi Terbaru
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/notifikasi')}
            className="text-xs font-bold text-[#153b36] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {notifikasiTerbaru.length === 0 ? (
          <div className="p-6 bg-white rounded-xl border border-slate-200 text-slate-500 text-sm text-center">
            Belum ada notifikasi baru untuk Anda.
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifikasiTerbaru.map((n) => (
              <div
                key={n.id_notifikasi}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition-all ${
                  n.status_dibaca
                    ? 'bg-white border-slate-200'
                    : 'bg-emerald-50/50 border-emerald-200 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div
                    className={`p-2 rounded-lg flex-shrink-0 ${
                      n.status_dibaca
                        ? 'bg-slate-100 text-slate-400'
                        : 'bg-emerald-100 text-[#153b36]'
                    }`}
                  >
                    {n.status_dibaca ? (
                      <MailCheck className="w-4 h-4" />
                    ) : (
                      <Mail className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-sm truncate sm:whitespace-normal ${
                        n.status_dibaca
                          ? 'text-slate-600 font-normal'
                          : 'text-slate-900 font-bold'
                      }`}
                    >
                      {n.pesan}
                    </p>
                    <span className="text-[11px] text-slate-400 font-mono block mt-0.5">
                      {new Date(n.waktu_dibuat).toLocaleString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                {!n.status_dibaca && (
                  <button
                    type="button"
                    onClick={() => handleTandaiDibaca(n.id_notifikasi)}
                    className="self-end sm:self-center px-3 py-1.5 rounded-lg border border-emerald-200 text-[#153b36] hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer w-fit"
                  >
                    Tandai Dibaca
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-2.5 mb-2">
            <FileCheck className="w-5 h-5 text-[#153b36]" />
            <h3 className="text-base font-bold text-[#153b36]">
              Kesiapan Berkas
            </h3>
          </div>
          <p className="text-sm text-slate-500 leading-relaxed">
            Pastikan draft skripsi atau lembar revisi sudah siap sebelum giliran Anda dipanggil oleh dosen pembimbing.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-2.5 mb-2">
            <CheckCircle2 className="w-5 h-5 text-[#153b36]" />
            <h3 className="text-base font-bold text-[#153b36]">
              Notifikasi Terintegrasi
            </h3>
          </div>
          <p className="text-sm text-slate-500 leading-relaxed">
            Setiap perubahan status tiket bimbingan akan dicatat secara persisten dan dapat dipantau langsung dari dashboard.
          </p>
        </div>
      </div>
    </main>
  );
}

export default DashboardMahasiswa;
