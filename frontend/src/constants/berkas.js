// Batas Ukuran & Format Berkas Revisi (Mitigasi Konflik Ukuran 10 MB vs 20 MB)
export const BERKAS_CONFIG = {
  // 20 MB batas maksimum sistem sesuai SRS
  MAX_SYSTEM_LIMIT_BYTES: 20 * 1024 * 1024,
  // 10 MB batas rekomendasi antarmuka / Project Plan
  RECOMMENDED_LIMIT_BYTES: 10 * 1024 * 1024,
  // Format ekstensi yang diizinkan
  ALLOWED_EXTENSIONS: ['pdf', 'doc', 'docx'],
  // MIME types yang diizinkan
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
};

// Fungsi format ukuran bytes ke KB/MB
export const formatUkuranBerkas = (bytes) => {
  if (!bytes || Number.isNaN(Number(bytes))) return '-';
  const b = Number(bytes);
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
};
