// ورود با گوگل و دریافت تقویم و کارها (فقط خواندنی، بدون سرور)
(function () {
  const ID_KEY = 'hamyar_google_client_id';
  const DATA_KEY = 'hamyar_gcal_v1';   // آنچه از گوگل وارد شده
  const EVENTS_KEY = 'hamyar_events_v1';
  const SCOPES = 'openid email https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/tasks.readonly';
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };

  const card = document.createElement('div');
  card.className = 'glass';
  card.innerHTML = `
    <div class="card-title"><span class="label">تقویم گوگل</span></div>
    <div id="gStatus" style="font-size:0.8rem;margin-bottom:8px;"></div>
    <div class="row-gap">
      <button type="button" class="btn btn-primary" id="gLogin">اتصال و همگام‌سازی تقویم</button>
      <button type="button" class="btn btn-ghost" id="gLogout">قطع اتصال تقویم</button>
    </div>`;
  document.getElementById('page-calendar').prepend(card);

  const $ = (id) => document.getElementById(id);
  const status = (t) => { $('gStatus').textContent = t; };

  // بخش حساب گوگل در تنظیمات
  const USER_KEY = 'hamyar_google_user';
  const DEFAULT_CLIENT_ID = ''; // Client ID خودت را یک بار اینجا بگذار
  const box = document.createElement('div');
  box.style.margin = '12px 0';
  box.innerHTML = `
    <div style="margin-bottom:6px;">حساب گوگل</div>
    <div id="gUser" style="display:flex;gap:8px;align-items:center;margin-bottom:8px;"></div>
    <div id="gButton" dir="ltr"></div>
    <button type="button" class="btn btn-ghost" id="gSignOut">خروج از حساب</button>
    <input class="field" id="gClientId" dir="ltr" placeholder="Google Client ID" style="width:100%;margin-top:8px;">`;
  const saveBtn = document.getElementById('saveSettingsBtn');
  saveBtn.parentNode.insertBefore(box, saveBtn);
  $id('gClientId').value = DEFAULT_CLIENT_ID || localStorage.getItem(ID_KEY) || '';
  $id('gClientId').hidden = !!DEFAULT_CLIENT_ID;

  function $id(id) { return document.getElementById(id); }
  const validId = (id) => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id);

  function showUser() {
    const u = read(USER_KEY), el = $id('gUser');
    el.textContent = '';
    if (u.email) {
      const img = document.createElement('img');
      img.src = u.picture || './icon-192.png';
      img.referrerPolicy = 'no-referrer';
      img.style.cssText = 'width:36px;height:36px;border-radius:50%;';
      const text = document.createElement('span');
      text.textContent = `${u.name || ''} (${u.email})`;
      el.append(img, text);
    }
    $id('gSignOut').hidden = !u.email;
    $id('gButton').hidden = !!u.email;
  }

  function onCredential(r) {
    const part = r.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const u = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
    localStorage.setItem(USER_KEY, JSON.stringify({ name: u.name, email: u.email, picture: u.picture }));
    showUser();
  }

  function renderSignIn() {
    const id = $id('gClientId').value.trim();
    $id('gButton').textContent = '';
    if (!window.google?.accounts) return;
    if (!validId(id)) { $id('gButton').textContent = 'برای نمایش دکمه گوگل، Client ID معتبر وارد کنید.'; return; }
    localStorage.setItem(ID_KEY, id);
    google.accounts.id.initialize({ client_id: id, callback: onCredential });
    google.accounts.id.renderButton($id('gButton'), { theme: 'outline', size: 'large', text: 'signin_with', width: 260 });
  }
  $id('gClientId').addEventListener('change', renderSignIn);
  $id('gSignOut').addEventListener('click', () => {
    window.google?.accounts.id.disableAutoSelect();
    $('gLogout').click(); // اتصال تقویم هم قطع شود
    localStorage.removeItem(USER_KEY);
    showUser();
  });
  showUser();
  const saved = read(DATA_KEY);
  status(saved.email ? `آخرین همگام‌سازی: ${saved.email}، ${saved.at}` : 'هنوز وارد نشده‌اید.');

  const gsi = document.createElement('script');
  gsi.src = 'https://accounts.google.com/gsi/client';
  gsi.async = true;
  gsi.onload = renderSignIn;
  document.head.appendChild(gsi);

  // جایگزینی موارد وارد شده قبلی، بدون دست زدن به رویدادهای دستی
  function merge(next) {
    const events = read(EVENTS_KEY);
    const old = read(DATA_KEY).items || {};
    Object.keys(old).forEach((day) => {
      const list = events[day] || [];
      old[day].forEach((t) => { const i = list.indexOf(t); if (i > -1) list.splice(i, 1); });
    });
    Object.keys(next).forEach((day) => { events[day] = (events[day] || []).concat(next[day]); });
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    window.dispatchEvent(new Event('hamyar:events'));
  }

  async function getAll(url, token) {
    let items = [], page = '';
    do {
      const res = await fetch(url + (page ? `&pageToken=${page}` : ''), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      items = items.concat(data.items || []);
      page = data.nextPageToken || '';
    } while (page);
    return items;
  }

  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  async function sync(token) {
    status('در حال دریافت...');
    try {
      const from = new Date(Date.now() - 30 * 864e5), to = new Date(Date.now() + 180 * 864e5);
      const items = {};
      const add = (day, text) => (items[day] = items[day] || []).push(text);

      const events = await getAll(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&maxResults=2500&timeMin=${from.toISOString()}&timeMax=${to.toISOString()}`, token);
      events.forEach((ev) => {
        const title = ev.summary || 'بدون عنوان';
        if (ev.start.date) { // تمام‌روز؛ تاریخ پایان جزو رویداد نیست
          for (let d = new Date(ev.start.date + 'T12:00'); key(d) < ev.end.date; d.setDate(d.getDate() + 1)) add(key(d), `📅 ${title}`);
        } else {
          const s = new Date(ev.start.dateTime);
          add(key(s), `📅 ${s.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })} ${title}`);
        }
      });

      let note = '';
      try {
        const lists = await getAll('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=100', token);
        for (const l of lists) {
          const tasks = await getAll(`https://tasks.googleapis.com/tasks/v1/lists/${l.id}/tasks?maxResults=100&showCompleted=false`, token);
          tasks.filter((t) => t.due).forEach((t) => add(t.due.slice(0, 10), `✅ ${t.title}`));
        }
      } catch { note = ' (کارهای Google Tasks دریافت نشد)'; }

      const me = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${token}` } })).json();
      merge(items);
      localStorage.setItem(DATA_KEY, JSON.stringify({ items, email: me.email, at: new Date().toLocaleString('fa-IR'), token }));
      status(`${Object.values(items).flat().length.toLocaleString('fa-IR')} مورد از ${me.email} دریافت شد${note}`);
    } catch (e) {
      status(`دریافت ناموفق بود (${e.message}). فعال بودن Calendar API و اینترنت را بررسی کنید.`);
    }
  }

  $('gLogin').addEventListener('click', () => {
    const id = $id('gClientId').value.trim();
    const user = read(USER_KEY);
    if (!user.email) return status('اول از تنظیمات با گوگل وارد شوید.');
    if (!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id)) return status('Client ID درست نیست. باید با عدد شروع و با .apps.googleusercontent.com تمام شود (ایمیل یا Project ID نیست).');
    if (!window.google?.accounts) return status('سرویس گوگل بارگذاری نشد؛ اینترنت یا دسترسی به گوگل را بررسی کنید.');
    localStorage.setItem(ID_KEY, id);
    google.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: SCOPES,
      login_hint: user.email,
      callback: (r) => r.access_token ? sync(r.access_token) : status('اجازه دسترسی داده نشد.'),
      error_callback: () => status('پنجره ورود بسته یا مسدود شد.')
    }).requestAccessToken();
  });

  $('gLogout').addEventListener('click', () => {
    const t = read(DATA_KEY).token;
    if (t && window.google?.accounts) google.accounts.oauth2.revoke(t, () => {});
    merge({});
    localStorage.removeItem(DATA_KEY);
    status('اتصال قطع شد و موارد گوگل حذف شد.');
  });
})();
