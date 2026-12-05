import React, { useState } from 'react';
import { Product } from '../data/products.ts';
import { formatRupiah } from '../utils/parser.ts';

interface CalculatorTabProps {
  products: Product[];
  onSaveToSales: (quantities: Record<string, number>) => void;
}

export const CalculatorTab: React.FC<CalculatorTabProps> = ({ products, onSaveToSales }) => {
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const totalCups = products.reduce((sum, p) => sum + (quantities[p.id] || 0), 0);
  const totalPrice = products.reduce((sum, p) => sum + (quantities[p.id] || 0) * p.price, 0);

  const increment = (productId: string) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: (prev[productId] || 0) + 1,
    }));
  };

  const decrement = (productId: string) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(0, (prev[productId] || 0) - 1),
    }));
  };

  const resetAll = () => {
    setQuantities({});
  };

  const handleSave = () => {
    if (totalCups === 0) {
      alert('Pilih menu terlebih dahulu.');
      return;
    }
    const activeQuantities = Object.fromEntries(
      products
        .filter((p) => (quantities[p.id] || 0) > 0)
        .map((p) => [p.id, quantities[p.id]])
    );
    onSaveToSales(activeQuantities);
    resetAll();
  };

  const chosenProducts = products.filter((p) => (quantities[p.id] || 0) > 0);

  return (
    <section className="space-y-3.5 animate-in fade-in duration-150">
      {/* Calculator Header */}
      <div className="pt-1">
        <h2 className="text-[20px] font-[780] tracking-[-0.04em] text-[#14231A]">Kalkulator</h2>
        <p className="mt-1 text-[11px] text-[#617168] leading-relaxed">
          Ketuk gambar menu untuk menghitung total belanja
        </p>
      </div>

      {/* Summary Total Box */}
      <div className="p-3.5 sm:p-4 border border-[#E1EAE2] rounded-[19px] bg-white shadow-xs">
        <p className="text-[11px] font-[650] text-[#617168]">Total harga</p>
        <strong className="block mt-1 text-[32px] sm:text-[38px] font-[820] tracking-[-0.065em] text-[#084D2D] leading-[1.05]">
          {formatRupiah(totalPrice)}
        </strong>
        <p className="mt-1 text-[11px] text-[#617168]">{totalCups} cup dipilih</p>
      </div>

      {/* 3-Column Product Grid */}
      <div>
        <h3 className="text-[17px] font-[750] tracking-[-0.035em] text-[#14231A]">Pilih menu</h3>
        <p className="mt-1 text-[11px] text-[#617168] leading-relaxed">
          Setiap ketukan menambah 1 cup. Ketuk beberapa kali untuk menambah jumlah.
        </p>

        <div className="grid grid-cols-3 gap-1.5 mt-2 mb-3.5">
          {products.map((product) => {
            const count = quantities[product.id] || 0;
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => increment(product.id)}
                aria-label={`Tambah ${product.name} ke kalkulator`}
                className="relative flex flex-col p-1.5 border border-[#E1EAE2] rounded-[13px] bg-white text-[#14231A] text-left cursor-pointer transition active:scale-[0.97] active:border-[#178348] shadow-2xs group select-none"
              >
                <div className="w-full h-[62px] sm:h-[70px] rounded-[8px] overflow-hidden bg-[#F0F8F1]">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover object-center group-hover:scale-104 transition duration-150"
                  />
                </div>

                {count > 0 && (
                  <span className="absolute top-2 right-2 min-w-[20px] px-1 py-0.5 rounded-[6px] bg-[#178348] text-white text-[9px] font-[800] text-center shadow-xs">
                    {count}
                  </span>
                )}

                <span className="mt-1 mx-0.5 text-[10px] font-[740] leading-[1.25] line-clamp-1 truncate">
                  {product.name}
                </span>

                <div className="flex items-center justify-between gap-1 mt-0.5 mx-0.5">
                  <span className="text-[10px] font-[800] text-[#084D2D]">
                    {formatRupiah(product.price)}
                  </span>
                  <span
                    className="grid place-items-center w-4.5 h-4.5 rounded-[5px] bg-[#E8F5EA] text-[#0C6539] text-[13px] font-bold shrink-0"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rincian Pesanan / Order Lines */}
      <div>
        <h3 className="text-[17px] font-[750] tracking-[-0.035em] text-[#14231A]">Rincian pesanan</h3>
        <ul className="mt-2.5 p-0 list-none border border-[#E1EAE2] rounded-[16px] bg-white overflow-hidden shadow-2xs divide-y divide-[#E1EAE2]">
          {chosenProducts.length === 0 ? (
            <li className="p-5 text-center text-[#617168] text-xs leading-relaxed">
              Belum ada menu dipilih. Ketuk gambar menu di atas untuk mulai menghitung.
            </li>
          ) : (
            chosenProducts.map((p) => {
              const count = quantities[p.id];
              const subtotal = count * p.price;
              return (
                <li key={p.id} className="flex items-center gap-2 p-2.5 hover:bg-[#F7FAF6] transition">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-[750] text-[#14231A] m-0 truncate">{p.name}</p>
                    <p className="text-[10px] text-[#617168] m-0 mt-0.5">
                      {count} × {formatRupiah(p.price)}
                    </p>
                  </div>

                  <strong className="text-xs font-[780] text-[#084D2D] whitespace-nowrap">
                    {formatRupiah(subtotal)}
                  </strong>

                  <div className="flex items-center gap-1.5 ml-1">
                    <button
                      type="button"
                      onClick={() => decrement(p.id)}
                      aria-label={`Kurangi ${p.name}`}
                      className="grid place-items-center w-[27px] h-[27px] border border-[#D3E1D6] rounded-[8px] bg-[#F7FAF6] text-[#0C6539] text-[17px] font-[700] hover:bg-[#E8F5EA] active:scale-95 transition cursor-pointer"
                    >
                      −
                    </button>
                    <span className="min-w-[18px] text-center text-xs font-[750] text-[#14231A]">
                      {count}
                    </span>
                    <button
                      type="button"
                      onClick={() => increment(p.id)}
                      aria-label={`Tambah ${p.name}`}
                      className="grid place-items-center w-[27px] h-[27px] border border-[#D3E1D6] rounded-[8px] bg-[#F7FAF6] text-[#0C6539] text-[17px] font-[700] hover:bg-[#E8F5EA] active:scale-95 transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* Action Buttons: Reset & Simpan */}
      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={resetAll}
          className="flex-1 min-h-[42px] border border-[#D3E1D6] rounded-[11px] bg-[#E8F5EA] text-[#084D2D] hover:bg-[#D9EFDE] text-xs font-[750] transition cursor-pointer active:scale-98"
        >
          Reset
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="flex-1 min-h-[42px] border border-[#178348] rounded-[11px] bg-[#178348] text-white hover:bg-[#0C6539] text-xs font-[750] transition cursor-pointer active:scale-98 shadow-xs"
        >
          Simpan ke Penjualan
        </button>
      </div>
    </section>
  );
};
