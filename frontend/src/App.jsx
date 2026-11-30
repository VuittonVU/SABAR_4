import { useEffect, useEffectEvent, useState } from 'react';
import './App.css';
import { AppLayout } from './components/AppLayout.jsx';

// Halaman Mahasiswa
import { DashboardMahasiswa } from './pages/mahasiswa/DashboardMahasiswa.jsx';
import { AmbilAntrean } from './pages/mahasiswa/AmbilAntrean.jsx';
import { BerkasRevisi } from './pages/mahasiswa/BerkasRevisi.jsx';
import { Notifikasi } from './pages/mahasiswa/Notifikasi.jsx';

// Halaman Dosen
import { DashboardDosen } from './pages/dosen/DashboardDosen.jsx';
import { KelolaJadwal } from './pages/dosen/KelolaJadwal.jsx';
import { KelolaAntrean } from './pages/dosen/KelolaAntrean.jsx';
import { Riwayat } from './pages/dosen/Riwayat.jsx';

// Halaman Admin & Profil Bersama
import { DashboardAdmin } from './pages/admin/DashboardAdmin.jsx';
import { Profil } from './pages/Profil.jsx';

const forms = {
  '/login': {
    title: 'Selamat Datang',
    description: 'Masuk untuk membuka ruang bimbingan SABAR.',
    submit: 'Masuk',
    fields: [
      { name: 'identifier', label: 'NIM/username atau email', placeholder: 'Masukkan NIM/username atau email', autoComplete: 'username' },
      { name: 'password', label: 'Kata sandi', placeholder: 'Masukkan kata sandi', type: 'password', autoComplete: 'current-password' },
    ],
  },
  '/registrasi': {
    title: 'Daftar Akun',
    description: 'Buat akun mahasiswa untuk mengakses SABAR.',
    submit: 'Daftar',
    fields: [
      { name: 'name', label: 'Nama lengkap', autoComplete: 'name' },
      { name: 'nim', label: 'NIM', inputMode: 'numeric', pattern: '[0-9]+' },
      { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
      { name: 'password', label: 'Kata sandi', type: 'password', minLength: 8, autoComplete: 'new-password' },
      { name: 'confirmation', label: 'Ulangi kata sandi', type: 'password', minLength: 8, autoComplete: 'new-password' },
    ],
  },
  '/lupa-kata-sandi': {
    title: 'Lupa Kata Sandi',
    description: 'Masukkan email akun untuk meminta tautan pemulihan.',
    submit: 'Kirim tautan',
    fields: [{ name: 'email', label: 'Email', placeholder: 'Masukkan email akun', type: 'email', autoComplete: 'email' }],
  },
  '/reset-kata-sandi': {
    title: 'Atur Ulang Kata Sandi',
    description: 'Buat kata sandi baru dengan minimal 8 karakter.',
    submit: 'Simpan kata sandi',
    fields: [
      { name: 'password', label: 'Kata sandi baru', type: 'password', minLength: 8, autoComplete: 'new-password' },
      { name: 'confirmation', label: 'Ulangi kata sandi baru', type: 'password', minLength: 8, autoComplete: 'new-password' },
    ],
  },
};

function getRoute() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path || '/login';
}

function RouteLink({ to, go, children }) {
  return <a href={to} onClick={(event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(to);
  }}>{children}</a>;
}

function AuthForm({ path, go, onLoginSuccess }) {
  const config = forms[path];
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setNotice('');

    if (path === '/login') {
      const identifier = data.identifier?.trim();
      const password = data.password;

      if (!identifier) {
        setError('Masukkan NIM/username atau email.');
        return;
      }
      if (!password) {
        setError('Masukkan kata sandi.');
        return;
      }

      setLoading(true);
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nim: identifier,
            username: identifier,
            password: password,
          }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Login gagal. Periksa kembali NIM/email dan kata sandi Anda.');
        }

        if (onLoginSuccess) {
          onLoginSuccess(result.data);
        }
      } catch (err) {
        setError(err.message || 'Terjadi kesalahan saat menghubungi server.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if ((path === '/registrasi' || path === '/reset-kata-sandi') && data.password !== data.confirmation) {
      setError('Kedua kata sandi harus sama.'); return;
    }
    setLoading(true);
    try {
      const endpoint = path === '/registrasi' ? 'register' : path === '/lupa-kata-sandi' ? 'forgot-password' : 'reset-password';
      const payload = path === '/registrasi' ? { nama: data.name, nim: data.nim, email: data.email, password: data.password }
        : path === '/lupa-kata-sandi' ? {email:data.email}
        : {token: new URLSearchParams(window.location.hash.slice(1)).get('token'), password:data.password};
      const response = await fetch(`/api/auth/${endpoint}`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Permintaan gagal.');
      setNotice(path === '/registrasi' ? 'Akun mahasiswa berhasil dibuat. Silakan masuk.' : result.message);
      if (path === '/reset-kata-sandi') window.history.replaceState(null,'',window.location.pathname);
    } catch(err) {setError(err.message || 'Server tidak dapat dihubungi.');}
    finally {setLoading(false);}

  }

  return <>
    <h1>{config.title}</h1>
    <p className="description">{config.description}</p>
    {notice && <p className="feedback" role="status">{notice}</p>}
    {error && <p className="feedback error" role="alert">{error}</p>}
    <form onSubmit={submit}>
      {config.fields.map(({ label, name, type = 'text', ...props }) => <div className="field" key={name}>
        <label htmlFor={name}>{label}</label>
        <input id={name} name={name} type={type} required disabled={loading} {...props} />
      </div>)}
      {path === '/login' && <div className="form-link">
        <RouteLink to="/lupa-kata-sandi" go={go}>Lupa kata sandi?</RouteLink>
      </div>}
      <button className="primary" type="submit" disabled={loading}>
        {loading ? 'Memproses...' : config.submit}
      </button>
    </form>
    <p className="alternate">
      {path === '/login' ? <>Belum punya akun mahasiswa? <RouteLink to="/registrasi" go={go}>Daftar</RouteLink></>
        : <RouteLink to="/login" go={go}>Kembali ke halaman masuk</RouteLink>}

    </p>
  </>;
}

