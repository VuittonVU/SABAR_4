import { useEffect, useRef } from 'react';
export default function Dialog({ message, confirmation, finish }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="app-dialog-title" aria-describedby="app-dialog-message" onCancel={event => { event.preventDefault(); finish(false); }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 p-6 shadow-xl backdrop:bg-black/40">
    <h2 id="app-dialog-title" className="text-xl font-bold text-[#153b36]">{confirmation ? 'Konfirmasi tindakan' : 'Informasi'}</h2>
    <p id="app-dialog-message" className="mt-3 whitespace-pre-line text-sm text-slate-600">{message}</p>
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      {confirmation && <button type="button" onClick={() => finish(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Kembali</button>}
      <button type="button" onClick={() => finish(true)} className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${confirmation ? 'bg-rose-700' : 'bg-[#153b36]'}`}>{confirmation ? 'Ya, Lanjutkan' : 'Mengerti'}</button>
    </div>
  </dialog>;
}
