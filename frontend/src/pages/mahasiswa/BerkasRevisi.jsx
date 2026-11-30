import { showMessage, askConfirmation } from '../../utils/dialogs.jsx';
import { useEffectEvent } from 'react';
import { useEffect, useState, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2,
  Paperclip,
  File,
  AlertTriangle,
  FolderOpen,
  Lock,
  Unlock,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import {
  BERKAS_CONFIG,
  formatUkuranBerkas,
  STATUS_BADGE_STYLES,
} from '../../constants/index.js';

export function BerkasRevisi({ onNavigate }) {
  const [riwayatList, setRiwayatList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [expandedCatatan, setExpandedCatatan] = useState({});

  // State untuk Berkas Revisi per Antrean
  const [berkasPerAntrean, setBerkasPerAntrean] = useState({});
  const [loadingBerkas, setLoadingBerkas] = useState({});
  const [uploadingAntrean, setUploadingAntrean] = useState(null);
  const [dragOverAntrean, setDragOverAntrean] = useState(null);
  const [selectedFilePerAntrean, setSelectedFilePerAntrean] = useState({});
  const [keteranganPerAntrean, setKeteranganPerAntrean] = useState({});
  const [statusMsgPerAntrean, setStatusMsgPerAntrean] = useState({});

  // State Aksi Edit Keterangan & Hapus Berkas Mahasiswa
  const [editingBerkasId, setEditingBerkasId] = useState(null);
  const [editingKeterangan, setEditingKeterangan] = useState('');
  const [processingAksiId, setProcessingAksiId] = useState(null);

  const fileInputRefs = useRef({});
  const token = localStorage.getItem('token');

  const muatDaftarBerkas = async (idAntrian) => {
    setLoadingBerkas((prev) => ({ ...prev, [idAntrian]: true }));
    try {
      const res = await fetch(`/api/berkas-revisi/antrean/${idAntrian}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBerkasPerAntrean((prev) => ({
          ...prev,
          [idAntrian]: json.data || [],
        }));
      }
    } catch {
      // Abaikan jika gagal
    } finally {
      setLoadingBerkas((prev) => ({ ...prev, [idAntrian]: false }));
    }
  };

  const muatRiwayatDanCatatan = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/antrean/riwayat-saya', {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json();
      let list = [];
      if (res.ok && json.success && Array.isArray(json.data) && json.data.length > 0) {
        list = json.data;
      } else {
        const resAktif = await fetch('/api/antrean/aktif', {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const jsonAktif = await resAktif.json();
        if (resAktif.ok && jsonAktif.success && jsonAktif.data) {
          const aktif = jsonAktif.data;
          list = [
            {
              id_antrian: aktif.id_antrian,
              id_jadwal: aktif.jadwal?.id_jadwal,
              nomor_antrian: aktif.nomor_antrian,
              status_antrian: aktif.status_antrian,
              waktu_daftar: aktif.waktu_daftar,
              nama_dosen: aktif.jadwal?.nama_dosen,
              tanggal: aktif.jadwal?.tanggal,
              jam_mulai: aktif.jadwal?.jam_mulai,
              jam_selesai: aktif.jadwal?.jam_selesai,
              ruang: aktif.jadwal?.ruang,
              catatan: '',
            },
          ];
        }
      }

      setRiwayatList(list);

      // Muat berkas untuk setiap antrean
      list.forEach((item) => {
        if (item.id_antrian) {
          muatDaftarBerkas(item.id_antrian);
        }
      });
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat arsip berkas revisi dan catatan bimbingan.');
    } finally {
      setLoading(false);
    }
  };

  const onLoad = useEffectEvent(() => {
    muatRiwayatDanCatatan();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  const toggleDetailCatatan = async (idAntrian) => {
    if (expandedCatatan[idAntrian]) {
      setExpandedCatatan((prev) => ({ ...prev, [idAntrian]: null }));
      return;
    }

    try {
      const res = await fetch(`/api/antrean/${idAntrian}/catatan`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setExpandedCatatan((prev) => ({
          ...prev,
          [idAntrian]: json.data || [],
        }));
      }
    } catch {
      // Abaikan jika fetch catatan gagal
    }
  };

  // Validasi berkas lokal (mitigasi konflik ukuran: 10 MB vs 20 MB)
  const validasiDanSetBerkas = (idAntrian, file) => {
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();

    if (!BERKAS_CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
      setStatusMsgPerAntrean((prev) => ({
        ...prev,
        [idAntrian]: {
          tipe: 'error',
          pesan: 'Format berkas tidak didukung. Harap pilih berkas PDF, DOC, atau DOCX.',
        },
      }));
      return;
    }

    if (file.size > BERKAS_CONFIG.MAX_SYSTEM_LIMIT_BYTES) {
      setStatusMsgPerAntrean((prev) => ({
        ...prev,
        [idAntrian]: {
          tipe: 'error',
          pesan: `Ukuran berkas (${formatUkuranBerkas(file.size)}) melebihi batas maksimum sistem 20 MB.`,
        },
      }));
      return;
    }

    let warningPesan = '';
    if (file.size > BERKAS_CONFIG.RECOMMENDED_LIMIT_BYTES) {
      warningPesan = `Ukuran berkas (${formatUkuranBerkas(file.size)}) melebihi saran 10 MB, namun tetap dapat diunggah hingga batas sistem 20 MB.`;
    }

    setSelectedFilePerAntrean((prev) => ({ ...prev, [idAntrian]: file }));
    setStatusMsgPerAntrean((prev) => ({
      ...prev,
      [idAntrian]: warningPesan ? { tipe: 'warning', pesan: warningPesan } : null,
    }));
  };

  const handleDragOver = (e, idAntrian) => {
    e.preventDefault();
    setDragOverAntrean(idAntrian);
  };

  const handleDragLeave = (e, idAntrian) => {
    e.preventDefault();
    if (dragOverAntrean === idAntrian) {
      setDragOverAntrean(null);
    }
  };

  const handleDrop = (e, idAntrian) => {
    e.preventDefault();
    setDragOverAntrean(null);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      validasiDanSetBerkas(idAntrian, files[0]);
    }
  };

  const handleUploadBerkas = async (idAntrian) => {
    const file = selectedFilePerAntrean[idAntrian];
    if (!file) {
      setStatusMsgPerAntrean((prev) => ({
        ...prev,
        [idAntrian]: { tipe: 'error', pesan: 'Pilih berkas PDF atau DOCX terlebih dahulu.' },
      }));
      return;
    }

    const keterangan = keteranganPerAntrean[idAntrian] || '';

    setUploadingAntrean(idAntrian);
    setStatusMsgPerAntrean((prev) => ({ ...prev, [idAntrian]: null }));

    try {
      const formData = new FormData();
      formData.append('id_antrian', idAntrian);
      formData.append('berkas', file);
      if (keterangan.trim()) {
        formData.append('status_revisi', keterangan.trim());
      }

      const res = await fetch('/api/berkas-revisi/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengunggah berkas revisi ke server.');
      }

      setStatusMsgPerAntrean((prev) => ({
        ...prev,
        [idAntrian]: {
          tipe: 'success',
          pesan: `Berkas ${file.name} (${json.data.versi}) berhasil disimpan dan dicatat ke arsip!`,
        },
      }));

      // Bersihkan input
      setSelectedFilePerAntrean((prev) => ({ ...prev, [idAntrian]: null }));
      setKeteranganPerAntrean((prev) => ({ ...prev, [idAntrian]: '' }));
      if (fileInputRefs.current[idAntrian]) {
        fileInputRefs.current[idAntrian].value = '';
      }

      // Muat ulang daftar berkas untuk antrean ini
      muatDaftarBerkas(idAntrian);
    } catch (err) {
      setStatusMsgPerAntrean((prev) => ({
        ...prev,
        [idAntrian]: { tipe: 'error', pesan: err.message || 'Terjadi kesalahan saat mengunggah.' },
      }));
    } finally {
      setUploadingAntrean(null);
    }
  };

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

  const handleMulaiEditKeterangan = (berkas) => {
    setEditingBerkasId(berkas.id_berkas);
    setEditingKeterangan(berkas.status_revisi || '');
  };

  const handleBatalEditKeterangan = () => {
    setEditingBerkasId(null);
    setEditingKeterangan('');
  };

  const handleSimpanEditKeterangan = async (idBerkas, idAntrian) => {
    if (!editingKeterangan.trim()) {
      showMessage('Keterangan berkas tidak boleh kosong.');
      return;
    }

    setProcessingAksiId(idBerkas);
    try {
      const res = await fetch(`/api/berkas-revisi/${idBerkas}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status_revisi: editingKeterangan.trim() }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengubah keterangan berkas.');
      }

      setEditingBerkasId(null);
      setEditingKeterangan('');
      await muatDaftarBerkas(idAntrian);
    } catch (err) {
      showMessage(err.message || 'Gagal mengubah keterangan berkas.');
    } finally {
      setProcessingAksiId(null);
    }
  };

  const handleHapusBerkasMahasiswa = async (idBerkas, idAntrian, namaFile) => {
    if (!await askConfirmation(`Hapus berkas revisi "${namaFile}"? Berkas fisik dan catatan draf akan dihapus secara permanen.`)) {
      return;
    }

    setProcessingAksiId(idBerkas);
    try {
      const res = await fetch(`/api/berkas-revisi/${idBerkas}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menghapus berkas revisi.');
      }

      await muatDaftarBerkas(idAntrian);
    } catch (err) {
      showMessage(err.message || 'Gagal menghapus berkas revisi.');
    } finally {
      setProcessingAksiId(null);
    }
  };

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* Header Halaman */}
      <header className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
          Unggah Berkas Revisi &amp; Catatan Bimbingan
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Unggah berkas revisi skripsi/tugas akhir secara aman ke penyimpanan privat, pantau riwayat versi, dan telusuri catatan evaluasi dosen pembimbing.
        </p>
      </header>

      {/* Pesan Kesalahan Global */}
      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
          <p className="text-sm font-semibold text-slate-600">
            Memuat arsip berkas dan catatan bimbingan...
          </p>
        </div>
      ) : riwayatList.length === 0 ? (
        <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-xs max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#153b36] flex items-center justify-center mx-auto mb-4">
            <FolderOpen className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#153b36] mb-2">
            Belum Ada Sesi Bimbingan Aktif
          </h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            Anda belum memiliki sesi antrean bimbingan yang terdaftar. Unggah berkas revisi dapat dilakukan setelah Anda mengambil nomor antrean bimbingan.
          </p>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/ambil-antrean')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            <span>Ambil Nomor Antrean Sekarang</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {riwayatList.map((item) => {
            const catatanAda = Boolean(item.catatan && item.catatan.trim());
            const detailCatatan = expandedCatatan[item.id_antrian];
            const berkasList = berkasPerAntrean[item.id_antrian] || [];
            const berkasLoading = loadingBerkas[item.id_antrian];
            const isUploading = uploadingAntrean === item.id_antrian;
            const isDragOver = dragOverAntrean === item.id_antrian;
            const selectedFile = selectedFilePerAntrean[item.id_antrian];
            const statusMsg = statusMsgPerAntrean[item.id_antrian];

            return (
              <details
                key={item.id_antrian}
                className="group bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-7 shadow-xs"
              >
                {/* Header Sesi Antrean */}
                <summary className="list-none [&::-webkit-details-marker]:hidden flex flex-col sm:flex-row justify-between sm:items-start gap-3 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
                  <div>
                    <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                      <span className="bg-[#153b36] text-[#c4f036] font-extrabold text-xs px-2.5 py-1 rounded-lg">
                        Antrean #{item.nomor_antrian}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          STATUS_BADGE_STYLES[item.status_antrian] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {item.status_antrian}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-800">
                      Dosen Pembimbing: {item.nama_dosen}
                    </h3>
                  </div>

                  <div className="text-xs text-slate-500 sm:text-right space-y-0.5">
                    <div>
                      Tanggal Sesi: <strong className="text-slate-700">{item.tanggal || '-'}</strong>
                    </div>
                    <div>
                      Waktu: {item.jam_mulai?.slice(0, 5)} - {item.jam_selesai?.slice(0, 5)} WIB
                    </div>
                    {item.ruang && <div>Ruangan: {item.ruang}</div>}
                    <div className="flex items-center gap-1.5 sm:justify-end pt-2 text-emerald-800 font-semibold">
                      <span className="group-open:hidden">Buka detail sesi</span>
                      <span className="hidden group-open:inline">Tutup detail sesi</span>
                      <ChevronDown aria-hidden="true" className="w-4 h-4 transition-transform group-open:rotate-180" />
                    </div>
                  </div>
                </summary>

                <div className="mt-6 pt-5 border-t border-slate-100 space-y-6">
                {/* Panel Unggah Berkas Revisi (Drag & Drop / Picker) */}
                <div className="border border-slate-200/90 rounded-xl p-4 sm:p-5 bg-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UploadCloud className="w-4 h-4 text-[#153b36]" />
                      <h4 className="text-sm font-bold text-slate-800">
                        Unggah Berkas Revisi Baru
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Batas saran: <strong className="text-slate-700">10 MB</strong> (Maksimum sistem: <strong>20 MB</strong>)
                    </span>
                  </div>

                  {/* Kotak Drag & Drop */}
                  <div
                    onDragOver={(e) => handleDragOver(e, item.id_antrian)}
                    onDragLeave={(e) => handleDragLeave(e, item.id_antrian)}
                    onDrop={(e) => handleDrop(e, item.id_antrian)}
                    onClick={() => fileInputRefs.current[item.id_antrian]?.click()}
                    className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                      isDragOver
                        ? 'border-emerald-500 bg-emerald-50/60'
                        : 'border-slate-300 hover:border-slate-400 bg-slate-50/70 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="file"
                      ref={(el) => (fileInputRefs.current[item.id_antrian] = el)}
                      accept=".pdf,.docx,.doc"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          validasiDanSetBerkas(item.id_antrian, e.target.files[0]);
                        }
                      }}
                    />

                    <div className="w-10 h-10 rounded-full bg-slate-200/80 text-slate-600 flex items-center justify-center">
                      <UploadCloud className="w-5 h-5" />
                    </div>

                    <div className="text-xs sm:text-sm font-semibold text-slate-800">
                      {selectedFile
                        ? selectedFile.name
                        : 'Tarik & letakkan berkas revisi di sini, atau klik untuk memilih'}
                    </div>

                    <div className="text-[11px] text-slate-500">
                      Format didukung: <strong>PDF, DOC, DOCX</strong>
                      {selectedFile && ` • Ukuran: ${formatUkuranBerkas(selectedFile.size)}`}
                    </div>
                  </div>

                  {/* Feedback Status / Validasi */}
                  {statusMsg && (
                    <div
                      className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                        statusMsg.tipe === 'success'
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : statusMsg.tipe === 'warning'
                            ? 'bg-amber-50 border border-amber-200 text-amber-800'
                            : 'bg-rose-50 border border-rose-200 text-rose-800'
                      }`}
                    >
                      {statusMsg.tipe === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      )}
                      <span>{statusMsg.pesan}</span>
                    </div>
                  )}

                  {/* Input Keterangan & Tombol Unggah */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <input
                      type="text"
                      placeholder="Keterangan revisi (opsional, misal: Perbaikan Bab 2)..."
                      value={keteranganPerAntrean[item.id_antrian] || ''}
                      onChange={(e) =>
                        setKeteranganPerAntrean((prev) => ({
                          ...prev,
                          [item.id_antrian]: e.target.value,
                        }))
                      }
                      disabled={isUploading}
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#153b36] focus:border-[#153b36] outline-hidden disabled:bg-slate-100"
                    />

                    <button
                      type="button"
                      onClick={() => handleUploadBerkas(item.id_antrian)}
                      disabled={!selectedFile || isUploading}
                      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs ${
                        !selectedFile || isUploading
                          ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-[#153b36] hover:bg-[#1f524b] text-white'
                      }`}
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Menyimpan ke Storage...</span>
                        </>
                      ) : (
                        <>
                          <Paperclip className="w-4 h-4 text-[#c4f036]" />
                          <span>Unggah Berkas</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* DAFTAR BERKAS TERPISAH (REVISI MAHASISWA VS LAMPIRAN DOSEN) */}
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

                  const hasDosenFeedback = Boolean(
                    catatanAda ||
                    berkasDosen.length > 0 ||
                    (detailCatatan && detailCatatan.length > 0) ||
                    (item.catatan_terbaru && item.catatan_terbaru.trim())
                  );

                  return (
                    <div className="space-y-6 pt-2">
                      {/* 1. SEKSI BERKAS REVISI MAHASISWA */}
                      <div className="border border-slate-200/90 rounded-2xl p-4 sm:p-5 bg-white shadow-2xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#153b36]" />
                            <h4 className="text-sm font-bold text-slate-800">
                              Berkas Revisi Mahasiswa (Draf Anda)
                            </h4>
                          </div>

                          <div className="flex items-center gap-2.5 flex-wrap">
                            {hasDosenFeedback ? (
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                                title="Berkas terkunci otomatis karena dosen pembimbing telah memberikan catatan / evaluasi bimbingan."
                              >
                                <Lock className="w-3.5 h-3.5 text-amber-600" />
                                <span>Terkunci - Sudah Dievaluasi Dosen</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Dapat Diedit / Dihapus</span>
                              </span>
                            )}

                            <span className="text-xs text-slate-500 font-semibold">
                              Total: <strong className="text-slate-800">{berkasMahasiswa.length}</strong> berkas
                            </span>
                          </div>
                        </div>

                        {berkasLoading ? (
                          <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-[#153b36]" />
                            <span>Memuat daftar berkas revisi...</span>
                          </div>
                        ) : berkasMahasiswa.length === 0 ? (
                          <div className="p-5 text-center bg-slate-50 border border-slate-200 border-dashed rounded-xl text-xs text-slate-500">
                            Belum ada berkas revisi yang Anda unggah untuk sesi ini.
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                  <th className="py-2.5 px-4 w-16">Versi</th>
                                  <th className="py-2.5 px-4 min-w-[180px]">Nama Berkas</th>
                                  <th className="py-2.5 px-4 min-w-[160px]">Keterangan</th>
                                  <th className="py-2.5 px-4 w-24">Ukuran</th>
                                  <th className="py-2.5 px-4 w-36">Waktu Unggah</th>
                                  <th className="py-2.5 px-4 w-44 text-center">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {berkasMahasiswa.map((b, idx) => {
                                  const sedangDiedit = editingBerkasId === b.id_berkas;
                                  const sedangDiproses = processingAksiId === b.id_berkas;

                                  return (
                                    <tr key={b.id_berkas} className="hover:bg-slate-50/80 transition-colors">
                                      <td className="py-2.5 px-4 font-bold text-[#153b36]">
                                        {b.versi || `v${idx + 1}`}
                                      </td>
                                      <td className="py-2.5 px-4 font-semibold text-slate-800">
                                        <div className="flex items-center gap-1.5">
                                          <File className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                          <span className="truncate max-w-xs">{b.nama_file}</span>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-600">
                                        {sedangDiedit ? (
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="text"
                                              value={editingKeterangan}
                                              onChange={(e) => setEditingKeterangan(e.target.value)}
                                              placeholder="Ubah keterangan..."
                                              maxLength={150}
                                              disabled={sedangDiproses}
                                              className="px-2 py-1 rounded border border-slate-300 text-xs w-full max-w-xs focus:ring-1 focus:ring-[#153b36] outline-hidden"
                                              autoFocus
                                            />
                                            <button
                                              type="button"
                                              onClick={() => handleSimpanEditKeterangan(b.id_berkas, item.id_antrian)}
                                              disabled={sedangDiproses}
                                              className="p-1 rounded bg-[#153b36] hover:bg-[#1f524b] text-white cursor-pointer"
                                              title="Simpan perubahan keterangan"
                                            >
                                              <Check className="w-3.5 h-3.5 text-[#c4f036]" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={handleBatalEditKeterangan}
                                              disabled={sedangDiproses}
                                              className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                              title="Batal"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <span>{b.status_revisi || 'Draf Revisi'}</span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-500 font-mono">
                                        {formatUkuranBerkas(b.ukuran_file)}
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-500 text-[11px] font-mono">
                                        {b.waktu_upload || '-'}
                                      </td>
                                      <td className="py-2.5 px-4 text-center">
                                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                          <button
                                            type="button"
                                            onClick={() => handleUnduhBerkas(b.id_berkas, b.nama_file)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                                            title="Unduh draf revisi Anda"
                                          >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Unduh</span>
                                          </button>

                                          {!hasDosenFeedback ? (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => handleMulaiEditKeterangan(b)}
                                                disabled={sedangDiproses || sedangDiedit}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                                title="Edit keterangan pesan berkas"
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                                <span>Edit</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleHapusBerkasMahasiswa(b.id_berkas, item.id_antrian, b.nama_file)}
                                                disabled={sedangDiproses}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                                title="Hapus berkas ini"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span>Hapus</span>
                                              </button>
                                            </>
                                          ) : (
                                            <span
                                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-medium"
                                              title="Berkas tidak dapat diedit atau dihapus karena dosen pembimbing telah memberikan catatan / evaluasi bimbingan."
                                            >
                                              <Lock className="w-3 h-3" />
                                              <span>Terkunci</span>
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* 2. SEKSI CATATAN ARAHAN & BERKAS EVALUASI DARI DOSEN (FEEDBACK + LAMPIRAN TERPADU) */}
                      <div className="border border-emerald-200 rounded-2xl p-4 sm:p-6 bg-gradient-to-b from-emerald-50/50 via-white to-white shadow-2xs space-y-5">
                        {/* Header Seksi Dosen */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-100">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#153b36] flex items-center justify-center flex-shrink-0">
                              <MessageSquare className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-[#153b36]">
                                Catatan Arahan &amp; Berkas Evaluasi Dosen Pembimbing
                              </h4>
                              <p className="text-[11px] text-slate-500">
                                Arahan evaluasi tekstual dan lampiran dokumen coretan revisi dari dosen pembimbing.
                              </p>
                            </div>
                          </div>
                          <span className="text-xs text-emerald-800 font-bold bg-emerald-100 px-3 py-1 rounded-full self-start sm:self-center">
                            {berkasDosen.length} Lampiran Berkas
                          </span>
                        </div>

                        {/* Panel Catatan Feedback Tekstual Dosen */}
                        <div
                          className={`rounded-xl p-4 sm:p-5 border transition-all ${
                            catatanAda
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-slate-50 border-slate-200 border-dashed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-2.5">
                            <div className="flex items-center gap-2">
                              <MessageSquare className="w-4 h-4 text-[#153b36]" />
                              <h5 className="text-xs font-bold text-[#153b36]">
                                Catatan Arahan &amp; Evaluasi Dosen
                              </h5>
                            </div>
                            {item.catatan_updated_at && (
                              <span className="text-[11px] text-slate-400">
                                Diperbarui: {item.catatan_updated_at}
                              </span>
                            )}
                          </div>

                          {catatanAda ? (
                            <div className="bg-white border border-emerald-100 rounded-lg p-3.5 text-xs sm:text-sm text-slate-800 italic leading-relaxed whitespace-pre-wrap shadow-2xs">
                              "{item.catatan}"
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500 italic">
                              Belum ada catatan evaluasi dari dosen pembimbing untuk sesi ini.
                            </p>
                          )}

                          {/* Tombol Expand/Collapse Log Catatan Dosen (Bisa diklik walaupun tanpa lampiran berkas!) */}
                          <div className="mt-3 pt-2.5 border-t border-emerald-100/70">
                            <button
                              type="button"
                              onClick={() => toggleDetailCatatan(item.id_antrian)}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#153b36] hover:underline cursor-pointer"
                            >
                              {expandedCatatan[item.id_antrian] ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  <span>Sembunyikan Riwayat Log Feedback Dosen</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>Buka Riwayat Seluruh Log Catatan Dosen</span>
                                </>
                              )}
                            </button>

                            {detailCatatan && (
                              <div className="mt-3 space-y-2">
                                {detailCatatan.length > 0 ? (
                                  detailCatatan.map((c, idx) => (
                                    <div
                                      key={c.id_catatan || idx}
                                      className="p-3 bg-white border border-emerald-100 rounded-xl text-xs shadow-2xs"
                                    >
                                      <div className="text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-emerald-600" />
                                        <span>Catatan #{idx + 1} • {c.updated_at || c.created_at}</span>
                                      </div>
                                      <p className="text-slate-800 leading-relaxed font-medium">{c.isi_catatan}</p>
                                    </div>
                                  ))
                                ) : (
                                  <div className="p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-500 italic">
                                    Tidak ada log riwayat catatan tambahan untuk antrean ini.
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Subseksi: Lampiran Berkas Dokumen dari Dosen */}
                        <div className="space-y-2.5 pt-1">
                          <div className="flex items-center gap-2">
                            <Paperclip className="w-4 h-4 text-[#153b36]" />
                            <h5 className="text-xs font-bold text-slate-700">
                              Lampiran Berkas Dokumen Dosen Pembimbing:
                            </h5>
                          </div>

                          {berkasLoading ? (
                            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="w-4 h-4 animate-spin text-[#153b36]" />
                              <span>Memuat lampiran bimbingan...</span>
                            </div>
                          ) : berkasDosen.length === 0 ? (
                            <div className="p-4 text-center bg-white border border-emerald-100 rounded-xl text-xs text-slate-500 italic">
                              Dosen pembimbing belum melampirkan berkas dokumen revisi untuk sesi ini (hanya catatan tekstual).
                            </div>
                          ) : (
                            <div className="overflow-x-auto rounded-xl border border-emerald-200 bg-white shadow-2xs">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-emerald-50/70 text-[#153b36] font-bold border-b border-emerald-200">
                                    <th className="py-2.5 px-4 min-w-[200px]">Nama Berkas Lampiran</th>
                                    <th className="py-2.5 px-4 min-w-[150px]">Keterangan</th>
                                    <th className="py-2.5 px-4 w-24">Ukuran</th>
                                    <th className="py-2.5 px-4 w-36">Waktu Lampiran</th>
                                    <th className="py-2.5 px-4 w-28 text-center">Aksi</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100">
                                  {berkasDosen.map((b) => (
                                    <tr key={b.id_berkas} className="hover:bg-emerald-50/40 transition-colors">
                                      <td className="py-2.5 px-4 font-bold text-slate-800">
                                        <div className="flex items-center gap-2">
                                          <FileText className="w-4 h-4 text-[#153b36] flex-shrink-0" />
                                          <span className="truncate max-w-xs">{b.nama_file}</span>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-700">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                          {b.status_revisi || 'Lampiran Catatan Pembimbing'}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-500 font-mono">
                                        {formatUkuranBerkas(b.ukuran_file)}
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-500 text-[11px] font-mono">
                                        {b.waktu_upload || '-'}
                                      </td>
                                      <td className="py-2.5 px-4 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleUnduhBerkas(b.id_berkas, b.nama_file)}
                                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#153b36] hover:bg-[#1f524b] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                          title="Unduh lampiran catatan pembimbing"
                                        >
                                          <Download className="w-3.5 h-3.5 text-[#c4f036]" />
                                          <span>Unduh Berkas</span>
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default BerkasRevisi;
