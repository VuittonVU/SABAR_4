import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createServer} from 'vite';
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

test('Berkas Revisi renders a loaded session and upload control without crashing', async () => {
  const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost:5173/berkas-revisi'});
  globalThis.window=dom.window;globalThis.document=dom.window.document;
  globalThis.localStorage=dom.window.localStorage;
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  localStorage.setItem('token','test-token');
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>({success:true,data:String(url).includes('riwayat-saya')?[{id_antrian:'1',nomor_antrian:1,status_antrian:'Menunggu',nama_dosen:'Dosen Regression',tanggal:'2026-12-02',jam_mulai:'09:00',jam_selesai:'10:00'}]:[]})});
  const vite=await createServer({server:{middlewareMode:true},appType:'custom'});
  const root=createRoot(document.getElementById('root'));
  try {
    const {BerkasRevisi}=await vite.ssrLoadModule('/src/pages/mahasiswa/BerkasRevisi.jsx');
    await act(async()=>{root.render(React.createElement(BerkasRevisi,{onNavigate:()=>{}}));});
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,80));});
    assert.match(document.body.textContent,/Dosen Regression/);
    const card=document.querySelector('details');
    assert.ok(card, 'Each queue must have a native collapsible card');
    assert.equal(card.open,false,'Session starts collapsed');
    assert.match(card.querySelector('summary').textContent,/Menunggu/);
    assert.ok(!card.querySelector('summary').textContent.includes('●'),'Status contains no decorative bullet');
    card.open=true;
    assert.equal(card.open,true);
    card.open=false;
    assert.equal(card.open,false);
    assert.ok(document.querySelector('input[type=file]'),'Upload input must exist after the session loads');
  } finally {
    await act(async()=>root.unmount());await vite.close();dom.window.close();globalThis.fetch=originalFetch;
    delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
