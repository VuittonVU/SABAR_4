import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createServer} from 'vite';
import {act} from 'react';
test('Frontend dialogs resolve cancel/confirm, queue messages, and render text safely',async()=>{
 const dom=new JSDOM('<button id="origin">Action</button>',{url:'http://localhost'});
 globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
 try {
  const {askConfirmation,showMessage}=await vite.ssrLoadModule('/src/utils/dialogs.jsx');let first,second;
  await act(async()=>{first=askConfirmation('Hapus?');second=showMessage('<img src=x>');await new Promise(r=>setTimeout(r,10));});
  assert.equal(document.querySelectorAll('dialog').length,1);
  await act(async()=>document.querySelector('dialog button').click());assert.equal(await first,false);
  await act(async()=>{await new Promise(r=>setTimeout(r,10));});
  assert.match(document.querySelector('dialog').textContent,/<img src=x>/);assert.equal(document.querySelector('img'),null);
  await act(async()=>document.querySelector('dialog button').click());await second;
  let third;await act(async()=>{third=askConfirmation('Lanjut?');await new Promise(r=>setTimeout(r,10));});
  await act(async()=>[...document.querySelectorAll('dialog button')].at(-1).click());assert.equal(await third,true);assert.equal(document.querySelector('dialog'),null);
 } finally {await vite.close();dom.window.close();delete globalThis.window;delete globalThis.document;delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});
