
export type EncodedImage = { mimeType: string; data: string };

function isHeic(file: File): boolean {
  const type = file.type.toLowerCase();
  if (type === "image/heic" || type === "image/heif") return true;
  const name = file.name.toLowerCase();
  return name.endsWith(".heic") || name.endsWith(".heif");
}

async function convertHeicToJpeg(file: File): Promise<File> {
  const { default: heic2any } = await import("heic2any");
  const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
  const blob = Array.isArray(converted) ? converted[0] : converted;
  return new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
}

export async function toDisplayableImage(file: File): Promise<File> {
  return isHeic(file) ? await convertHeicToJpeg(file) : file;
}

async function loadResizedCanvas(file: File, maxDimension: number): Promise<HTMLCanvasElement> {
  const sourceFile = await toDisplayableImage(file);
  const objectUrl = URL.createObjectURL(sourceFile);
  let img: HTMLImageElement;
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("照片格式無法讀取"));
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("無法處理照片");
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export async function resizeImageToBase64(
  file: File,
  maxDimension = 1280,
  quality = 0.8
): Promise<EncodedImage> {
  const canvas = await loadResizedCanvas(file, maxDimension);
  const resizedDataUrl = canvas.toDataURL("image/jpeg", quality);
  const data = resizedDataUrl.split(",")[1] ?? "";

  return { mimeType: "image/jpeg", data };
}

export async function resizeImageToBlob(
  file: File,
  maxDimension = 1280,
  quality = 0.8
): Promise<Blob> {
  const canvas = await loadResizedCanvas(file, maxDimension);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("無法處理照片"));
      },
      "image/jpeg",
      quality
    );
  });
}
