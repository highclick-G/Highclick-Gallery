// Shrinks a photo until it fits under maxBytes (and under maxPixels).
// Photos that are already small enough are returned untouched.
export async function fitUnder(file, maxBytes, maxPixels = 24_000_000) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const tooManyPixels = bitmap.width * bitmap.height > maxPixels;
  if (file.size <= maxBytes && !tooManyPixels) {
    bitmap.close();
    return file;
  }

  // Start at full size (limited by maxPixels), then shrink a little more each round.
  let scale = Math.min(1, Math.sqrt(maxPixels / (bitmap.width * bitmap.height)));
  let quality = 0.92;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";

  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) {
      bitmap.close();
      return new File([blob], name, { type: "image/jpeg" });
    }
    scale *= 0.85;
    if (quality > 0.82) quality -= 0.03;
  }
  bitmap.close();
  throw new Error("This photo could not be shrunk enough to upload.");
}
