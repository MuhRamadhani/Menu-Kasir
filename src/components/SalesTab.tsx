import React, { useState } from 'react';
import { LayoutList, LayoutGrid } from 'lucide-react';
import { PRODUCTS as DEFAULT_PRODUCTS, Product } from '../data/products.ts';
import { SaleEntry } from '../types.ts';
import { formatRupiah } from '../utils/parser.ts';

export const getLocalDateString = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

interface SalesTabProps {
  products: Product[];
  entries: SaleEntry[];
  onAddEntry: (productId: string, date: string) => void;
  onDeleteEntry: (entryId: string) => void;
  selectedDate: string;
  onDateChange: (date: string) => void;
}

export const SalesTab: React.FC<SalesTabProps> = ({
  products,
  entries,
  onAddEntry,
  onDeleteEntry,
  selectedDate,
  onDateChange,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const findProduct = (id: string): Product | undefined =>
    products.find((p) => p.id === id) || DEFAULT_PRODUCTS.find((p) => p.id === id);

  const dayEntries = entries
    .filter((x) => x.date === selectedDate)
    .sort((a, b) => b.created - a.created);

  const revenue = dayEntries.reduce((sum, item) => {
    const prod = findProduct(item.product);
    return sum + (prod ? prod.price : 0);
  }, 0);

  const handleProductClick = (product: Product) => {
    const today = getLocalDateString();
    if (selectedDate !== today) {
      if (!confirm(`Tanggal yang dipilih bukan hari ini. Tetap catat penjualan pada ${selectedDate}?`)) {
        return;
      }
    }
    onAddEntry(product.id, selectedDate);
  };

  const handleSubtractProduct = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    // Find the latest entry for this product on selectedDate
    const latestEntry = dayEntries.find((x) => x.product === product.id);
    if (!latestEntry) return;
    onDeleteEntry(latestEntry.id);
  };

  const handleDelete = (entry: SaleEntry) => {
    const prod = findProduct(entry.product);
    const prodName = prod ? prod.name : 'item';
    if (!confirm(`Hapus 1 penjualan ${prodName}?`)) return;
    onDeleteEntry(entry.id);
  };

  return (
    <section className="space-y-3.5 animate-in fade-in duration-150">
      {/* Sales Head with Date Picker */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div>
          <h2 className="text-[19px] font-[780] tracking-[-0.04em] text-[#14231A]">List Penjualan</h2>
          <p className="mt-0.5 text-[11px] text-[#617168] leading-tight">
            Catat penjualan cukup ketuk menu
          </p>
        </div>
        <input
          type="date"
          aria-label="Pilih tanggal penjualan"
          value={selectedDate}
          onChange={(e) => onDateChange(e.target.value)}
          className="max-w-[145px] border border-[#D3E1D6] rounded-[10px] py-1.5 px-2 bg-white text-[#14231A] text-xs font-semibold focus:outline-emerald-600 shadow-2xs"
        />
      </div>

      {/* Compact Sales Summary Cards */}
      <div className="grid grid-cols-[1.2fr_1fr] gap-2">
        <div className="p-3 border border-[#178348] rounded-[14px] bg-[#178348] text-white shadow-xs">
          <span className="block text-[10.5px] text-[#E0F5E6] font-medium leading-tight">Total omzet</span>
          <strong className="block mt-1 text-[22px] sm:text-[25px] font-[800] tracking-[-0.05em] leading-tight whitespace-nowrap">
            {formatRupiah(revenue)}
          </strong>
        </div>

        <div className="p-3 border border-[#E1EAE2] rounded-[14px] bg-white shadow-xs">
          <span className="block text-[10.5px] text-[#617168] font-medium leading-tight">Produk terjual</span>
          <strong className="block mt-1 text-[22px] sm:text-[25px] font-[800] tracking-[-0.05em] text-[#14231A] leading-tight whitespace-nowrap">
            {dayEntries.length} cup
          </strong>
        </div>
      </div>

      {/* Section: Menu Selection (Compact Layout with [-] and [+] Controls) */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-[750] tracking-[-0.035em] text-[#14231A]">Pilih menu</h3>
            <p className="text-[10.5px] text-[#617168] leading-tight">
              Ketuk untuk +1 · gunakan tombol − jika salah ketuk
            </p>
          </div>

          {/* View Mode Toggle: List vs Grid */}
          <div className="flex items-center gap-0.5 bg-[#EAF1EA] p-0.5 rounded-[9px] border border-[#D3E1D6]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Tampilan Daftar Ringkas"
              aria-label="Tampilan Daftar Ringkas"
              className={`p-1.5 rounded-[7px] transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#084D2D] shadow-2xs font-bold'
                  : 'text-[#617168] hover:text-[#14231A]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Tampilan Grid Mini"
              aria-label="Tampilan Grid Mini"
              className={`p-1.5 rounded-[7px] transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#084D2D] shadow-2xs font-bold'
                  : 'text-[#617168] hover:text-[#14231A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* View Mode 1: Compact List View */}
        {products.length === 0 ? (
          <div className="my-2.5 p-4 border border-[#E1EAE2] rounded-[14px] bg-white text-center text-xs text-[#617168]">
            Belum ada menu. Tambahkan menu terlebih dahulu di tab <strong>Menu</strong>.
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-1.5 my-2.5">
            {products.map((product) => {
              const soldCount = dayEntries.filter((x) => x.product === product.id).length;
              return (
                <div
                  key={product.id}
                  onClick={() => handleProductClick(product)}
                  className="w-full flex items-center gap-2.5 p-2 px-2.5 border border-[#E1EAE2] rounded-[13px] bg-white text-[#14231A] text-left cursor-pointer transition active:scale-[0.985] hover:border-[#178348] hover:bg-[#F9FCF9] shadow-2xs group select-none"
                >
                  {/* Compact Product Thumbnail */}
                  <div className="w-11 h-11 rounded-[9px] overflow-hidden bg-[#F0F8F1] shrink-0 border border-[#E5EFE7]">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition duration-150"
                    />
                  </div>

                  {/* Product Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-[750] text-[#14231A] truncate">
                        {product.name}
                      </span>
                      {soldCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-md bg-[#E8F5EA] text-[#0C6539] text-[10px] font-[800] border border-[#D3E8D8] whitespace-nowrap">
                          {soldCount} terjual
                        </span>
                      )}
                    </div>
                    <span className="text-[12px] font-[800] text-[#084D2D]">
                      {formatRupiah(product.price)}
                    </span>
                  </div>

                  {/* Stepper Controls: [-] and [+1] */}
                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {soldCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => handleSubtractProduct(e, product)}
                        aria-label={`Kurangi 1 ${product.name}`}
                        title={`Kurangi 1 ${product.name}`}
                        className="grid place-items-center w-7 h-7 rounded-[8px] border border-[#F1DDDA] bg-[#FFF8F7] text-[#AE4A41] text-[16px] font-bold hover:bg-[#FDEEEC] active:scale-90 transition cursor-pointer shadow-2xs"
                      >
                        −
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleProductClick(product)}
                      aria-label={`Tambah 1 penjualan ${product.name}`}
                      title={`Tambah 1 ${product.name}`}
                      className="grid place-items-center w-7 h-7 rounded-[8px] bg-[#178348] text-white text-[13px] font-[800] shadow-2xs group-hover:bg-[#0C6539] hover:bg-[#0C6539] active:scale-90 transition cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* View Mode 2: Compact Mini Grid */
          <div className="grid grid-cols-2 gap-2 my-2.5">
            {products.map((product) => {
              const soldCount = dayEntries.filter((x) => x.product === product.id).length;
              return (
                <div
                  key={product.id}
                  onClick={() => handleProductClick(product)}
                  className="relative flex items-center gap-2 p-1.5 border border-[#E1EAE2] rounded-[12px] bg-white text-[#14231A] text-left cursor-pointer transition active:scale-[0.97] hover:border-[#178348] shadow-2xs group select-none"
                >
                  <div className="w-10 h-10 rounded-[8px] overflow-hidden bg-[#F0F8F1] shrink-0 border border-[#E5EFE7]">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition duration-150"
                    />
                  </div>
                  <div className="flex-1 min-w-0 pr-0.5">
                    <p className="text-[11px] font-[750] leading-tight text-[#14231A] truncate">
                      {product.name}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="text-[11px] font-[800] text-[#084D2D]">
                        {formatRupiah(product.price)}
                      </span>
                      {soldCount > 0 && (
                        <span className="px-1 py-0.2 rounded bg-[#178348] text-white text-[9px] font-[800]">
                          {soldCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {soldCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => handleSubtractProduct(e, product)}
                        title={`Kurangi 1 ${product.name}`}
                        aria-label={`Kurangi 1 ${product.name}`}
                        className="grid place-items-center w-6 h-6 rounded-[7px] border border-[#F1DDDA] bg-[#FFF8F7] text-[#AE4A41] text-sm font-bold active:scale-90 transition cursor-pointer"
                      >
                        −
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleProductClick(product)}
                      title={`Tambah 1 ${product.name}`}
                      aria-label={`Tambah 1 ${product.name}`}
                      className="grid place-items-center w-6 h-6 rounded-[7px] bg-[#E8F5EA] text-[#0C6539] text-sm font-bold hover:bg-[#178348] hover:text-white active:scale-90 transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section: Ringkasan per menu */}
      <div className="pt-2">
        <h3 className="text-[17px] font-[750] tracking-[-0.035em] text-[#14231A]">Ringkasan per menu</h3>
        <div className="flex flex-col gap-1 mt-2.5 mb-5 divide-y divide-[#E1EAE2]">
          {products.map((product) => {
            const qty = dayEntries.filter((x) => x.product === product.id).length;
            const subtotal = qty * product.price;
            return (
              <div key={product.id} className="flex justify-between items-center gap-3 py-2 text-xs">
                <span className="text-[#506158] font-medium">{product.name}</span>
                <strong className="text-[#084D2D] font-bold">
                  {qty} × {formatRupiah(product.price)} = {formatRupiah(subtotal)}
                </strong>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section: Riwayat penjualan */}
      <div className="pt-1">
        <h3 className="text-[17px] font-[750] tracking-[-0.035em] text-[#14231A]">Riwayat penjualan</h3>
        <p className="mt-1 text-[11px] text-[#617168] leading-relaxed">
          Terbaru di atas · ketuk × untuk menghapus catatan yang keliru.
        </p>

        <ol className="mt-3 p-0 list-none border border-[#E1EAE2] rounded-[17px] bg-white overflow-hidden shadow-2xs divide-y divide-[#E1EAE2]">
          {dayEntries.length === 0 ? (
            <li className="p-6 text-center text-[#617168] text-xs leading-relaxed">
              Belum ada penjualan pada tanggal ini. Ketuk gambar menu untuk mulai mencatat.
            </li>
          ) : (
            dayEntries.map((entry) => {
              const product = findProduct(entry.product);
              const prodName = product ? product.name : 'Menu dihapus';
              const prodPrice = product ? product.price : 0;
              return (
                <li key={entry.id} className="flex items-center gap-2.5 p-3 hover:bg-[#F7FAF6] transition">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-[750] text-[#14231A] m-0 truncate">{prodName}</p>
                    <p className="text-[11px] text-[#617168] m-0 mt-0.5">{entry.time} · 1 cup</p>
                  </div>
                  <span className="text-xs font-[760] text-[#084D2D] whitespace-nowrap">
                    {formatRupiah(prodPrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry)}
                    aria-label={`Hapus penjualan ${prodName} pukul ${entry.time}`}
                    className="w-[29px] h-[29px] shrink-0 border border-[#F1DDDA] rounded-[9px] bg-[#FFF8F7] text-[#AE4A41] hover:bg-[#FDEEEC] transition cursor-pointer text-base font-bold flex items-center justify-center active:scale-95"
                  >
                    ×
                  </button>
                </li>
              );
            })
          )}
        </ol>
      </div>
    </section>
  );
};
