import { showMessage, askConfirmation } from '../../utils/dialogs.jsx';
import { useEffectEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { PhoneCall, CheckCircle2, PauseCircle, CalendarClock, FileText, Download, AlertTriangle, ArrowLeft, Loader2, File, Check, Paperclip, X, Trash2 } from 'lucide-react';
import {
  formatTanggalIndo,
  formatUkuranBerkas,
  STATUS_BADGE_STYLES,
  BERKAS_CONFIG,
} from '../../constants/index.js';

export const KelolaAntrean = () => {
  const [daftarAntrean, setDaftarAntrean] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pesanError, setPesanError] = useState('');

  // Tampilan: 'list' | 'reschedule' | 'reschedule-success' | 'note-success'
  const [tampilan, setTampilan] = useState('list');
  const [antreanTerpilih, setAntreanTerpilih] = useState(null);
  const [dataSukses, setDataSukses] = useState(null);

  // Form catatan bimbingan
  const [catatanEdit, setCatatanEdit] = useState('');
  const [idCatatanAktif, setIdCatatanAktif] = useState(null);
  const [berkasLampiranCatatan, setBerkasLampiranCatatan] = useState(null);
  const inputLampiranRef = useRef(null);

  // Berkas revisi yang diunggah oleh mahasiswa untuk antrean terpilih
  const [berkasList, setBerkasList] = useState([]);
  const [loadingBerkas, setLoadingBerkas] = useState(false);

  // Daftar jadwal aktif dosen untuk reschedule
  const [jadwalTersedia, setJadwalTersedia] = useState([]);
  const [idJadwalBaru, setIdJadwalBaru] = useState('');

  const token = localStorage.getItem('token');

  const normalisasiItem = (item) => ({
    id: item.id_antrian,
    id_antrian: item.id_antrian,
    id_jadwal: item.id_jadwal,
    nomor: `#${item.nomor_antrian}`,
    nomor_antrian: item.nomor_antrian,
    nama: item.nama_mahasiswa || 'Mahasiswa',
    email_npm: item.email_npm || '-',
    status: item.status_antrian,
    status_antrian: item.status_antrian,
    versi: item.versi || 1,
    tanggal: item.tanggal,
    jamMulai: (item.jam_mulai || '').slice(0, 5),
    jamSelesai: (item.jam_selesai || '').slice(0, 5),
    ruang: item.ruang || '',
    catatan: item.catatan || '',
    id_catatan: item.id_catatan || null,
    catatan_updated_at: item.catatan_updated_at || null,
  });

  const muatDataAntrean = async () => {
    setLoading(true);
    setPesanError('');
    try {
      const response = await fetch('/api/antrean', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (response.ok && result.success && Array.isArray(result.data)) {
        const dataList = result.data.map(normalisasiItem);
        setDaftarAntrean(dataList);
      } else {
        setDaftarAntrean([]);
      }
    } catch (err) {
      setPesanError(err.message || 'Gagal memuat data antrean mahasiswa.');
    } finally {
      setLoading(false);
    }
  };

  const muatJadwalDosen = async () => {
    try {
      const res = await fetch('/api/jadwal', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setJadwalTersedia(json.data.filter((j) => j.status_jadwal === 'Aktif'));
      }
    } catch {
      // Abaikan jika gagal
    }
  };

  const onLoad = useEffectEvent(() => {
    muatDataAntrean();
    muatJadwalDosen();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  // Saat antrean dipilih: muat catatan & berkas revisi mahasiswa
  const handlePilihAntrean = async (antrean) => {
    if (antreanTerpilih?.id === antrean.id) {
      setAntreanTerpilih(null);
      setCatatanEdit('');
      setIdCatatanAktif(null);
      setBerkasLampiranCatatan(null);
      setBerkasList([]);
      return;
    }

    setAntreanTerpilih(antrean);
    setCatatanEdit(antrean.catatan || '');
    setIdCatatanAktif(antrean.id_catatan || null);
    setBerkasLampiranCatatan(null);

    // 1. Muat Catatan Bimbingan Terbaru
    try {
      const res = await fetch(`/api/antrean/${antrean.id_antrian}/catatan`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data) && json.data.length > 0) {
        const catatanTerbaru = json.data[0];
        setCatatanEdit(catatanTerbaru.isi_catatan || '');
        setIdCatatanAktif(catatanTerbaru.id_catatan);
      }
    } catch {
      // Abaikan jika gagal
    }

    // 2. Muat Berkas Revisi yang Diunggah Mahasiswa
    setLoadingBerkas(true);
    try {
      const resBerkas = await fetch(`/api/berkas-revisi/antrean/${antrean.id_antrian}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const jsonBerkas = await resBerkas.json();
      if (resBerkas.ok && jsonBerkas.success && Array.isArray(jsonBerkas.data)) {
        setBerkasList(jsonBerkas.data);
      } else {
        setBerkasList([]);
      }
    } catch {
      setBerkasList([]);
    } finally {
      setLoadingBerkas(false);
    }
  };

  const handleUbahStatus = async (statusBaru, idJadwalBaruVal = null) => {
    if (!antreanTerpilih) return;

    setSubmitting(true);
    setPesanError('');

    try {
      const payload = {
        status_antrian: statusBaru,
        versi: antreanTerpilih.versi,
      };

      if (idJadwalBaruVal) {
        payload.id_jadwal_baru = String(idJadwalBaruVal);
      }

      const res = await fetch(`/api/antrean/${antreanTerpilih.id_antrian}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memperbarui status antrean.');
      }

      const versiBaru = json.data?.versi || antreanTerpilih.versi + 1;
      const dataTerupdate = {
        ...antreanTerpilih,
        status: statusBaru,
        status_antrian: statusBaru,
        versi: versiBaru,
        ...(json.data?.tanggal ? { tanggal: json.data.tanggal } : {}),
        ...(json.data?.jam_mulai ? { jamMulai: json.data.jam_mulai.slice(0, 5) } : {}),
        ...(json.data?.jam_selesai ? { jamSelesai: json.data.jam_selesai.slice(0, 5) } : {}),
      };

      setDaftarAntrean((prev) =>
        prev.map((a) => (a.id === antreanTerpilih.id ? dataTerupdate : a))
      );
      setAntreanTerpilih(dataTerupdate);

      if (statusBaru === 'Menunggu' && idJadwalBaruVal) {
        setDataSukses({
          jenis: 'jadwal',
          antrean: dataTerupdate,
        });
        setTampilan('reschedule-success');
      }
    } catch (err) {
      setPesanError(err.message || 'Terjadi kesalahan saat memperbarui status antrean.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePanggil = () => handleUbahStatus('Dipanggil');
  const handleSelesai = () => handleUbahStatus('Selesai');
  const handleTunda = () => handleUbahStatus('Ditunda');

  const handleSimpanCatatan = async () => {
    if (!antreanTerpilih) return;

    if (!catatanEdit.trim() && !berkasLampiranCatatan) {
      showMessage('Catatan bimbingan tidak boleh kosong.');
      return;
    }

    setSubmitting(true);
    setPesanError('');

    try {
      let idCatatanBaru = idCatatanAktif;

      if (catatanEdit.trim()) {
        const isEdit = Boolean(idCatatanAktif);
        const url = isEdit
          ? `/api/antrean/${antreanTerpilih.id_antrian}/catatan/${idCatatanAktif}`
          : `/api/antrean/${antreanTerpilih.id_antrian}/catatan`;
        const method = isEdit ? 'PATCH' : 'POST';

        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isi_catatan: catatanEdit.trim() }),
        });

        const json = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal menyimpan catatan bimbingan.');
        }

        const catatanTersimpan = json.data;
        idCatatanBaru = catatanTersimpan.id_catatan;
        setIdCatatanAktif(idCatatanBaru);
      }

      // Unggah lampiran berkas catatan pembimbing (jika ada)
      if (berkasLampiranCatatan) {
        const formData = new FormData();
        formData.append('id_antrian', antreanTerpilih.id_antrian);
        formData.append('berkas', berkasLampiranCatatan);
        formData.append('status_revisi', 'Lampiran Catatan Pembimbing');

        const resBerkas = await fetch('/api/berkas-revisi/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });

        const jsonBerkas = await resBerkas.json();
        if (!resBerkas.ok || !jsonBerkas.success) {
          throw new Error(jsonBerkas.message || 'Gagal mengunggah lampiran berkas.');
        }

        setBerkasLampiranCatatan(null);
        if (inputLampiranRef.current) {
          inputLampiranRef.current.value = '';
        }

        // Muat ulang berkas revisi mahasiswa dan lampiran
        try {
          const resB = await fetch(`/api/berkas-revisi/antrean/${antreanTerpilih.id_antrian}`, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });
          const jB = await resB.json();
          if (resB.ok && jB.success && Array.isArray(jB.data)) {
            setBerkasList(jB.data);
          }
        } catch { /* Storage or optional reload is unavailable. */ }
      }

      const antreanBaru = {
        ...antreanTerpilih,
        catatan: catatanEdit.trim(),
        id_catatan: idCatatanBaru,
      };

      setDaftarAntrean((prev) =>
        prev.map((a) => (a.id === antreanTerpilih.id ? antreanBaru : a))
      );
      setAntreanTerpilih(antreanBaru);

      setDataSukses({
        jenis: 'catatan',
        antrean: antreanBaru,
      });

      setTampilan('note-success');
    } catch (err) {
      showMessage(err.message || 'Terjadi kesalahan saat menyimpan catatan bimbingan.');
    } finally {
      setSubmitting(false);
    }
  };

  // Unduh / Baca Berkas Revisi Mahasiswa
  const handleUnduhBerkas = async (idBerkas, namaFile) => {
    try {
      const res = await fetch(`/api/berkas-revisi/${idBerkas}/unduh`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.message || 'Gagal mengunduh berkas revisi mahasiswa.');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = namaFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showMessage(err.message || 'Gagal mengunduh berkas.');
    }
  };

  const handleHapusBerkasDosen = async (idBerkas, namaFile) => {
    if (!await askConfirmation(`Hapus berkas lampiran catatan "${namaFile}"? Berkas fisik akan dihapus secara permanen.`)) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/berkas-revisi/${idBerkas}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menghapus berkas lampiran.');
      }

      // Muat ulang berkas
      try {
        const resB = await fetch(`/api/berkas-revisi/antrean/${antreanTerpilih.id_antrian}`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const jB = await resB.json();
        if (resB.ok && jB.success && Array.isArray(jB.data)) {
          setBerkasList(jB.data);
        }
      } catch { /* Storage or optional reload is unavailable. */ }
    } catch (err) {
      showMessage(err.message || 'Gagal menghapus berkas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBukaJadwalUlang = () => {
    if (!antreanTerpilih) return;
    setIdJadwalBaru('');
    setTampilan('reschedule');
  };

  const handleSimpanJadwalUlang = async (e) => {
    e.preventDefault();

    if (!idJadwalBaru) {
      showMessage('Silakan pilih jadwal baru untuk menjadwalkan ulang antrean ini.');
      return;
    }

    if (String(idJadwalBaru) === String(antreanTerpilih.id_jadwal)) {
      showMessage('Jadwal baru harus berbeda dari jadwal sebelumnya.');
      return;
    }

    await handleUbahStatus('Menunggu', idJadwalBaru);
  };

  const handleKembaliAntrean = () => {
    setTampilan('list');
    setAntreanTerpilih(null);
    setDataSukses(null);
    setCatatanEdit('');
    setIdCatatanAktif(null);
    setBerkasList([]);
  };

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* TAMPILAN 1: DAFTAR ANTREAN */}
      {tampilan === 'list' && (
        <>
          <header className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
              Kelola Antrean &amp; Arahan Revisi
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Pantau antrean aktif, panggil mahasiswa giliran bimbingan, baca berkas revisi yang diunggah, dan simpan catatan evaluasi.
            </p>
          </header>

          {/* Ringkasan Alur Status */}
          <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200/90 text-xs text-slate-600 flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#153b36]">Alur Status Sesi:</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              Menunggu
            </span>
            <span className="text-slate-400">→</span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              Dipanggil
            </span>
            <span className="text-slate-400">→</span>
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
              Selesai
            </span>
            <span className="text-slate-400 ml-auto hidden sm:inline">
              * Antrean Ditunda dapat dijadwalkan ulang ke sesi lain.
            </span>
          </div>

          {pesanError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
              <span>{pesanError}</span>
            </div>
          )}

          {/* Tabel / List Antrean */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden mb-8">
            <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-600">
              <span>Nomor &amp; Mahasiswa</span>
              <span className="hidden sm:inline">Waktu &amp; Sesi</span>
              <span>Status</span>
            </div>

            {loading ? (
              <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#153b36]" />
                <span>Memuat daftar antrean mahasiswa...</span>
              </div>
            ) : daftarAntrean.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">
                Belum ada antrean mahasiswa terdaftar pada jadwal Anda.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {daftarAntrean.map((antrean) => {
                  const isSelected = antreanTerpilih?.id === antrean.id;
                  const badgeClass =
                    STATUS_BADGE_STYLES[antrean.status] ||
                    (antrean.status === 'Ditunda'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700');

                  return (
                    <div
                      key={antrean.id}
                      onClick={() => handlePilihAntrean(antrean)}
                      className={`p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/40 ring-1 ring-emerald-400/40'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-base font-black text-[#153b36] w-12 flex-shrink-0">
                          {antrean.nomor}
                        </span>
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-slate-800 block truncate">
                            {antrean.nama}
                          </span>
                          <span className="text-xs text-slate-500 font-mono block">
                            {antrean.email_npm}
                          </span>
                        </div>
                      </div>

                      <div className="hidden sm:flex flex-col text-right text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{antrean.tanggal || '-'}</span>
                        <span>{antrean.jamMulai} - {antrean.jamSelesai} WIB</span>
                      </div>

                      <div className="flex-shrink-0">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${badgeClass}`}>
                          ● {antrean.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel Detail Mahasiswa, Baca Berkas Revisi, & Input Catatan */}
          {antreanTerpilih && (
            <section className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                    Antrean Terpilih
                  </span>
                  <h2 className="text-xl font-bold text-[#153b36] mt-0.5">
                    {antreanTerpilih.nomor} • {antreanTerpilih.nama}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatTanggalIndo(antreanTerpilih.tanggal)} • {antreanTerpilih.jamMulai}–{antreanTerpilih.jamSelesai} WIB
                    {antreanTerpilih.ruang ? ` • Ruangan: ${antreanTerpilih.ruang}` : ''}
                  </p>
                </div>

                {/* Tombol Tindakan Alur Status */}
                <div className="flex flex-wrap items-center gap-2">
                  {['Menunggu','Dijadwalkan Ulang'].includes(antreanTerpilih.status) && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handlePanggil}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                      >
                        <PhoneCall className="w-3.5 h-3.5 text-[#c4f036]" />
                        <span>{submitting ? 'Memproses...' : 'Panggil Mahasiswa'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleTunda}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Tunda Antrean</span>
                      </button>
                    </>
                  )}

                  {antreanTerpilih.status === 'Dipanggil' && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSelesai}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{submitting ? 'Memproses...' : 'Selesaikan Sesi'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleTunda}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Tunda Antrean</span>
                      </button>
                    </>
                  )}

                  {antreanTerpilih.status === 'Ditunda' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleBukaJadwalUlang}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                    >
                      <CalendarClock className="w-3.5 h-3.5 text-[#c4f036]" />
                      <span>Jadwalkan Ulang</span>
                    </button>
                  )}

                  {antreanTerpilih.status === 'Selesai' && (
                    <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                      Sesi bimbingan telah selesai.
                    </span>
                  )}
                </div>
              </div>

              {/* PANEL BERKAS TERPISAH: REVISI MAHASISWA VS LAMPIRAN DOSEN */}
              {(() => {
                const berkasMahasiswa = berkasList.filter(
                  (b) =>
                    b.peran_pengunggah === 'Mahasiswa' ||
                    (!b.peran_pengunggah &&
                      !b.status_revisi?.toLowerCase().includes('pembimbing') &&
                      !b.status_revisi?.toLowerCase().includes('dosen'))
                );

                const berkasDosen = berkasList.filter(
                  (b) =>
                    b.peran_pengunggah === 'Dosen' ||
                    b.status_revisi?.toLowerCase().includes('pembimbing') ||
                    b.status_revisi?.toLowerCase().includes('dosen') ||
                    b.status_revisi?.toLowerCase().includes('lampiran')
                );

                return (
                  <div className="space-y-4">
                    {/* 1. Berkas Mahasiswa */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#153b36]" />
                          <h3 className="text-sm font-bold text-[#153b36]">
                            Berkas Revisi Mahasiswa ({antreanTerpilih.nama})
                          </h3>
                        </div>
                        <span className="text-xs text-slate-500 font-semibold">
                          {berkasMahasiswa.length} draf revisi
                        </span>
                      </div>

                      {loadingBerkas ? (
                        <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-[#153b36]" />
                          <span>Memeriksa berkas yang diunggah mahasiswa...</span>
                        </div>
                      ) : berkasMahasiswa.length === 0 ? (
                        <div className="p-4 text-center bg-white rounded-xl border border-slate-200/80 text-xs text-slate-500">
                          Mahasiswa bersangkutan belum mengunggah berkas revisi untuk antrean ini.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {berkasMahasiswa.map((b, idx) => (
                            <div
                              key={b.id_berkas}
                              className="bg-white p-3.5 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs hover:border-slate-300 transition-colors"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#153b36] flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <File className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-xs text-[#153b36]">
                                      {b.versi || `v${idx + 1}`}
                                    </span>
                                    <span className="font-semibold text-xs text-slate-800 truncate max-w-xs sm:max-w-md">
                                      {b.nama_file}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                    <span>Ukuran: {formatUkuranBerkas(b.ukuran_file)}</span>
                                    <span>Waktu: {b.waktu_upload || '-'}</span>
                                    {b.status_revisi && (
                                      <span className="text-slate-700 italic">
                                        "{b.status_revisi}"
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleUnduhBerkas(b.id_berkas, b.nama_file)}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs self-end sm:self-center flex-shrink-0"
                                title="Buka dan unduh berkas revisi mahasiswa"
                              >
                                <Download className="w-3.5 h-3.5 text-[#c4f036]" />
                                <span>Baca Berkas Mahasiswa</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Berkas Lampiran Catatan Dosen */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-emerald-100">
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[#153b36]" />
                          <h3 className="text-sm font-bold text-[#153b36]">
                            Berkas Catatan &amp; Lampiran Pembimbing (Dosen)
                          </h3>
                        </div>
                        <span className="text-xs text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">
                          {berkasDosen.length} lampiran
                        </span>
                      </div>

                      {berkasDosen.length === 0 ? (
                        <div className="p-3.5 text-center bg-white rounded-xl border border-emerald-100 text-xs text-slate-500 italic">
                          Belum ada berkas coretan/catatan pembimbing yang Anda lampirkan untuk antrean ini.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {berkasDosen.map((b) => (
                            <div
                              key={b.id_berkas}
                              className="bg-white p-3.5 rounded-xl border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-[#153b36] flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-xs text-slate-800 truncate max-w-xs sm:max-w-md">
                                      {b.nama_file}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                    <span>Ukuran: {formatUkuranBerkas(b.ukuran_file)}</span>
                                    <span>Waktu: {b.waktu_upload || '-'}</span>
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                                      {b.status_revisi || 'Lampiran Catatan Pembimbing'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleUnduhBerkas(b.id_berkas, b.nama_file)}
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-[#153b36] text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                  title="Buka berkas lampiran catatan dosen"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Unduh</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleHapusBerkasDosen(b.id_berkas, b.nama_file)}
                                  disabled={submitting}
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                                  title="Hapus berkas lampiran ini"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Input Catatan Bimbingan Dosen */}
              <div className="space-y-2">
                <label
                  htmlFor="catatan-bimbingan"
                  className="block text-xs font-bold text-slate-700"
                >
                  Catatan Arahan &amp; Evaluasi Bimbingan Dosen
                </label>
                <textarea
                  id="catatan-bimbingan"
                  value={catatanEdit}
                  onChange={(e) => setCatatanEdit(e.target.value)}
                  placeholder="Tuliskan catatan arahan bimbingan, poin revisi skripsi, atau feedback untuk mahasiswa ini..."
                  rows={4}
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                />
                <span className="text-[11px] text-slate-400 block">
                  * Catatan ini tersimpan secara aman dan dapat dibaca langsung oleh mahasiswa bersangkutan pada halaman Berkas &amp; Catatan Revisi.
                </span>
              </div>

              {/* Akses Tambahan: Lampiran Berkas Catatan (Opsional) */}
              <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">
                      Lampiran Dokumen Catatan (Opsional)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Mahasiswa bertugas mengunggah revisi. Anda dapat melampirkan coretan atau berkas catatan jika diperlukan (.pdf, .doc, .docx maks 20 MB).
                    </span>
                  </div>

                  {!berkasLampiranCatatan && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => inputLampiranRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer w-fit shadow-2xs"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-[#153b36]" />
                      <span>Lampirkan Berkas</span>
                    </button>
                  )}
                </div>

                {berkasLampiranCatatan && (
                  <div className="flex items-center justify-between gap-3 p-2.5 bg-white rounded-lg border border-emerald-200 mt-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#153b36] flex-shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {berkasLampiranCatatan.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono flex-shrink-0">
                        ({formatUkuranBerkas(berkasLampiranCatatan.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBerkasLampiranCatatan(null);
                        if (inputLampiranRef.current) inputLampiranRef.current.value = '';
                      }}
                      disabled={submitting}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus lampiran"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <input
                  ref={inputLampiranRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const ext = file.name.split('.').pop().toLowerCase();
                    if (!BERKAS_CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
                      showMessage('Format berkas harus PDF, DOC, atau DOCX.');
                      e.target.value = '';
                      return;
                    }
                    if (file.size > BERKAS_CONFIG.MAX_SYSTEM_LIMIT_BYTES) {
                      showMessage(`Ukuran berkas (${formatUkuranBerkas(file.size)}) melebihi batas sistem 20 MB.`);
                      e.target.value = '';
                      return;
                    }
                    setBerkasLampiranCatatan(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSimpanCatatan}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan Catatan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 text-[#c4f036]" />
                      <span>{idCatatanAktif ? 'Perbarui Catatan' : 'Simpan Catatan'}</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          )}
        </>
      )}

      {/* TAMPILAN 2: JADWALKAN ULANG */}
      {tampilan === 'reschedule' && antreanTerpilih && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs max-w-xl mx-auto">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <button
              type="button"
              onClick={handleKembaliAntrean}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors mr-1 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-bold text-[#153b36]">
              Jadwalkan Ulang Antrean
            </h2>
          </div>

          <form onSubmit={handleSimpanJadwalUlang} className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
              <span className="font-bold text-sm text-[#153b36] block">
                {antreanTerpilih.nomor} • {antreanTerpilih.nama}
              </span>
              <div>Status saat ini: <strong className="text-amber-700">Ditunda</strong></div>
              <div>
                Jadwal sebelumnya: {formatTanggalIndo(antreanTerpilih.tanggal)} ({antreanTerpilih.jamMulai}–{antreanTerpilih.jamSelesai} WIB)
              </div>
            </div>

            <div>
              <label htmlFor="jadwal-tujuan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Pilih Jadwal Bimbingan Baru
              </label>
              <select
                id="jadwal-tujuan"
                value={idJadwalBaru}
                onChange={(e) => setIdJadwalBaru(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden bg-white"
              >
                <option value="">-- Pilih Jadwal Tersedia --</option>
                {jadwalTersedia
                  .filter((j) => String(j.id_jadwal) !== String(antreanTerpilih.id_jadwal))
                  .map((j) => (
                    <option key={j.id_jadwal} value={j.id_jadwal}>
                      {j.tanggal} ({j.jam_mulai?.slice(0, 5)} - {j.jam_selesai?.slice(0, 5)} WIB) • Kuota: {j.kuota_mhs} mhs
                    </option>
                  ))}
              </select>
            </div>

            <div className="pt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleKembaliAntrean}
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
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-[#c4f036]" />
                    <span>Konfirmasi Jadwal Ulang</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAMPILAN 3: JADWAL ULANG BERHASIL */}
      {tampilan === 'reschedule-success' && dataSukses && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 shadow-xs max-w-xl mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h2 className="text-xl font-bold text-[#153b36] mb-2">
            Antrean Berhasil Dijadwalkan Ulang!
          </h2>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 my-4 text-xs text-slate-700 text-left space-y-1">
            <span className="font-bold text-sm text-[#153b36] block">
              {dataSukses.antrean.nomor} • {dataSukses.antrean.nama}
            </span>
            <div>Jadwal Baru: <strong>{formatTanggalIndo(dataSukses.antrean.tanggal)}</strong></div>
            <div>Waktu: {dataSukses.antrean.jamMulai} - {dataSukses.antrean.jamSelesai} WIB</div>
            <div>Status: <span className="font-bold text-emerald-700">{dataSukses.antrean.status}</span></div>
          </div>

          <button
            type="button"
            onClick={handleKembaliAntrean}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Antrean</span>
          </button>
        </div>
      )}

      {/* TAMPILAN 4: CATATAN BERHASIL */}
      {tampilan === 'note-success' && dataSukses && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 shadow-xs max-w-xl mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h2 className="text-xl font-bold text-[#153b36] mb-2">
            Catatan Bimbingan Berhasil Disimpan!
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Catatan arahan evaluasi telah dicatat dan dapat dilihat oleh mahasiswa terkait.
          </p>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 my-4 text-xs text-slate-800 text-left italic">
            "{dataSukses.antrean.catatan}"
          </div>

          <button
            type="button"
            onClick={handleKembaliAntrean}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Antrean</span>
          </button>
        </div>
      )}
    </main>
  );
};

export default KelolaAntrean;
