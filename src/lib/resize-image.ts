// Shrink to a JPEG data URL in the browser so uploads stay small
export function resizeToJpeg(file: File, maxSide: number, quality: number) {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d")!;
      // JPEG has no transparency: without this a transparent PNG turns black
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(img.src); reject(new Error("เปิดไฟล์รูปไม่ได้")); };
    img.src = URL.createObjectURL(file);
  });
}
