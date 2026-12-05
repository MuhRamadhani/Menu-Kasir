import React, { useState, useRef } from 'react';
import { Plus, Pencil, Trash2, ImagePlus, X, Check, Loader2 } from 'lucide-react';
import { Product } from '../data/products.ts';
import { formatRupiah } from '../utils/parser.ts';
import { compressMenuImage, DEFAULT_MENU_IMAGE } from '../utils/imageCompress.ts';

interface MenuManagerTabProps {
  products: Product[];
  onCreateProduct: (input: { name: string; price: number; image: string }) => Promise<boolean>;
  onUpdateProduct: (id: string, input: { name: string; price: number; image: string }) => Promise<boolean>;
  onDeleteProduct: (id: string) => Promise<boolean>;
}

export const MenuManagerTab: React.FC<MenuManagerTabProps> = ({
  products,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState(DEFAULT_MENU_IMAGE);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const openAddForm = () => {
    setEditingId(null);
    setName('');
    setPrice('');
    setImage(DEFAULT_MENU_IMAGE);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingId(product.id);
    setName(product.name);
    setPrice(String(product.price));
    setImage(product.image || DEFAULT_MENU_IMAGE);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setErrorMsg(null);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setImageProcessing(true);
    try {
      const compressed = await compressMenuImage(file, 320);
      setImage(compressed);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memproses gambar');
    } finally {
      setImageProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const numericPrice = Number(price.replace(/[^0-9]/g, ''));

    if (!trimmedName) {
      setErrorMsg('Nama menu tidak boleh kosong.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Masukkan harga menu yang valid (contoh: 8000).');
      return;
    }

    setSaving(true);
    try {
      const ok = editingId
        ? await onUpdateProduct(editingId, {
            name: trimmedName,
            price: numericPrice,
            image: image || DEFAULT_MENU_IMAGE,
          })
        : await onCreateProduct({
            name: trimmedName,
            price: numericPrice,
            image: image || DEFAULT_MENU_IMAGE,
          });

      if (ok) {
        setFormOpen(false);
        setEditingId(null);
      } else {
        setErrorMsg('Gagal menyimpan menu ke database. Coba lagi.');
      }
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = (product: Product) => {
    setDeleteTarget(product);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeletingId(target.id);
    try {
      const ok = await onDeleteProduct(target.id);
      if (ok) {
        setDeleteTarget(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const previewPriceNum = Number(price.replace(/[^0-9]/g, '')) || 0;

  return (
    <section className="space-y-3.5 animate-in fade-in duration-150">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2.5 pt-0.5">
        <div>
          <h2 className="text-[19px] font-[780] tracking-[-0.04em] text-[#14231A]">Kelola Menu</h2>
          <p className="mt-0.5 text-[11px] text-[#617168] leading-tight">
            Tambah, ubah harga/gambar, atau hapus menu
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[11px] bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-95 shadow-2xs cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Menu</span>
        </button>
      </div>

      {/* Summary Count */}
      <div className="px-3.5 py-2.5 border border-[#E1EAE2] rounded-[13px] bg-white flex items-center justify-between text-xs shadow-2xs">
        <span className="text-[#506158] font-medium">Total menu aktif</span>
        <strong className="text-[#084D2D] font-[800]">{products.length} menu</strong>
      </div>

      {/* Saved Menus List */}
      <div className="space-y-2">
        {products.length === 0 ? (
          <div className="p-6 text-center border border-[#E1EAE2] rounded-[16px] bg-white text-xs text-[#617168] space-y-2.5">
            <p>Belum ada menu tersimpan.</p>
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Menu Pertama</span>
            </button>
          </div>
        ) : (
          products.map((product) => {
            const isDeleting = deletingId === product.id;
            return (
              <div
                key={product.id}
                className="flex items-center gap-2.5 p-2.5 border border-[#E1EAE2] rounded-[14px] bg-white shadow-2xs"
              >
                <div className="w-12 h-12 rounded-[10px] overflow-hidden bg-[#F0F8F1] shrink-0 border border-[#E5EFE7]">
                  <img
                    src={product.image || DEFAULT_MENU_IMAGE}
                    alt={product.name}
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-[760] text-[#14231A] truncate">{product.name}</p>
                  <p className="text-[12px] font-[800] text-[#084D2D] mt-0.5">
                    {formatRupiah(product.price)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(product)}
                    disabled={isDeleting}
                    title={`Edit ${product.name}`}
                    aria-label={`Edit ${product.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] border border-[#D3E1D6] bg-[#F7FAF6] text-[#0C6539] hover:bg-[#E8F5EA] text-[11px] font-bold transition active:scale-95 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => requestDelete(product)}
                    disabled={isDeleting}
                    title={`Hapus ${product.name}`}
                    aria-label={`Hapus ${product.name}`}
                    className="grid place-items-center w-8 h-8 rounded-[9px] border border-[#F1DDDA] bg-[#FFF8F7] text-[#AE4A41] hover:bg-[#FDEEEC] transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Menu Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={closeForm}
        >
          <div
            className="w-full max-w-[440px] bg-white rounded-t-[24px] sm:rounded-[20px] border border-[#E1EAE2] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 py-3.5 border-b border-[#E1EAE2] flex items-center justify-between bg-[#F7FAF6]">
              <div>
                <h3 className="text-sm font-bold text-[#14231A]">
                  {editingId ? 'Edit Menu' : 'Tambah Menu Baru'}
                </h3>
                <p className="text-[11px] text-[#617168]">
                  {editingId ? 'Ubah nama, harga, atau gambar menu' : 'Menu baru akan langsung tersimpan'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition cursor-pointer"
                aria-label="Tutup form menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
              {/* Image Picker */}
              <div className="flex items-center gap-3.5 p-3 rounded-xl border border-[#E1EAE2] bg-[#F7FAF6]">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-[#D3E1D6] shrink-0 relative">
                  <img
                    src={image || DEFAULT_MENU_IMAGE}
                    alt="Preview menu"
                    className="w-full h-full object-cover object-center"
                  />
                  {imageProcessing && (
                    <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 text-[#178348] animate-spin" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs font-bold text-[#14231A]">Gambar Menu</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={imageProcessing}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#178348] text-[#0C6539] hover:bg-[#E8F5EA] text-[11px] font-bold transition cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{editingId ? 'Ganti Gambar' : 'Pilih Gambar'}</span>
                    </button>

                    {image !== DEFAULT_MENU_IMAGE && (
                      <button
                        type="button"
                        onClick={() => setImage(DEFAULT_MENU_IMAGE)}
                        className="px-2 py-1.5 rounded-lg bg-white border border-[#E1EAE2] text-[#617168] hover:text-[#AE4A41] text-[11px] font-semibold transition cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Menu Name */}
              <div>
                <label className="block text-xs font-bold text-[#14231A] mb-1">
                  Nama Menu
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Es Kelapa Muda"
                  maxLength={60}
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D3E1D6] bg-white text-sm font-medium text-[#14231A] focus:outline-none focus:border-[#178348] focus:ring-2 focus:ring-[#178348]/15"
                />
              </div>

              {/* Menu Price */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#14231A]">
                    Harga (Rp)
                  </label>
                  {previewPriceNum > 0 && (
                    <span className="text-[11px] font-bold text-[#178348]">
                      {formatRupiah(previewPriceNum)}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Contoh: 8000"
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D3E1D6] bg-white text-sm font-bold text-[#14231A] focus:outline-none focus:border-[#178348] focus:ring-2 focus:ring-[#178348]/15"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-[#AE4A41] bg-[#FFF8F7] border border-[#F1DDDA] rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-[#D3E1D6] bg-white text-[#506158] text-xs font-bold hover:bg-[#F7FAF6] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || imageProcessing}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-98 shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingId ? 'Simpan Perubahan' : 'Simpan Menu'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => {
            if (!deletingId) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-menu-title"
            className="w-full max-w-[400px] bg-white rounded-t-[24px] sm:rounded-[20px] border border-[#E1EAE2] shadow-2xl p-5 space-y-4 animate-in slide-in-from-bottom-4 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="grid w-10 h-10 shrink-0 place-items-center rounded-xl bg-[#FFF8F7] border border-[#F1DDDA] text-[#AE4A41]">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="delete-menu-title" className="text-sm font-bold text-[#14231A]">
                  Hapus Menu?
                </h3>
                <p className="mt-1 text-xs text-[#617168] leading-relaxed">
                  Menu <strong className="text-[#14231A]">&ldquo;{deleteTarget.name}&rdquo;</strong> ({formatRupiah(deleteTarget.price)}) akan dihapus permanen dari daftar menu.
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(deletingId)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#D3E1D6] bg-white text-[#506158] text-xs font-bold hover:bg-[#F7FAF6] transition cursor-pointer disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={Boolean(deletingId)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#AE4A41] text-white text-xs font-bold hover:bg-[#933A32] transition active:scale-98 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {deletingId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