export default function App() {
  const [path, setPath] = useState(getRoute);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [adminTab, setAdminTab] = useState('pengguna');

  function go(nextPath) {
    window.history.pushState(null, '', nextPath);
    setPath(nextPath);
    window.scrollTo(0, 0);
  }

  function handleLogout() {
    const token = localStorage.getItem('token');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setCurrentUser(null);

    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch((err) => {
        console.error('Logout error:', err);
      });
    }

    // Navigasi langsung ke /login dengan hard reset untuk mencegah race condition effect
    window.location.href = '/login';
  }

  function handleLoginSuccess(authData) {
    localStorage.setItem('token', authData.token);
    localStorage.setItem('user', JSON.stringify(authData.user));
    setCurrentUser(authData.user);

    // Pengalihan dashboard sesuai peran pengguna
    const role = (authData.user?.role || '').toLowerCase();
    if (role === 'dosen') {
      go('/dashboard-dosen');
    } else if (role === 'admin') {
      go('/dashboard-admin');
    } else if (role === 'mahasiswa') {
      go('/dashboard-mahasiswa');
    } else {
      go('/dashboard-mahasiswa');
    }
  }

  useEffect(() => {
    const onPop = () => setPath(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const redirect = useEffectEvent(go);

  // Jika sudah login dan mengakses root atau login, arahkan ke dashboard yang sesuai
  useEffect(() => {
    if ((path === '/' || path === '/login') && currentUser) {
      const role = (currentUser.role || '').toLowerCase();
      if (role === 'dosen') {
        const timer=setTimeout(() => redirect('/dashboard-dosen'),0); return () => clearTimeout(timer);
      } else if (role === 'admin') {
        const timer=setTimeout(() => redirect('/dashboard-admin'),0); return () => clearTimeout(timer);
      } else if (role === 'mahasiswa') {
        const timer=setTimeout(() => redirect('/dashboard-mahasiswa'),0); return () => clearTimeout(timer);
      }
    }
  }, [path, currentUser]);

  // Routing Halaman Aplikasi Terotentikasi (Terstandarisasi dengan AppLayout)
  const authenticatedPages = {
    '/dashboard-dosen': {
      title: 'Dashboard Dosen',
      component: <DashboardDosen onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/kelola-jadwal': {
      title: 'Jadwal & Kuota',
      component: <KelolaJadwal onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/kelola-antrean': {
      title: 'Kelola Antrean',
      component: <KelolaAntrean onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/riwayat': {
      title: 'Riwayat Bimbingan',
      component: <Riwayat onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/dashboard-mahasiswa': {
      title: 'Dashboard Mahasiswa',
      component: <DashboardMahasiswa onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/ambil-antrean': {
      title: 'Ambil Nomor Antrean',
      component: <AmbilAntrean onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/berkas-revisi': {
      title: 'Berkas & Catatan Revisi',
      component: <BerkasRevisi onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/notifikasi': {
      title: 'Pusat Notifikasi',
      component: <Notifikasi onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
    '/dashboard-admin': {
      title: 'Dashboard Admin',
      component: (
        <DashboardAdmin
          activeTab={adminTab}
          onNavigate={go}
          onLogout={handleLogout}
          user={currentUser}
        />
      ),
    },
    '/profil': {
      title: 'Profil Pengguna',
      component: <Profil onNavigate={go} onLogout={handleLogout} user={currentUser} />,
    },
  };

  if (authenticatedPages[path]) {
    const role = currentUser?.role?.toLowerCase();
    const allowed = {
      '/dashboard-dosen':['dosen'], '/kelola-jadwal':['dosen'], '/kelola-antrean':['dosen'], '/riwayat':['dosen'],
      '/dashboard-mahasiswa':['mahasiswa'], '/ambil-antrean':['mahasiswa'], '/berkas-revisi':['mahasiswa'],
      '/dashboard-admin':['admin'], '/profil':['dosen','mahasiswa','admin'], '/notifikasi':['dosen','mahasiswa','admin'],
    };
    if (!localStorage.getItem('token') || !allowed[path]?.includes(role)) {
      return <main className="p-8"><h1>Akses tidak tersedia</h1><p>Silakan masuk menggunakan akun yang sesuai.</p><button onClick={handleLogout}>Kembali ke login</button></main>;
    }
    const page = authenticatedPages[path];
    return (
      <AppLayout
        currentPath={path}
        pageTitle={page.title}
        user={currentUser}
        onNavigate={go}
        onLogout={handleLogout}
        adminTab={adminTab}
        onAdminTabChange={setAdminTab}
      >
        {page.component}
      </AppLayout>
    );
  }

  const formPath = Object.hasOwn(forms, path) ? path : '/login';

  return <div className="auth-shell">
    <aside className="brand" aria-label="Tentang SABAR">
      <div className="brand-name">Sabar</div>
      <p>Sistem Antrean Bimbingan &amp; Arsip Revisi</p>
    </aside>
    <main className="content">
      <div className="auth-panel">
        <AuthForm key={formPath} path={formPath} go={go} onLoginSuccess={handleLoginSuccess} />
      </div>
    </main>
  </div>;
}
