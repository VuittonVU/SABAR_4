import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createServer} from 'vite';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
test('Cancellation modal confirms, handles failure and refreshes only after success',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'});
 globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.localStorage=dom.window.localStorage;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 const oldFetch=globalThis.fetch;let calls=0,refreshed=0,fail=true;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'/api/antrean/14/batal');assert.equal(options.method,'PATCH');return {ok:!fail,json:async()=>({success:!fail,message:'Status berubah'})};};
 const vite=await createServer({server:{middlewareMode:true},appType:'custom'});const root=createRoot(document.getElementById('root'));
 try{
  const {default:Button}=await vite.ssrLoadModule('/src/components/BatalkanAntrean.jsx');
  await act(async()=>root.render(React.createElement(Button,{antrean:{id_antrian:'14',nomor_antrian:1,status_antrian:'Menunggu'},onSuccess:()=>{refreshed++;}})));
  await act(async()=>document.querySelector('button').click());assert.equal(calls,0);assert.ok(document.querySelector('dialog').open);
  await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Kembali').click());assert.equal(calls,0);
  await act(async()=>document.querySelector('button').click());
  await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Ya, Batalkan').click());
  assert.match(document.querySelector('[role=alert]').textContent,/Status berubah/);assert.equal(refreshed,0);assert.ok(document.querySelector('dialog').open);
  fail=false;await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Ya, Batalkan').click());assert.equal(refreshed,1);assert.equal(document.querySelector('dialog').open,false);
 }finally{await act(async()=>root.unmount());await vite.close();dom.window.close();globalThis.fetch=oldFetch;delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});
