import type { AppError } from '@/types/domain'

const KNOWN_DB_ERRORS: Record<string, string> = {
  FORBIDDEN: 'Anda tidak memiliki izin untuk mengakses data ini.',
  '42501': 'Akses ditolak oleh kebijakan keamanan server (RLS).',
  PGRST116: 'Data yang diminta tidak ditemukan atau di luar cakupan farm Anda.',
  IDEMPOTENCY_CONFLICT: 'Permintaan duplikat dengan isi berbeda terdeteksi. Muat ulang halaman.',
  CYCLE_NOT_ACTIVE: 'Siklus atau kolam tidak sedang aktif pada waktu kejadian.',
  PERIOD_NOT_OPEN: 'Periode akuntansi untuk tanggal ini sudah ditutup.',
  INSUFFICIENT_STOCK: 'Stok persediaan tidak mencukupi.',
  BACKDATED_MOVEMENT: 'Transaksi mundur tanggal belum diizinkan untuk item/lokasi ini.',
  ZERO_COST_REQUIRES_APPROVED_FLOW: 'Stok bernilai nol memerlukan alur persetujuan khusus.',
  FEED_SKU_INVALID: 'SKU pakan tidak aktif atau satuan dasar bukan kg.',
  LOCATION_INVALID: 'Lokasi gudang tidak aktif atau tidak valid.',
  UNBALANCED_JOURNAL: 'Jurnal tidak seimbang dan dibatalkan otomatis.',
  POSTED_JOURNAL_IMMUTABLE: 'Jurnal yang sudah diposting tidak dapat diubah. Gunakan jurnal pembalik.',
  USER_NOT_REGISTERED: 'Email tersebut belum terdaftar. Minta pengguna untuk daftar dan verifikasi email terlebih dahulu.',
  USER_EMAIL_NOT_VERIFIED: 'Email pengguna tersebut belum diverifikasi. Minta pengguna klik tautan verifikasi di emailnya terlebih dahulu.',
  CANNOT_DEMOTE_SELF: 'Anda tidak dapat menurunkan peran atau menonaktifkan akun Anda sendiri.',
  EMAIL_NOT_VERIFIED: 'Email Anda belum diverifikasi. Klik tautan verifikasi di email terlebih dahulu.',
  INVALID_FARM_NAME: 'Nama farm harus terdiri dari 3 sampai 100 karakter.',
  FARM_LIMIT_REACHED: 'Batas maksimal 10 farm aktif per akun Owner telah tercapai.',
  OVERPAYMENT: 'Nominal pembayaran melebihi sisa tagihan.',
  '23505': 'Kode atau nilai unik sudah digunakan di farm ini.',
}

export function normalizeError(err: unknown, fallback = 'Terjadi kesalahan saat memproses permintaan.'): AppError {
  if (!err) {
    return { code: 'UNKNOWN', message: fallback }
  }

  if (typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown; details?: unknown }
    const rawCode = typeof record.code === 'string' ? record.code : ''
    const rawMessage = typeof record.message === 'string' ? record.message : ''

    if (rawCode && KNOWN_DB_ERRORS[rawCode]) {
      return { code: rawCode, message: KNOWN_DB_ERRORS[rawCode] }
    }

    for (const [key, label] of Object.entries(KNOWN_DB_ERRORS)) {
      if (rawMessage.includes(key)) {
        return { code: key, message: label }
      }
    }

    if (rawMessage.toLowerCase().includes('invalid login credentials')) {
      return { code: 'AUTH_INVALID', message: 'Email atau kata sandi tidak sesuai.' }
    }

    if (rawMessage.toLowerCase().includes('email not confirmed')) {
      return { code: 'AUTH_UNVERIFIED', message: 'Email belum diverifikasi. Periksa kotak masuk atau folder spam Anda.' }
    }

    if (rawMessage.toLowerCase().includes('user already registered')) {
      return { code: 'AUTH_EXISTS', message: 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.' }
    }

    if (rawMessage.toLowerCase().includes('failed to fetch') || rawMessage.toLowerCase().includes('network')) {
      return { code: 'NETWORK_ERROR', message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.' }
    }

    if (rawMessage) {
      return {
        code: rawCode || 'ERROR',
        message: rawMessage.length > 180 ? fallback : rawMessage,
      }
    }
  }

  if (err instanceof Error) {
    return { code: 'ERROR', message: err.message }
  }

  return { code: 'UNKNOWN', message: fallback }
}
