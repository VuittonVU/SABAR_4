const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
test('Cancellation sends notifications to student and lecturer in the same transaction; notification errors propagate', async () => {
  const notifications = [];
  let fail = false;
  const client = { query: async sql => ({ rows: sql.includes('SELECT a.id_antrian') ? [{ id_antrian: '14', id_jadwal: '16', nomor_antrian: 1, status_antrian: 'Menunggu', id_dosen: '41', tanggal: '2026-12-03' }] : [] }) };
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/services/antrean.service.js'), 'utf8'), {
    module, require: name => {
      if (name.endsWith('/database')) return {};
      if (name.endsWith('/transaction')) return async fn => fn(client);
      if (name.endsWith('/apiError')) return {};
      if (name.endsWith('otorisasi.middleware')) return { idValid: () => true };
      if (name.endsWith('notifikasi.service')) return { catatNotifikasi: async (data, passedClient) => {
        assert.equal(passedClient, client);
        if (fail) throw Error('notification failed');
        notifications.push(data);
      } };
      throw Error(name);
    },
  });
  await module.exports.batalAntreanMahasiswa('42', '14');
  assert.deepEqual(notifications.map(n => n.idPengguna), ['42', '41']);
  assert.ok(notifications.every(n => n.idAntrian === '14' && /dibatalkan|membatalkan/.test(n.pesan)));
  fail = true;
  await assert.rejects(module.exports.batalAntreanMahasiswa('42', '14'), /notification failed/);
});
