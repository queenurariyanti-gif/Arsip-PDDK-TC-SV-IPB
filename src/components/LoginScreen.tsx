import { LogOut } from 'lucide-react';

export function LoginScreen({
  userEmail,
  unauthorized,
  busy,
  error,
  onSignIn,
  onSignOut,
}: {
  userEmail?: string | null;
  unauthorized: boolean;
  busy: boolean;
  error: string;
  onSignIn: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FAF8FC] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#E5DDF0] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#6D28D9] tracking-wide">Arsip Pendikab</p>
            <h1 className="mt-5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#231932] text-balance leading-[1.15]">
              Pusat Arsip Departemen Pendidikan &amp; Pengabdian
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#6E6084] leading-relaxed max-w-lg">
              Satu ruang kerja terpadu untuk direktori pengurus, evaluasi program kerja, persuratan, template dokumen, kalender akademik &amp; departemen, presensi rapat, dan arsip periode sebelumnya.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-[#E5DDF0]">
            {unauthorized ? (
              <div className="space-y-4">
                <p className="text-sm text-[#9F1239] font-medium">
                  Akun belum terdaftar sebagai pengurus aktif.
                </p>
                <p className="text-sm text-[#6E6084] leading-relaxed">
                  Anda masuk sebagai <span className="font-mono text-[#231932]">{userEmail}</span>. Hubungi admin departemen untuk menambahkan email ini pada daftar akses pengurus di menu Pengaturan.
                </p>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F3EEF9] text-[#4A3E5D] text-sm font-medium hover:bg-[#EAE2F4] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar &amp; Ganti Akun
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSignIn}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-[#6D28D9] text-white text-sm font-medium hover:bg-[#5B21B6] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  {busy ? 'Membuka login Google...' : 'Masuk dengan Google'}
                </button>
                <p className="text-xs text-[#6E6084]">
                  Hanya pengurus terdaftar yang dapat membaca data arsip. Perubahan data dilindungi kunci PIN Mode Edit.
                </p>
                {error && <p className="text-xs text-[#BE123C]">{error}</p>}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[520px] bg-gradient-to-br from-[#F3EEF9] via-[#EAE2F4] to-[#DCD0EC] overflow-hidden">
          <img
            src="/src/assets/images/login_lavender_archive_1797666916267.jpg"
            alt="Map arsip linen bernuansa lavender lembut"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}
