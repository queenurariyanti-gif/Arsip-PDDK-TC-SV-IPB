import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, errorMessage: '' };

  public static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'Terjadi kendala tak terduga.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          message = 'Kuota harian database sedang penuh. Kuota akan diperbarui kembali besok.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          message = 'Akses ditolak oleh aturan keamanan database. Pastikan akun Anda terdaftar sebagai pengurus aktif.';
        } else {
          message = `Gagal memproses data (${parsed.operationType || 'akses'}): ${parsed.error}`;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, errorMessage: message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI Error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DDF0] rounded-xl p-8 text-center">
            <h1 className="text-xl font-semibold text-[#231932]">Ada kendala saat memuat halaman</h1>
            <p className="mt-3 text-sm text-[#6E6084] leading-relaxed">{this.state.errorMessage}</p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-medium hover:bg-[#5B21B6] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Muat Ulang
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('arsip_pendikab_tc_sv_ipb_v1');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4CBE4] text-[#4C3F63] text-sm font-medium hover:bg-[#F5F1FA] transition-colors cursor-pointer"
              >
                Reset Cache Browser
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
