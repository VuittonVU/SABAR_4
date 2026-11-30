import { useRef, useState } from 'react';

export default function BatalkanAntrean({ antrean, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (antrean?.status_antrian !== 'Menunggu') return null;

  async function batalkan() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/antrean/${antrean.id_antrian}/batal`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Gagal membatalkan antrean.');
      dialog.current.close();
      await onSuccess();
    } catch (err) {
      setError(err.message || 'Koneksi terputus. Silakan coba lagi.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={() => { setError(''); dialog.current.showModal(); }} className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer">Batalkan Antrean</button>
    <dialog ref={dialog} aria-labelledby="batal-antrean-title" aria-describedby="batal-antrean-description" onCancel={event => { if (busy) event.preventDefault(); }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 border border-slate-200 shadow-xl backdrop:bg-black/40">
      <h2 id="batal-antrean-title" className="text-xl font-bold text-[#153b36]">Batalkan antrean #{antrean.nomor_antrian}?</h2>
      <p id="batal-antrean-description" className="mt-3 text-sm text-slate-600">Tiket ini akan dibatalkan dan kuota dikembalikan. Anda dapat mengambil antrean kembali selama kuota masih tersedia.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={() => dialog.current.close()} className="px-4 py-2 rounded-xl border border-slate-300 disabled:opacity-50">Kembali</button>
        <button type="button" disabled={busy} onClick={batalkan} className="px-4 py-2 rounded-xl bg-rose-700 text-white disabled:opacity-50">{busy ? 'Membatalkan...' : 'Ya, Batalkan'}</button>
      </div>
    </dialog>
  </>;
}
