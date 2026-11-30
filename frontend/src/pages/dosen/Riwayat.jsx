import { showMessage, askConfirmation } from '../../utils/dialogs.jsx';
import { useEffectEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { History, FileText, Download, ArrowLeft, Clock, User, CheckCircle2, AlertTriangle, File, Loader2, ChevronRight, MessageSquare, Milestone, Paperclip, Check, X, Pencil, Trash2 } from 'lucide-react';
import {
  formatTanggalIndo,
  formatTanggalSingkatIndo,
  formatUkuranBerkas,
  STATUS_BADGE_STYLES,
  BERKAS_CONFIG,
} from '../../constants/index.js';

export const Riwayat = () => {
  const [daftarRiwayat, setDaftarRiwayat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  // Tampilan: 'list' | 'detail'
  const [tampilan, setTampilan] = useState('list');
  const [riwayatTerpilih, setRiwayatTerpilih] = useState(null);

  // Form Feedback Dosen (Catatan Tekstual + Lampiran Berkas Opsional)
  const [catatanFeedback, setCatatanFeedback] = useState('');
  const [berkasLampiran, setBerkasLampiran] = useState(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackSukses, setFeedbackSukses] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  // State Edit & Hapus Feedback / Lampiran Dosen
  const [editingCatatanId, setEditingCatatanId] = useState(null);
  const [isiEditCatatan, setIsiEditCatatan] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  const inputFileRef = useRef(null);
  const token = localStorage.getItem('token');

  const normalisasiRiwayat = (item) => {
    const berkasMapped = (item.berkas_revisi || []).map((b) => ({
      id: b.id_berkas,
      id_berkas: b.id_berkas,
      versi: `v${b.versi}`,
      namaFile: b.nama_file,
      nama_file: b.nama_file,
      tanggal: b.waktu_upload?.slice(0, 10) || item.tanggal,
      ringkasan: b.status_revisi || 'Berkas revisi mahasiswa',
      ukuran: formatUkuranBerkas(Number(b.ukuran_file)),
      peran_pengunggah: b.peran_pengunggah || null,
    }));

    return {
      id: item.id_antrian,
      id_antrian: item.id_antrian,
      id_jadwal: item.id_jadwal,
      tanggal: item.tanggal,
      kode: `#${item.nomor_antrian}`,
      nomor_antrian: item.nomor_antrian,
      nama: item.nama_mahasiswa || 'Mahasiswa',
      status: item.status_antrian,
      waktu: item.linimasa || `${item.jam_mulai}–${item.jam_selesai} WIB`,
      catatan: item.catatan_terbaru || 'Belum ada catatan.',
      catatanList: item.catatan_bimbingan || [],
      versi: berkasMapped,
      riwayatStatus: item.riwayat_status || [],
      ruang: item.ruang || '',
    };
  };

  const muatDataRiwayat = async () => {
    setLoading(true);
    setPesanError('');
    try {
      const res = await fetch('/api/riwayat', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setDaftarRiwayat(json.data.map(normalisasiRiwayat));
      } else {
        setDaftarRiwayat([]);
      }
    } catch (err) {
      setPesanError(err.message || 'Gagal memuat arsip riwayat bimbingan.');
    } finally {
      setLoading(false);
    }
  };

  const onLoad = useEffectEvent(() => {
    muatDataRiwayat();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  const handleBukaDetail = (riwayat) => {
    setRiwayatTerpilih(riwayat.id);
    setCatatanFeedback('');
    setBerkasLampiran(null);
    setFeedbackSukses('');
    setFeedbackError('');
    setTampilan('detail');
  };

  const riwayatDetail = daftarRiwayat.find((r) => r.id === riwayatTerpilih);

  const handleKembali = () => {
    setTampilan('list');
    setRiwayatTerpilih(null);
    setCatatanFeedback('');
    setBerkasLampiran(null);
    setFeedbackSukses('');
    setFeedbackError('');
  };

  const handlePilihBerkasLampiran = (e) => {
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

    setBerkasLampiran(file);
    e.target.value = '';
  };

  const handleHapusLampiran = () => {
    setBerkasLampiran(null);
    if (inputFileRef.current) {
      inputFileRef.current.value = '';
    }
  };

  // Kirim Feedback Dosen (Catatan Tekstual + Lampiran Berkas Opsional)
  const handleKirimFeedback = async (e) => {
    e.preventDefault();
    if (!riwayatDetail) return;

    if (!catatanFeedback.trim() && !berkasLampiran) {
      showMessage('Silakan tuliskan catatan arahan feedback atau lampirkan berkas catatan.');
      return;
    }

    setSubmittingFeedback(true);
    setFeedbackError('');
    setFeedbackSukses('');

    try {
      // 1. Simpan Catatan Arahan Tekstual jika ada
      if (catatanFeedback.trim()) {
        const resCatatan = await fetch(`/api/antrean/${riwayatDetail.id_antrian}/catatan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isi_catatan: catatanFeedback.trim() }),
        });

        const jsonCatatan = await resCatatan.json();
        if (!resCatatan.ok || !jsonCatatan.success) {
          throw new Error(jsonCatatan.message || 'Gagal menyimpan catatan arahan feedback.');
        }
      }

      // 2. Unggah Berkas Lampiran jika Dosen memilih untuk melampirkan berkas
      if (berkasLampiran) {
        const formData = new FormData();
        formData.append('id_antrian', riwayatDetail.id_antrian);
        formData.append('berkas', berkasLampiran);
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
          throw new Error(jsonBerkas.message || 'Gagal mengunggah berkas lampiran feedback.');
        }
      }

      setFeedbackSukses('Feedback arahan bimbingan berhasil disimpan dan dikirimkan ke mahasiswa.');
      setCatatanFeedback('');
      setBerkasLampiran(null);
      if (inputFileRef.current) {
        inputFileRef.current.value = '';
      }

      // Muat ulang data riwayat agar catatan dan berkas baru langsung tampil
      await muatDataRiwayat();
    } catch (err) {
      setFeedbackError(err.message || 'Terjadi kesalahan saat mengirim feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  // Unduh / Baca Berkas Mahasiswa atau Lampiran Dosen
  const handleUnduhBerkas = async (idBerkas, namaFile) => {
    try {
      const res = await fetch(`/api/berkas-revisi/${idBerkas}/unduh`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.message || 'Gagal mengunduh berkas revisi.');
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

    setProcessingAction(true);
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

      await muatDataRiwayat();
    } catch (err) {
      showMessage(err.message || 'Gagal menghapus berkas.');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleMulaiEditCatatan = (c) => {
    setEditingCatatanId(c.id_catatan);
    setIsiEditCatatan(c.isi_catatan);
  };

  const handleBatalEditCatatan = () => {
    setEditingCatatanId(null);
    setIsiEditCatatan('');
  };

  const handleSimpanEditCatatan = async (idCatatan, idAntrian) => {
    if (!isiEditCatatan.trim()) {
      showMessage('Isi catatan bimbingan tidak boleh kosong.');
      return;
    }

    setProcessingAction(true);
    try {
      const res = await fetch(`/api/antrean/${idAntrian}/catatan/${idCatatan}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isi_catatan: isiEditCatatan.trim() }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memperbarui catatan bimbingan.');
      }

      setEditingCatatanId(null);
      setIsiEditCatatan('');
      await muatDataRiwayat();
    } catch (err) {
      showMessage(err.message || 'Gagal memperbarui catatan.');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleHapusCatatan = async (idCatatan, idAntrian) => {
    if (!await askConfirmation('Hapus catatan arahan bimbingan ini?')) {
      return;
    }

    setProcessingAction(true);
    try {
      const res = await fetch(`/api/antrean/${idAntrian}/catatan/${idCatatan}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menghapus catatan bimbingan.');
      }

      await muatDataRiwayat();
    } catch (err) {
      showMessage(err.message || 'Gagal menghapus catatan.');
    } finally {
      setProcessingAction(false);
    }
  };

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* TAMPILAN 1: DAFTAR ARSIP RIWAYAT */}
      {tampilan === 'list' && (
        <>
          <header className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
              Riwayat Bimbingan Dosen
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Telusuri arsip sesi bimbingan yang telah selesai, baca dan unduh berkas revisi mahasiswa, serta tinjau linimasa perubahan status.
            </p>
          </header>

          {pesanError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
              <span>{pesanError}</span>
            </div>
          )}

          {loading ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
              <p className="text-sm font-semibold text-slate-600">
                Memuat arsip riwayat bimbingan...
              </p>
            </div>
          ) : daftarRiwayat.length === 0 ? (
            <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#153b36] flex items-center justify-center mx-auto mb-4">
                <History className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800 mb-1">
                Belum Ada Riwayat Bimbingan
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Belum ada sesi bimbingan yang selesai diproses untuk akun Anda.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {daftarRiwayat.map((riwayat) => {
                const berkasTerbaru = riwayat.versi[0];
                const badgeClass = STATUS_BADGE_STYLES[riwayat.status] || 'bg-slate-100 text-slate-700';

                return (
                  <div
                    key={riwayat.id}
                    className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-extrabold text-sm sm:text-base text-[#153b36]">
                          {formatTanggalIndo(riwayat.tanggal)}
                        </span>
                        <span className="bg-[#153b36] text-[#c4f036] font-bold text-xs px-2.5 py-0.5 rounded-lg">
                          Antrean {riwayat.kode}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}`}>
                          ● {riwayat.status}
                        </span>
                      </div>

                      <div className="text-xs text-slate-700 flex items-center gap-2 font-semibold">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>Mahasiswa: {riwayat.nama}</span>
                        <span className="text-slate-300">•</span>
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{riwayat.waktu}</span>
                      </div>

                      <p className="text-xs text-slate-500 italic truncate max-w-xl">
                        Catatan: "{riwayat.catatan}"
                      </p>

                      {berkasTerbaru && (
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50/60 px-3 py-1 rounded-lg w-fit border border-emerald-100">
                          <FileText className="w-3.5 h-3.5 text-[#153b36]" />
                          <span className="truncate max-w-xs">{berkasTerbaru.namaFile}</span>
                          <span className="text-slate-400 font-mono text-[11px]">({berkasTerbaru.ukuran})</span>
                        </div>
                      )}
                    </div>

                    <div className="flex-shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleBukaDetail(riwayat)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-[#153b36] text-slate-700 hover:text-white text-xs font-bold transition-all cursor-pointer shadow-2xs"
                      >
                        <span>Buka Detail &amp; Berkas</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAMPILAN 2: DETAIL REVISI & BERKAS */}
      {tampilan === 'detail' && riwayatDetail && (
        <div className="space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
            <button
              type="button"
              onClick={handleKembali}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors mr-1 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#153b36] tracking-tight">
                Detail Arsip Bimbingan &amp; Berkas Revisi
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Sesi {formatTanggalIndo(riwayatDetail.tanggal)} • Mahasiswa: <strong>{riwayatDetail.nama}</strong> ({riwayatDetail.kode})
              </p>
            </div>
          </div>

          {/* Informasi Berkas Terbaru Mahasiswa & Aksi Baca Cepat */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#153b36] flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Draf Revisi Mahasiswa
                    </span>
                    <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200">
                      Diunggah oleh Mahasiswa
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-800">
                    {riwayatDetail.versi[0]?.namaFile || 'Mahasiswa belum mengunggah berkas revisi'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Versi: <strong className="text-[#153b36]">{riwayatDetail.versi[0]?.versi || '-'}</strong> • Ukuran: {riwayatDetail.versi[0]?.ukuran || '-'} • Diunggah: {formatTanggalSingkatIndo(riwayatDetail.versi[0]?.tanggal || riwayatDetail.tanggal)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Terkait nomor antrean {riwayatDetail.kode} • Status akhir: {riwayatDetail.status}
                  </p>
                </div>
              </div>

              {riwayatDetail.versi[0] && (
                <button
                  type="button"
                  onClick={() => handleUnduhBerkas(riwayatDetail.versi[0].id, riwayatDetail.versi[0].namaFile)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs self-end sm:self-center flex-shrink-0"
                >
                  <Download className="w-4 h-4 text-[#c4f036]" />
                  <span>Baca / Unduh Berkas Mahasiswa</span>
                </button>
              )}
            </div>
          </section>

          {/* Form Beri Feedback & Arahan Bimbingan Dosen */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="w-5 h-5 text-[#153b36]" />
              <h3 className="text-base font-bold text-[#153b36]">
                Beri Feedback &amp; Arahan Revisi Mahasiswa
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Mahasiswa bertugas mengunggah berkas revisi skripsi. Dosen dapat memberikan arahan atau evaluasi bimbingan secara tekstual, atau melampirkan berkas coretan dokumen sebagai lampiran tambahan (opsional).
            </p>

            {feedbackSukses && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span className="font-semibold">{feedbackSukses}</span>
              </div>
            )}

            {feedbackError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span className="font-semibold">{feedbackError}</span>
              </div>
            )}

            <form onSubmit={handleKirimFeedback} className="space-y-4">
              <div>
                <label
                  htmlFor="feedback-catatan-dosen"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Catatan Arahan &amp; Feedback Tekstual Dosen
                </label>
                <textarea
                  id="feedback-catatan-dosen"
                  rows={4}
                  value={catatanFeedback}
                  onChange={(e) => setCatatanFeedback(e.target.value)}
                  placeholder="Tuliskan arahan revisi, poin evaluasi bab, atau feedback bimbingan untuk mahasiswa ini..."
                  disabled={submittingFeedback}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100 placeholder:text-slate-400 leading-relaxed"
                />
              </div>

              {/* Akses Tambahan: Lampiran Berkas Catatan (Opsional) */}
              <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/90">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">
                      Lampiran Dokumen Tambahan (Opsional)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Lampirkan berkas coretan atau catatan pembimbing jika ada (.pdf, .doc, .docx maks 20 MB). Tidak wajib.
                    </span>
                  </div>

                  {!berkasLampiran && (
                    <button
                      type="button"
                      disabled={submittingFeedback}
                      onClick={() => inputFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer w-fit shadow-2xs"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-[#153b36]" />
                      <span>Lampirkan Berkas</span>
                    </button>
                  )}
                </div>

                {berkasLampiran && (
                  <div className="flex items-center justify-between gap-3 p-3 bg-white rounded-xl border border-emerald-200 mt-3 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-emerald-50 text-[#153b36]">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-800 block truncate">
                          {berkasLampiran.name}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {formatUkuranBerkas(berkasLampiran.size)} • Siap dikirim
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleHapusLampiran}
                      disabled={submittingFeedback}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Batalkan lampiran"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <input
                  ref={inputFileRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handlePilihBerkasLampiran}
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submittingFeedback || (!catatanFeedback.trim() && !berkasLampiran)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingFeedback ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#c4f036]" />
                      <span>Menyimpan Feedback...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 text-[#c4f036]" />
                      <span>Simpan Catatan &amp; Feedback</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Arahan Catatan Bimbingan */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#153b36]" />
                <h3 className="text-sm font-bold text-[#153b36]">
                  Log Arahan &amp; Catatan Bimbingan
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-semibold">
                Total: <strong className="text-slate-800">{riwayatDetail.catatanList.length}</strong> catatan
              </span>
            </div>

            {riwayatDetail.catatanList.length > 0 ? (
              <div className="space-y-3">
                {riwayatDetail.catatanList.map((c, i) => {
                  const isEditingThisNote = editingCatatanId === c.id_catatan;

                  return (
                    <div
                      key={c.id_catatan || i}
                      className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs shadow-2xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-500 font-semibold">
                          Catatan #{i + 1} • {c.updated_at || c.created_at}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {!isEditingThisNote ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMulaiEditCatatan(c)}
                                disabled={processingAction}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold transition-colors cursor-pointer"
                                title="Edit isi catatan feedback"
                              >
                                <Pencil className="w-3 h-3 text-amber-600" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleHapusCatatan(c.id_catatan, riwayatDetail.id_antrian)}
                                disabled={processingAction}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition-colors cursor-pointer"
                                title="Hapus catatan ini"
                              >
                                <Trash2 className="w-3 h-3 text-rose-600" />
                                <span>Hapus</span>
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>

                      {isEditingThisNote ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={3}
                            value={isiEditCatatan}
                            onChange={(e) => setIsiEditCatatan(e.target.value)}
                            disabled={processingAction}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800 focus:ring-1 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden"
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleBatalEditCatatan}
                              disabled={processingAction}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Batal</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSimpanEditCatatan(c.id_catatan, riwayatDetail.id_antrian)}
                              disabled={processingAction}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5 text-[#c4f036]" />
                              <span>Simpan Catatan</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-slate-800 leading-relaxed font-medium whitespace-pre-wrap">
                          {c.isi_catatan}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 italic">
                "{riwayatDetail.catatan}"
              </div>
            )}

            <span className="text-[11px] text-slate-400 block mt-3">
              * Dosen memiliki wewenang untuk merevisi arahan atau menghapus catatan bimbingan sewaktu-waktu.
            </span>
          </section>

          {/* Linimasa Transisi Status */}
          {riwayatDetail.riwayatStatus.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
              <div className="flex items-center gap-2 mb-4">
                <Milestone className="w-4 h-4 text-[#153b36]" />
                <h3 className="text-sm font-bold text-[#153b36]">
                  Linimasa Transisi Status Antrean
                </h3>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-2.5 px-4 w-44">Waktu</th>
                      <th className="py-2.5 px-4 min-w-[160px]">Perubahan Status</th>
                      <th className="py-2.5 px-4">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {riwayatDetail.riwayatStatus.map((s, idx) => (
                      <tr key={s.id_riwayat || idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">
                          {s.waktu_perubahan}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="text-slate-500">{s.status_lama || 'Awal'}</span>
                          <span className="mx-1.5 text-slate-400">→</span>
                          <strong className="text-[#153b36]">{s.status_baru}</strong>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {s.catatan_perubahan || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* DAFTAR BERKAS TERPISAH (REVISI MAHASISWA VS LAMPIRAN DOSEN) */}
          {(() => {
            const berkasMahasiswa = riwayatDetail.versi.filter(
              (v) =>
                v.peran_pengunggah === 'Mahasiswa' ||
                (!v.peran_pengunggah &&
                  !v.ringkasan?.toLowerCase().includes('pembimbing') &&
                  !v.ringkasan?.toLowerCase().includes('dosen'))
            );

            const berkasDosen = riwayatDetail.versi.filter(
              (v) =>
                v.peran_pengunggah === 'Dosen' ||
                v.ringkasan?.toLowerCase().includes('pembimbing') ||
                v.ringkasan?.toLowerCase().includes('dosen') ||
                v.ringkasan?.toLowerCase().includes('lampiran')
            );

            return (
              <div className="space-y-6">
                {/* 1. SEKSI BERKAS REVISI MAHASISWA */}
                <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#153b36]" />
                      <h3 className="text-sm font-bold text-[#153b36]">
                        Riwayat Berkas Revisi Mahasiswa ({riwayatDetail.nama})
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500 font-semibold">
                      Total: <strong className="text-slate-800">{berkasMahasiswa.length}</strong> draf
                    </span>
                  </div>

                  {berkasMahasiswa.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 border border-slate-200 border-dashed rounded-xl text-xs text-slate-500">
                      Mahasiswa belum mengunggah berkas revisi untuk sesi bimbingan ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                            <th className="py-2.5 px-4 w-16">Versi</th>
                            <th className="py-2.5 px-4 min-w-[180px]">Nama Berkas</th>
                            <th className="py-2.5 px-4 w-32">Tanggal</th>
                            <th className="py-2.5 px-4 w-24">Ukuran</th>
                            <th className="py-2.5 px-4 min-w-[140px]">Keterangan</th>
                            <th className="py-2.5 px-4 w-24 text-center">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {berkasMahasiswa.map((versi) => (
                            <tr key={versi.id} className="hover:bg-slate-50/80">
                              <td className="py-2.5 px-4 font-bold text-[#153b36]">
                                {versi.versi}
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-slate-800">
                                <div className="flex items-center gap-1.5">
                                  <File className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                  <span className="truncate max-w-xs">{versi.namaFile}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-slate-500">
                                {formatTanggalSingkatIndo(versi.tanggal)}
                              </td>
                              <td className="py-2.5 px-4 text-slate-500 font-mono">
                                {versi.ukuran}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600">
                                {versi.ringkasan}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleUnduhBerkas(versi.id, versi.namaFile)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer"
                                  title="Unduh draf mahasiswa"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Unduh</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* 2. SEKSI BERKAS LAMPIRAN CATATAN DOSEN */}
                <section className="bg-emerald-50/30 rounded-2xl border border-emerald-200/90 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-emerald-100">
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-[#153b36]" />
                      <h3 className="text-sm font-bold text-[#153b36]">
                        Berkas Catatan &amp; Lampiran Pembimbing (Dosen)
                      </h3>
                    </div>
                    <span className="text-xs text-emerald-800 font-bold bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      {berkasDosen.length} lampiran
                    </span>
                  </div>

                  {berkasDosen.length === 0 ? (
                    <div className="p-5 text-center bg-white border border-emerald-100 rounded-xl text-xs text-slate-500 italic">
                      Belum ada berkas lampiran coretan/catatan pembimbing yang diunggah untuk sesi ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-emerald-200 bg-white">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-emerald-50/70 text-[#153b36] font-bold border-b border-emerald-200">
                            <th className="py-2.5 px-4 min-w-[200px]">Nama Berkas Lampiran</th>
                            <th className="py-2.5 px-4 w-32">Tanggal</th>
                            <th className="py-2.5 px-4 w-24">Ukuran</th>
                            <th className="py-2.5 px-4 min-w-[140px]">Keterangan</th>
                            <th className="py-2.5 px-4 w-44 text-center">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-100">
                          {berkasDosen.map((versi) => (
                            <tr key={versi.id} className="hover:bg-emerald-50/40">
                              <td className="py-2.5 px-4 font-bold text-slate-800">
                                <div className="flex items-center gap-1.5">
                                  <FileText className="w-3.5 h-3.5 text-[#153b36] flex-shrink-0" />
                                  <span className="truncate max-w-xs">{versi.namaFile}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-slate-500">
                                {formatTanggalSingkatIndo(versi.tanggal)}
                              </td>
                              <td className="py-2.5 px-4 text-slate-500 font-mono">
                                {versi.ukuran}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                  {versi.ringkasan || 'Lampiran Catatan Pembimbing'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => handleUnduhBerkas(versi.id, versi.namaFile)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                    title="Unduh lampiran catatan"
                                  >
                                    <Download className="w-3.5 h-3.5 text-[#c4f036]" />
                                    <span>Unduh</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleHapusBerkasDosen(versi.id, versi.namaFile)}
                                    disabled={processingAction}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                                    title="Hapus berkas lampiran ini"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            );
          })()}

          {/* Tombol Aksi Bawah */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleKembali}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Daftar Arsip</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default Riwayat;
