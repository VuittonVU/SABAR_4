const {pool}=require('../src/configs/database');
const bcrypt=require('bcryptjs');
async function main(){
 const username=process.env.ADMIN_USERNAME,email=process.env.ADMIN_EMAIL,password=process.env.ADMIN_PASSWORD;
 if(!username||!email||!password||password.length<12||Buffer.byteLength(password)>72)throw new Error('Isi ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD (12 karakter minimum, 72 byte maksimum).');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('sabar-bootstrap'))");
  const exists=await client.query("SELECT 1 FROM pengguna p JOIN data_referensi r ON r.id_referensi=p.id_role WHERE r.tipe='role' AND r.nama='Admin' LIMIT 1");
  if(exists.rows.length)throw new Error('Admin sudah ada. Gunakan halaman Admin untuk mengelola akun.');
  for(const role of ['Mahasiswa','Dosen','Admin'])await client.query("INSERT INTO data_referensi(tipe,nama) SELECT 'role',$1 WHERE NOT EXISTS(SELECT 1 FROM data_referensi WHERE tipe='role' AND nama=$1)",[role]);
  const roles=await client.query("SELECT id_referensi FROM data_referensi WHERE tipe='role' AND nama='Admin'");
  if(roles.rows.length!==1)throw new Error('Role Admin ambigu. Periksa data referensi.');
  await client.query('INSERT INTO pengguna(id_role,username,nama,email_npm,kata_sandi_hash) VALUES($1,$2,$3,$4,$5)',[roles.rows[0].id_referensi,username,'Administrator',email,await bcrypt.hash(password,12)]);
  await client.query('COMMIT');console.log('Admin pertama berhasil dibuat.');
 }catch(err){await client.query('ROLLBACK');throw err;}finally{client.release();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>pool.end());
