import { useEffectEvent } from 'react';
import { useEffect, useState } from 'react';
import { BellOff, Mail, MailCheck, CheckCheck, Loader2, CheckCircle2, Clock } from 'lucide-react';
import {
  NOTIFIKASI_FILTER,
  NOTIFIKASI_PAGE_LIMIT,
} from '../../constants/index.js';

export function Notifikasi() {
  const [notifikasiList, setNotifikasiList] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(NOTIFIKASI_FILTER.SEMUA);
  const [aksiLoading, setAksiLoading] = useState(false);
  const [pesanFeedback, setPesanFeedback] = useState('');

  const token = localStorage.getItem('token');

  const muatNotifikasi = async (older = false) => {
    setLoading(true);
    setPesanFeedback('');
    try {
      const res = await fetch(`/api/notifikasi?limit=${NOTIFIKASI_PAGE_LIMIT}${older && notifikasiList.length ? `&sebelum=${notifikasiList.at(-1).id_notifikasi}` : ''}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotifikasiList(prev => older ? [...prev, ...(json.data || [])] : (json.data || []));
        setHasMore(json.data?.length === NOTIFIKASI_PAGE_LIMIT);
      } else { throw new Error(json.message || 'Gagal memuat notifikasi.'); }
    } catch {
      setPesanFeedback('Gagal memuat daftar notifikasi.');
    } finally {
      setLoading(false);
    }
  };

  const onLoad = useEffectEvent(() => {
    muatNotifikasi();
  });
  useEffect(() => { const timer=setTimeout(onLoad,0); return () => clearTimeout(timer); }, []);

  const handleTandaiDibaca = async (idNotifikasi) => {
    try {
      const res = await fetch(`/api/notifikasi/${idNotifikasi}/dibaca`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const waktuDibacaServer = json.data?.waktu_dibaca || new Date().toISOString();
        setNotifikasiList((prev) =>
          prev.map((n) =>
            n.id_notifikasi === idNotifikasi
              ? { ...n, status_dibaca: true, waktu_dibaca: waktuDibacaServer }
              : n
          )
        );
      }
    } catch {
      // Abaikan jika gagal
    }
  };

  const handleTandaiSemuaDibaca = async () => {
    setAksiLoading(true);
    try {
      const res = await fetch('/api/notifikasi/dibaca-semua', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotifikasiList((prev) =>
          prev.map((n) => ({
            ...n,
            status_dibaca: true,
            waktu_dibaca: n.waktu_dibaca || new Date().toISOString(),
          }))
        );
        setPesanFeedback('Semua notifikasi berhasil ditandai telah dibaca.');
      }
    } catch {
      setPesanFeedback('Gagal menandai semua notifikasi.');
    } finally {
      setAksiLoading(false);
    }
  };

  const notifikasiFiltered = notifikasiList.filter((n) => {
    if (filter === NOTIFIKASI_FILTER.BELUM_DIBACA) return !n.status_dibaca;
    return true;
  });

  const jumlahBelumDibaca = notifikasiList.filter((n) => !n.status_dibaca).length;

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-5xl w-full mx-auto box-border">
      {/* Header Halaman & Aksi Tandai Semua */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
            Pusat Notifikasi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Pantau pembaruan status nomor antrean, panggilan sesi dosen, dan log evaluasi bimbingan.
          </p>
        </div>

        {jumlahBelumDibaca > 0 && (
          <button
            type="button"
            disabled={aksiLoading}
            onClick={handleTandaiSemuaDibaca}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-[#153b36] shadow-2xs transition-colors cursor-pointer w-fit disabled:opacity-50"
          >
            {aksiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>Tandai Semua Dibaca</span>
          </button>
        )}
      </header>

      {/* Feedback Pesan */}
      {pesanFeedback && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{pesanFeedback}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2.5 mb-6">
        <button
          type="button"
          onClick={() => setFilter(NOTIFIKASI_FILTER.SEMUA)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filter === NOTIFIKASI_FILTER.SEMUA
              ? 'bg-[#153b36] text-white shadow-2xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Semua ({notifikasiList.length})
        </button>

        <button
          type="button"
          onClick={() => setFilter(NOTIFIKASI_FILTER.BELUM_DIBACA)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filter === NOTIFIKASI_FILTER.BELUM_DIBACA
              ? 'bg-[#153b36] text-white shadow-2xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Belum Dibaca ({jumlahBelumDibaca})
        </button>
      </div>

      {/* Daftar Notifikasi */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#153b36]" />
          <p className="text-sm font-semibold text-slate-600">
            Memuat daftar notifikasi...
          </p>
        </div>
      ) : notifikasiFiltered.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 shadow-xs max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <BellOff className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            Tidak Ada Notifikasi
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            {filter === NOTIFIKASI_FILTER.BELUM_DIBACA
              ? 'Semua notifikasi Anda sudah dibaca.'
              : 'Belum ada notifikasi yang tercatat untuk akun Anda.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifikasiFiltered.map((item) => (
            <div
              key={item.id_notifikasi}
              className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.status_dibaca
                  ? 'bg-white border-slate-200/90'
                  : 'bg-emerald-50/40 border-emerald-200 shadow-2xs'
              }`}
            >
              <div className="flex items-start gap-3.5 flex-1 min-w-0">
                <div
                  className={`p-2.5 rounded-xl flex-shrink-0 ${
                    item.status_dibaca
                      ? 'bg-slate-100 text-slate-400'
                      : 'bg-emerald-100 text-[#153b36]'
                  }`}
                >
                  {item.status_dibaca ? (
                    <MailCheck className="w-4 h-4" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p
                    className={`text-sm leading-relaxed ${
                      item.status_dibaca
                        ? 'text-slate-600 font-normal'
                        : 'text-slate-900 font-bold'
                    }`}
                  >
                    {item.pesan}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 mt-1 font-mono">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(item.waktu_dibuat).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </span>
                    {item.status_dibaca && item.waktu_dibaca && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-sans font-semibold text-[10px]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>
                          Dibaca{' '}
                          {new Date(item.waktu_dibaca).toLocaleString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!item.status_dibaca && (
                <button
                  type="button"
                  onClick={() => handleTandaiDibaca(item.id_notifikasi)}
                  className="self-end sm:self-center px-3.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-[#153b36] text-xs font-bold transition-colors cursor-pointer w-fit shadow-2xs"
                >
                  Tandai Dibaca
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {hasMore && <button type="button" disabled={loading} onClick={() => muatNotifikasi(true)} className="p-3 mt-4 border rounded-xl">Muat notifikasi sebelumnya</button>}
    </main>
  );
}

export default Notifikasi;
