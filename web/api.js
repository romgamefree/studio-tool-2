async function call(method, url, body, raw) {
  let r;
  try { r = await fetch('/api' + url, { method, headers: body && !raw ? { 'Content-Type': 'application/json' } : undefined, body: raw ? body : body && JSON.stringify(body) }); }
  catch { throw new Error('Mất kết nối với máy chủ. Kiểm tra cửa sổ dòng lệnh đang chạy "npm start".'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Lỗi ${r.status}`), { status: r.status, setup: j.setup });
  return j;
}
const q = o => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')).toString();

export const api = {
  meta: () => call('GET', '/meta'),
  projects: () => call('GET', '/projects'),
  create: (name, template, type) => call('POST', '/projects', { name, template, type }),
  project: id => call('GET', `/projects/${id}`),
  save: (id, p) => call('PUT', `/projects/${id}`, p),
  duplicate: id => call('POST', `/projects/${id}/duplicate`, {}),
  remove: id => call('DELETE', `/projects/${id}`),
  upload: (id, kind, blob, o = {}) => call('POST', `/projects/${id}/assets?${q({ kind, ...o })}`, blob, true),
  tts: (voice, lines) => call('POST', '/tts', { voice, lines }),
  source: id => call('GET', `/sources/${id}`),
  setSource: (id, o) => call('PUT', `/sources/${id}`, o),
  clearSource: (id, o = {}) => call('DELETE', `/sources/${id}?${q(o)}`),
  deploySource: id => call('POST', `/sources/${id}/deploy`, {}),
  render: (id, o) => call('POST', `/projects/${id}/render`, o),
  job: id => call('GET', `/jobs/${id}`),
  activeJob: () => call('GET', '/jobs/active'),
  cancel: id => call('POST', `/jobs/${id}/cancel`, {}),
  outputs: id => call('GET', `/projects/${id}/outputs`),
  thumbnail: id => call('POST', `/projects/${id}/thumbnail`, {}),
  reveal: id => call('POST', `/projects/${id}/reveal`, {}),
  wallSound: (howto, rounds, look) => call('POST', '/wall/sound', { howto, rounds, look }),
};

export const assetUrl = (id, a) => a?.emoji ? '/api/emoji/'+a.file : (a?.file ? `/files/p/${id}/assets/${a.file}` : null);
export const backgroundUrl = (p, file) => (p.media.background ? `/files/p/${p.id}/assets/${p.media.background.dir}/${file}` : `/files/defaults/background/${file}`);

/** Straightens, shrinks and re-encodes a picture; notes whether it is a cut-out with a clear background. */
export async function prepareImage(file) {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error(`Không đọc được ảnh "${file.name}".`); });
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
  const clear = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].filter(([a, b]) => x.getImageData(a, b, 1, 1).data[3] < 30).length, cutout = clear >= 3;
  if (!cutout) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
  const blob = await new Promise(r => c.toBlob(r, cutout ? 'image/png' : 'image/jpeg', .92));
  return { blob, cutout };
}
export const uploadImage = async (id, kind, file) => { const { blob, cutout } = await prepareImage(file); return api.upload(id, kind, blob, { name: file.name, cutout: cutout ? 1 : undefined }); };
