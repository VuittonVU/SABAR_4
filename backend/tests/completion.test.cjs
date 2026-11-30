const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {Pool}=require('pg');
const express=require('express');
const jwt=require('jsonwebtoken');
test('completion: registration, reset, queue concurrency, privacy, files',async t=>{
  assert.ok(process.env.TEST_DATABASE_URL,'Use a dedicated TEST_DATABASE_URL.');
  const schema=`completion_${process.pid}_${Date.now()}`;
  const admin=new Pool({connectionString:process.env.TEST_DATABASE_URL});
  let pool,server;const files=[];let mail;
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    pool=new Pool({connectionString:process.env.TEST_DATABASE_URL,options:`-c search_path=${schema}`});
    await pool.query(fs.readFileSync(path.join(__dirname,'fixtures/sabar.sql'),'utf8'));
    for(let n=0;n<2;n++)for(const f of fs.readdirSync(path.join(__dirname,'../migrations')).sort()) await pool.query(fs.readFileSync(path.join(__dirname,'../migrations',f),'utf8'));
    await pool.query("INSERT INTO data_referensi(tipe,nama) VALUES ('role','Mahasiswa'),('role','Dosen'),('role','Admin'); INSERT INTO pengguna(id_role,username,nama,email_npm,kata_sandi_hash) VALUES (2,'d1','D1','d1@test.id','unused'),(2,'d2','D2','d2@test.id','unused'),(3,'a1','A1','a1@test.id','unused'),(1,'m2','M2','m2@test.id','unused')");
    const db=require.resolve('../src/configs/database');require.cache[db]={id:db,filename:db,loaded:true,exports:{pool,query:(s,p)=>pool.query(s,p)}};
    const smtp=require.resolve('nodemailer');require.cache[smtp]={id:smtp,filename:smtp,loaded:true,exports:{createTransport:()=>({sendMail:async data=>{mail=data;}})}};
    process.env.SMTP_HOST='test';process.env.SMTP_FROM='sabar@test.id';process.env.CLIENT_URL='http://localhost:5173';
    const config=require('../src/configs/config');config.jwt.secret='isolated-completion-test';
    const app=express();app.use(express.json());app.use('/api',require('../src/routes'));app.use(require('../src/middlewares/error.middleware').errorHandler);
    server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api`;
    const token=id=>jwt.sign({sub:String(id),ver:0},config.jwt.secret,{expiresIn:'1h'});
    async function req(url,method='GET',data,auth){const res=await fetch(base+url,{method,headers:{...(data instanceof FormData?{}:{'Content-Type':'application/json'}),...(auth?{Authorization:`Bearer ${auth}`}:{})},body:data===undefined?undefined:data instanceof FormData?data:JSON.stringify(data)});const body=res.headers.get('content-type')?.includes('json')?await res.json():await res.text();return {status:res.status,body};}
    let m;
    await t.test('public role restriction and registration/login',async()=>{
      const data={nama:'Student',username:'student1',email:'student@test.id',password:'Password123!'};
      assert.equal((await req('/auth/register','POST',{...data,id_role:'3'})).status,403);
      let r=await req('/auth/register','POST',data);assert.equal(r.status,201);m=r.body.data.id_pengguna;
      r=await req('/auth/login','POST',{username:data.username,password:data.password});assert.equal(r.status,200);
      assert.equal((await req('/auth/register','POST',data)).status,409);
    });
    await pool.query("INSERT INTO jadwal_bimbingan(id_dosen,tanggal,jam_mulai,jam_selesai,kuota_mhs,durasi_menit,status_jadwal) VALUES (1,CURRENT_DATE+10,'09:00','10:00',2,15,'Aktif'),(2,CURRENT_DATE+10,'09:00','10:00',2,15,'Aktif')");
    await t.test('same student different schedules concurrently creates only one active queue',async()=>{
      const r=await Promise.all([req('/antrean/ambil','POST',{id_jadwal:'1'},token(m)),req('/antrean/ambil','POST',{id_jadwal:'2'},token(m))]);
      assert.deepEqual(r.map(x=>x.status).sort(),[201,409]);
    });
    await t.test('cancellation preserves unique queue numbers',async()=>{
      const {rows:[a]}=await pool.query('SELECT * FROM antrian WHERE id_mahasiswa=$1',[m]);
      assert.equal((await req(`/antrean/${a.id_antrian}/batal`,'PATCH',{},token(m))).status,200);
      const r=await req('/antrean/ambil','POST',{id_jadwal:a.id_jadwal},token(4));assert.equal(r.status,201);assert.equal(r.body.data.nomor_antrian,2);
    });
    await t.test('30 concurrent requests compete for one final slot',async()=>{
      const schedule=(await pool.query("INSERT INTO jadwal_bimbingan(id_dosen,tanggal,jam_mulai,jam_selesai,kuota_mhs,durasi_menit,status_jadwal) VALUES (1,CURRENT_DATE+11,'09:00','10:00',1,15,'Aktif') RETURNING id_jadwal")).rows[0].id_jadwal;
      const users=(await pool.query("INSERT INTO pengguna(id_role,username,nama,email_npm,kata_sandi_hash) SELECT 1,'load_'||n,'Load '||n,'load_'||n||'@test.id','unused' FROM generate_series(1,30) n RETURNING id_pengguna")).rows;
      const results=await Promise.all(users.map(u=>req('/antrean/ambil','POST',{id_jadwal:schedule},token(u.id_pengguna))));
      assert.equal(results.filter(r=>r.status===201).length,1);
      assert.equal(results.filter(r=>r.status===409).length,29);
      assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM antrian WHERE id_jadwal=$1',[schedule])).rows[0].n,1);
    });
    await t.test('administrator cannot read private history',async()=>assert.equal((await req('/riwayat','GET',undefined,token(3))).status,403));
    let session;
    await t.test('file validation, own download, foreign denial, permanent versions',async()=>{
      session=(await pool.query('SELECT id_antrian FROM antrian WHERE id_mahasiswa=4')).rows[0].id_antrian;
      const upload=async(name,content,id=session)=>{const form=new FormData();if(id)form.append('id_antrian',id);form.append('berkas',new Blob([content],{type:'application/pdf'}),name);return req('/berkas-revisi/upload','POST',form,token(4));};
      assert.equal((await upload('fake.pdf','not a pdf')).status,400);
      const storage=require('../src/utils/storage').privateStorageDir;const before=fs.readdirSync(storage).length;
      assert.equal((await upload('missing.pdf','%PDF-1.4\nhello',null)).status,400);assert.equal(fs.readdirSync(storage).length,before);
      await pool.query("CREATE FUNCTION reject_file() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected-storage-metadata-failure'; END $$; CREATE TRIGGER reject_file BEFORE INSERT ON berkas_revisi FOR EACH ROW EXECUTE FUNCTION reject_file()");
      assert.equal((await upload('rollback.pdf','%PDF-1.4\nhello')).status,500);
      assert.equal(fs.readdirSync(storage).length,before);
      await pool.query('DROP TRIGGER reject_file ON berkas_revisi; DROP FUNCTION reject_file()');
      let r=await upload('good.pdf','%PDF-1.4\nhello');assert.equal(r.status,201);const id=r.body.data.id_berkas;files.push(r.body.data.storage_path);assert.equal(r.body.data.versi,'v1');
      assert.equal((await req(`/berkas-revisi/${id}/unduh`,'GET',undefined,token(4))).status,200);
      assert.equal((await req(`/berkas-revisi/${id}/unduh`,'GET',undefined,token(m))).status,403);
      assert.equal((await req(`/berkas-revisi/${id}`,'DELETE',undefined,token(4))).status,200);
      r=await upload('second.pdf','%PDF-1.4\nhello2');assert.equal(r.status,201);assert.equal(r.body.data.versi,'v2');files.push(r.body.data.storage_path);
    });
    await t.test('reset sends single-use link and revokes previous session',async()=>{
      const r=await req('/auth/forgot-password','POST',{email:'student@test.id'});assert.equal(r.status,200);assert.ok(mail.text.includes('token='));
      const resetToken=/token=([a-f0-9]{64})/.exec(mail.text)[1];
      assert.equal((await req('/auth/reset-password','POST',{token:resetToken,password:'NewPassword123!'})).status,200);
      assert.equal((await req('/auth/reset-password','POST',{token:resetToken,password:'NewPassword123!'})).status,400);
      assert.equal((await req('/notifikasi','GET',undefined,token(m))).status,401);
      assert.equal((await req('/auth/login','POST',{username:'student1',password:'NewPassword123!'})).status,200);
    });
  } finally {
    if(server)await new Promise(r=>server.close(r));
    if(pool)await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end();
    const dir=path.resolve(__dirname,'../storage/private_berkas');for(const f of files)try{fs.unlinkSync(path.join(dir,f));}catch{}
  }
});
