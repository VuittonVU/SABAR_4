import { createElement } from 'react';
import Dialog from '../components/AppDialog.jsx';
import { createRoot } from 'react-dom/client';

let queue = Promise.resolve();
function openDialog(message, confirmation) {
  const task = queue.then(() => new Promise(resolve => {
    const previous = document.activeElement;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      root.unmount(); host.remove(); previous?.focus?.(); resolve(value);
    };
    root.render(createElement(Dialog, { message, confirmation, finish }));
  }));
  queue = task.catch(() => {});
  return task;
}
export const showMessage = message => openDialog(message, false);
export const askConfirmation = message => openDialog(message, true);
