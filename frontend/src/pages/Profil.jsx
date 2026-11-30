import React, { useEffect, useState } from "react";

export const Profil = ({ onNavigate, onLogout, user }) => {
  const [profilLive, setProfilLive] = useState(user);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    fetch("/api/auth/me", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && json?.data) {
          setProfilLive(json.data);
        }
      })
      .catch(() => {});
  }, []);

  const dataUser = profilLive || user;
  const role = (dataUser?.role || "Mahasiswa").toLowerCase();
  const nama = dataUser?.nama || (role === "dosen" ? "Dosen Pembimbing" : role === "admin" ? "Administrator" : "Mahasiswa");
  const identitas = dataUser?.username || dataUser?.nim || "-";
  const email = dataUser?.email_npm || dataUser?.email || "-";
  const labelIdentitas = role === "mahasiswa" ? "Nomor Induk Mahasiswa (NIM)" : role === "dosen" ? "Nomor Induk Pegawai (NIP)" : "Username";

  function getInitials(name) {
    if (!name) return "SB";
    const clean = name.replace(/^(dr\.|ir\.|prof\.)\s+/i, "").replace(/,\s*.*$/, "");
    const parts = clean.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (clean.slice(0, 2) || "SB").toUpperCase();
  }

  const dashboardPath =
    role === "dosen"
      ? "/dashboard-dosen"
      : role === "admin"
      ? "/dashboard-admin"
      : "/dashboard-mahasiswa";

  return (
    <main
      style={{
        flex: 1,
        padding: "40px 48px",
        boxSizing: "border-box",
        maxWidth: "1000px",
      }}
    >
      {/* Header Judul */}
      <header style={{ marginBottom: "32px" }}>
        <h1 style={{ margin: "0 0 8px 0", fontSize: "32px", color: "#153b36", fontWeight: "800" }}>
          Profil Pengguna
        </h1>
        <p style={{ margin: 0, color: "#55635e", fontSize: "16px" }}>
          Rincian identitas akun dan hak akses Anda dalam ruang bimbingan SABAR.
        </p>
      </header>

          {/* Kartu Profil Utama */}
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #e7eeeb",
              padding: "36px",
              boxShadow: "0 3px 14px rgba(0, 0, 0, 0.035)",
              marginBottom: "28px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "24px",
                borderBottom: "1px solid #edf2ef",
                paddingBottom: "28px",
                marginBottom: "28px",
              }}
            >
              <div
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "50%",
                  backgroundColor: "#1b382b",
                  color: "#c4f036",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "26px",
                  fontWeight: "800",
                  boxShadow: "0 4px 12px rgba(27, 56, 43, 0.2)",
                  flexShrink: 0,
                }}
              >
                {getInitials(nama)}
              </div>
              <div>
                <h2 style={{ margin: "0 0 6px 0", fontSize: "24px", color: "#153b36", fontWeight: "800" }}>
                  {nama}
                </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: "12px",
                      fontWeight: "700",
                      padding: "4px 12px",
                      borderRadius: "12px",
                      backgroundColor: "#e8f5e9",
                      color: "#1b382b",
                      letterSpacing: "0.5px",
                    }}
                  >
                    {role.toUpperCase()}
                  </span>
                  <span style={{ fontSize: "14px", color: "#6b7d76", fontWeight: "500" }}>
                    ID #{dataUser?.id_pengguna || "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Grid Informasi Identitas */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "24px",
              }}
            >
              <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                  {labelIdentitas}
                </div>
                <div style={{ fontSize: "16px", fontWeight: "700", color: "#153b36" }}>
                  {identitas}
                </div>
              </div>

              <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                  Alamat Email
                </div>
                <div style={{ fontSize: "16px", fontWeight: "700", color: "#153b36" }}>
                  {email}
                </div>
              </div>

              <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                  Status Akun
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#2e7d32" }}></span>
                  <span style={{ fontSize: "16px", fontWeight: "700", color: "#2e7d32" }}>
                    Aktif
                  </span>
                </div>
              </div>

              <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                  Peran &amp; Hak Akses
                </div>
                <div style={{ fontSize: "16px", fontWeight: "700", color: "#153b36" }}>
                  {role === "dosen"
                    ? "Dosen Pembimbing Akademik"
                    : role === "admin"
                    ? "Administrator Sistem"
                    : "Mahasiswa Bimbingan"}
                </div>
              </div>

              {role === "mahasiswa" && (
                <>
                  <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                    <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                      Dosen Pembimbing 1
                    </div>
                    <div style={{ fontSize: "16px", fontWeight: "700", color: dataUser?.pembimbing_1 ? "#153b36" : "#94a3b8" }}>
                      {dataUser?.pembimbing_1?.nama || "Belum ditetapkan"}
                    </div>
                  </div>

                  <div style={{ padding: "16px", backgroundColor: "#fbfdfc", borderRadius: "10px", border: "1px solid #edf2ef" }}>
                    <div style={{ fontSize: "12px", fontWeight: "700", color: "#6b7d76", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                      Dosen Pembimbing 2
                    </div>
                    <div style={{ fontSize: "16px", fontWeight: "700", color: dataUser?.pembimbing_2 ? "#153b36" : "#94a3b8" }}>
                      {dataUser?.pembimbing_2?.nama || "Belum ditetapkan"}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Aksi Cepat */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                marginTop: "32px",
                paddingTop: "24px",
                borderTop: "1px solid #edf2ef",
              }}
            >
              <button
                type="button"
                onClick={() => onNavigate && onNavigate(dashboardPath)}
                style={{
                  padding: "12px 24px",
                  borderRadius: "10px",
                  backgroundColor: "#1b382b",
                  color: "#ffffff",
                  border: "none",
                  fontWeight: "700",
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "background-color 0.15s ease",
                }}
              >
                Kembali ke Beranda
              </button>

              <button
                type="button"
                onClick={onLogout}
                style={{
                  padding: "12px 24px",
                  borderRadius: "10px",
                  backgroundColor: "transparent",
                  color: "#d32f2f",
                  border: "1px solid rgba(211, 47, 47, 0.4)",
                  fontWeight: "700",
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "background-color 0.15s ease",
                }}
              >
                Keluar dari Akun
              </button>
            </div>
          </div>
    </main>
  );
};
