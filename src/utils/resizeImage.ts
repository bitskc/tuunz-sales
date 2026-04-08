export function resizeImage(file: File, maxDim = 1200, quality = 0.82, timeoutMs = 30000): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    let timeoutId: ReturnType<typeof setTimeout>;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      clearTimeout(timeoutId);
    };

    // Set timeout to prevent hanging
    timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error('Image processing timed out'));
    }, timeoutMs);

    img.onload = () => {
      cleanup();
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas not supported'));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Failed to convert image'))),
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Failed to load image'));
    };

    img.src = objectUrl;
  });
}
