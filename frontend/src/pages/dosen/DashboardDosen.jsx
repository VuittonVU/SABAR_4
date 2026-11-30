import { useEffect, useState } from 'react';
import { Users, Calendar, History, Clock, ArrowRight } from 'lucide-react';
import { formatTanggalIndo } from '../../constants/index.js';

export const DashboardDosen = ({ onNavigate, user }) => {
  const [summary,setSummary] = useState(null);
  const [error,setError] = useState('');
  useEffect(() => {
    let active=true;
    async function load() {
      try {
        const headers={Authorization:`Bearer ${localStorage.getItem('token')}`};
        const results=await Promise.all(['/api/jadwal','/api/antrean'].map(async url => {
          const response=await fetch(url,{headers}); const body=await response.json();
          if (!response.ok) throw new Error(body.message || 'Ringkasan gagal dimuat.');
          return body.data;
        }));
        const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
        const jadwal=results[0].filter(j=>String(j.tanggal).slice(0,10)===today);
        const antrean=results[1].filter(a=>String(a.tanggal).slice(0,10)===today);
        if(active) {setSummary({sesi:jadwal.length,peserta:antrean.length,menunggu:antrean.filter(a=>a.status_antrian==='Menunggu').length,selesai:antrean.filter(a=>a.status_antrian==='Selesai').length});setError('');}
      } catch(err) {if(active)setError(err.message);}
    }
    load(); const timer=setInterval(load,15000); return ()=>{active=false;clearInterval(timer);};
  },[]);
  const namaDosen = user?.nama || 'Dosen Pembimbing';
  const todayFormatted = new Date().toISOString().slice(0, 10);

  return (
    <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full mx-auto box-border">
      {/* Header Selamat Datang */}
      <header className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#153b36] tracking-tight">
          Dashboard Dosen Pembimbing
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Selamat datang, <strong className="text-slate-800">{namaDosen}</strong>. Kelola jadwal bimbingan, pantau panggilan nomor antrean, dan periksa berkas revisi mahasiswa.
        </p>
      </header>

      {/* Informasi Ringkasan Sesi Aktif */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              {summary ? `${summary.sesi} sesi hari ini` : 'Memuat sesi'}
            </span>
          </div>

          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Hari Ini • {formatTanggalIndo(todayFormatted)}</span>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Kelola sesi bimbingan mahasiswa, lakukan pemanggilan nomor antrean secara tertib, catat evaluasi arahan bimbingan, dan periksa berkas revisi yang diunggah mahasiswa.
        </p>

        {/* 3 Modul Pilar Ringkasan */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Modul Jadwal
            </span>
            <div className="text-base font-bold text-slate-800 mt-1">
              Kelola Kuota Sesi
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Atur jadwal tanggal bimbingan, waktu sesi, kuota maksimal, dan durasi rata-rata.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">
              Antrean Berjalan
            </span>
            <div className="text-base font-bold text-[#153b36] mt-1">
              Panggil &amp; Review
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Panggil antrean mahasiswa, ubah status sesi, dan berikan catatan evaluasi langsung.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Arsip &amp; Berkas
            </span>
            <div className="text-base font-bold text-slate-800 mt-1">
              Riwayat Revisi
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Akses berkas revisi PDF/DOCX yang diunggah mahasiswa dan riwayat status kronologis.
            </p>
          </div>
        </div>
      </section>

      {error && <p role="alert">{error}</p>}
      {summary && <section className="bg-white p-6 rounded-2xl mb-6" aria-label="Ringkasan hari ini">Peserta: {summary.peserta} • Menunggu: {summary.menunggu} • Selesai: {summary.selesai}</section>}
      {/* Menu Aksi Cepat */}
      <section>
        <h2 className="text-lg sm:text-xl font-bold text-[#153b36] mb-4">
          Akses Menu Bimbingan
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Kelola Antrean */}
          <div
            onClick={() => onNavigate('/kelola-antrean')}
            className="group bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#153b36] flex items-center justify-center mb-4 group-hover:bg-[#153b36] group-hover:text-[#c4f036] transition-colors">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#153b36] mb-1.5">
                Kelola Antrean
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                Pantau mahasiswa yang terdaftar, panggil nomor antrean giliran berikutnya, dan berikan catatan bimbingan serta baca berkas revisi mahasiswa.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#153b36] group-hover:text-emerald-700 transition-colors">
              <span>Buka Antrean</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

          {/* Card 2: Kelola Jadwal dan Kuota */}
          <div
            onClick={() => onNavigate('/kelola-jadwal')}
            className="group bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-4 group-hover:bg-[#153b36] group-hover:text-[#c4f036] transition-colors">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#153b36] mb-1.5">
                Kelola Jadwal &amp; Kuota
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                Buat sesi bimbingan baru, atur kapasitas kuota mahasiswa, tentukan ruang pertemuan (luring/daring), dan sesuaikan durasi per sesi.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#153b36] group-hover:text-emerald-700 transition-colors">
              <span>Atur Jadwal</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

          {/* Card 3: Riwayat & Arsip Revisi */}
          <div
            onClick={() => onNavigate('/riwayat')}
            className="group bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-4 group-hover:bg-[#153b36] group-hover:text-[#c4f036] transition-colors">
                <History className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#153b36] mb-1.5">
                Riwayat &amp; Arsip Revisi
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                Telusuri seluruh riwayat sesi bimbingan yang telah selesai, unduh berkas revisi PDF/DOCX mahasiswa, dan tinjau arsip catatan evaluasi.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#153b36] group-hover:text-emerald-700 transition-colors">
              <span>Buka Arsip</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default DashboardDosen;
