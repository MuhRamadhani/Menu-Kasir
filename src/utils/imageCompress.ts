/**
 * Compresses and center-crops an uploaded image file to a crisp 320x320 data URI
 * suitable for fast loading and PostgreSQL storage.
 */
export function compressMenuImage(file: File, maxSize: number = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas tidak didukung browser'));
            return;
          }

          // Center-crop square
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.fillStyle = '#F0F8F1';
          ctx.fillRect(0, 0, maxSize, maxSize);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);

          // Try webp first, fallback to jpeg
          let dataUrl = canvas.toDataURL('image/webp', 0.82);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Clean default green drink cup SVG data URI when user creates a menu without uploading an image.
 */
export const DEFAULT_MENU_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="18" fill="#EAF5EC"/><path d="M40 40h40l-5 50a6 6 0 0 1-6 5H51a6 6 0 0 1-6-5l-5-50Z" fill="#FFFFFF" stroke="#178348" stroke-width="4" stroke-linejoin="round"/><path d="M36 40h48" stroke="#178348" stroke-width="4" stroke-linecap="round"/><path d="M60 40V22l12-5" stroke="#178348" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M45 58c6-3 12 3 18 0s9-3 12 0l-3 28H48l-3-28Z" fill="#20A35A" opacity="0.28"/></svg>`
  );
