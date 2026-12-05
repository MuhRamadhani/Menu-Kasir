import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F7F2] p-5">
          <div className="w-full max-w-[420px] rounded-[22px] border border-[#E1EAE2] bg-white p-6 text-center shadow-sm space-y-3">
            <div className="mx-auto grid w-12 h-12 place-items-center rounded-2xl bg-[#FFF8F7] text-[#AE4A41] border border-[#F1DDDA]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#14231A]">
              Gagal Memuat Data
            </h2>
            <p className="text-xs text-[#617168] leading-relaxed break-words">
              Terjadi kendala saat menyinkronkan data aplikasi. Silakan muat ulang halaman untuk mencoba kembali.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
