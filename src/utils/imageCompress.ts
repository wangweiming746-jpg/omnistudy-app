export interface CompressedImageResult {
  dataUrl: string;
  originalKB: number;
  compressedKB: number;
  width: number;
  height: number;
}

export function compressImageToDataUrl(
  file: File,
  maxDimension = 1200,
  quality = 0.78
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('請選擇有效的圖片檔案'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('圖片讀取失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片解碼失敗'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('無法建立 Canvas 壓縮環境'));
          return;
        }

        // Fill white background for transparent PNGs converted to JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64Length = dataUrl.split(',')[1]?.length ?? 0;
        const compressedBytes = Math.round((base64Length * 3) / 4);

        resolve({
          dataUrl,
          originalKB: Math.max(1, Math.round(file.size / 1024)),
          compressedKB: Math.max(1, Math.round(compressedBytes / 1024)),
          width,
          height,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
