// پس‌زمینه اختصاصی: تنها محل مدیریت آن (ذخیره در IndexedDB)
(function () {
  const layer = document.getElementById('bgLayer');
  const input = document.getElementById('settingBgFile');
  let legacy = '';
  try { legacy = JSON.parse(localStorage.getItem('hamyar_settings_v1') || '{}').bgImage || ''; } catch {}

  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('my_hamyar_bg_db', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  async function store(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const tx = d.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  }
  const show = (url) => { layer.style.backgroundImage = url ? `url("${url}")` : ''; };

  const shrink = (file) => new Promise((ok, no) => {
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(src);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(src); no(new Error('bad image')); };
    img.src = src;
  });

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const url = await shrink(file);
      show(url);
      await store('readwrite', (s) => s.put(url, 'custom_bg'));
    } catch { alert('این تصویر قابل استفاده یا ذخیره نبود. عکس JPG یا PNG امتحان کنید.'); }
    input.value = '';
  });
  document.getElementById('resetBgBtn').addEventListener('click', async () => {
    show('');
    await store('readwrite', (s) => s.delete('custom_bg'));
  });

  store('readonly', (s) => s.get('custom_bg')).then(async (url) => {
    if (!url && legacy) { url = legacy; await store('readwrite', (s) => s.put(url, 'custom_bg')); }
    if (url) show(url);
  }).catch(() => show(legacy));
})();
