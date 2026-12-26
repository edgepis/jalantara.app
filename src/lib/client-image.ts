"use client";

import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from "@/lib/report-rules";

const COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024;
const MAX_DIMENSION_PX = 1920;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("File gambar tidak dapat dibaca. Pilih foto JPG, PNG, atau WebP yang valid."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function prepareImageForUpload(file: File): Promise<File> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Format foto harus JPG, PNG, atau WebP.");
  }

  if (file.size <= 0) {
    throw new Error("File foto kosong. Pilih foto yang valid.");
  }

  if (file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file;
  }

  if (typeof document === "undefined") {
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("Ukuran foto maksimal 5 MB.");
    }
    return file;
  }

  const image = await loadImageElement(file);
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(image.naturalWidth, image.naturalHeight, 1));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("Ukuran foto maksimal 5 MB.");
    }
    return file;
  }

  ctx.drawImage(image, 0, 0, width, height);

  const targetMime = file.type === "image/webp" ? "image/webp" : "image/jpeg";
  const qualities = [0.82, 0.72, 0.6];

  for (const quality of qualities) {
    const blob = await canvasToBlob(canvas, targetMime, quality);
    if (blob && blob.size > 0 && blob.size <= MAX_IMAGE_SIZE_BYTES) {
      const baseName = file.name.replace(/\.[^.]+$/, "") || "foto";
      const ext = targetMime === "image/webp" ? "webp" : "jpg";
      return new File([blob], `${baseName}.${ext}`, {
        type: targetMime,
        lastModified: Date.now(),
      });
    }
  }

  if (file.size <= MAX_IMAGE_SIZE_BYTES) {
    return file;
  }

  throw new Error("Ukuran foto melebihi 5 MB meski sudah dikompres. Pilih foto dengan resolusi lebih kecil.");
}
