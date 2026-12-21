// 이미지를 올리기 전에 브라우저에서 용도에 맞는 크기로 줄이고 가벼운 형식으로 바꿔요.
// 원본이 이미 충분히 작으면 그대로 올려요. SVG·GIF는 줄이지 않아요.
export const IMAGE_KINDS = {
  photo: { max: 1600, type: 'image/webp', fallback: 'image/jpeg', quality: 0.82 }, // 블로그 사진
  cover: { max: 1200, type: 'image/webp', fallback: 'image/jpeg', quality: 0.82 }, // 게임 커버
  logo: { max: 1000, type: 'image/webp', fallback: 'image/png', quality: 0.9 },    // 로고 (투명 배경 유지)
  icon: { max: 256, type: 'image/png', fallback: 'image/png', quality: 1 },        // 파비콘
  og: { max: 1200, type: 'image/jpeg', fallback: 'image/jpeg', quality: 0.85, opaque: true }, // 공유 미리보기
};

const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

function toBlob(canvas, type, quality) {
  return new Promise((res) => canvas.toBlob(res, type, quality));
}

export async function shrinkImage(file, kind = 'photo') {
  const k = IMAGE_KINDS[kind] || IMAGE_KINDS.photo;
  if (!file.type || /svg|gif/i.test(file.type)) return file;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, k.max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (k.opaque) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  let out = await toBlob(canvas, k.type, k.quality);
  // 일부 브라우저는 WebP를 못 만들어서 PNG로 돌려줘요. 그때는 대체 형식으로 다시 만들어요.
  if (!out || out.type !== k.type) out = await toBlob(canvas, k.fallback, k.quality);
  if (!out) return file;
  // 크기를 줄이지 않았는데 결과가 더 크면 원본을 그대로 써요.
  if (scale === 1 && out.size >= file.size) return file;
  return out;
}

export async function uploadBlob(sb, blob) {
  const ext = EXT[blob.type] || ((blob.name || '').split('.').pop() || 'jpg').toLowerCase();
  const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from('images').upload(path, blob, { cacheControl: '31536000', contentType: blob.type || undefined });
  if (error) throw error;
  return sb.storage.from('images').getPublicUrl(path).data.publicUrl;
}

export async function uploadImage(sb, file, kind = 'photo') {
  return uploadBlob(sb, await shrinkImage(file, kind));
}

// 이 사이트 저장소(images 버킷)에 있는 파일이면 버킷 안 경로를 돌려줘요.
export function storagePath(url) {
  const m = String(url || '').match(/\/storage\/v1\/object\/public\/images\/([^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}
