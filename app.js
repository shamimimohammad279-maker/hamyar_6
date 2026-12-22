(function () {
  const SETTINGS_KEY = 'hamyar_settings_v1';
  const BOOKMARKS_KEY = 'hamyar_bookmarks_v1';
  const EVENTS_KEY = 'hamyar_events_v1';

  const DEFAULT_BOOKMARKS = [
    { id: 1, title: 'گوگل', url: 'https://www.google.com' },
    { id: 2, title: 'یوتیوب', url: 'https://www.youtube.com' },
    { id: 3, title: 'ترجمه', url: 'https://translate.google.com' },
    { id: 4, title: 'ویکی‌پدیا', url: 'https://fa.wikipedia.org' },
    { id: 5, title: 'دیجی‌کالا', url: 'https://www.digikala.com' },
    { id: 6, title: 'آپارات', url: 'https://www.aparat.com' }
  ];

  let settings = Object.assign(
    { userName: '', city: 'تهران,35.6892,51.3890', theme: 'dark', bgImage: '' },
    JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
  );
  let bookmarks = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || 'null') || DEFAULT_BOOKMARKS;
  let events = JSON.parse(localStorage.getItem(EVENTS_KEY) || '{}');

  delete settings.bgImage; // پس‌زمینه در bg.js مدیریت می‌شود
  function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
  function saveBookmarks() { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks)); }
  function saveEvents() { localStorage.setItem(EVENTS_KEY, JSON.stringify(events)); }

  function getFavicon(url) {
    try {
      const host = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
    } catch {
      return './icon-192.png';
    }
  }

  function goToPage(name) {
    document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    const target = document.getElementById(`page-${name}`);
    const navBtn = document.querySelector(`.nav-btn[data-page="${name}"]`);
    if (target) target.classList.add('active');
    if (navBtn) navBtn.classList.add('active');
  }

  function applyAppearance() {
    document.body.classList.toggle('theme-light', settings.theme === 'light');
    const greeting = document.getElementById('greetingText');
    greeting.textContent = settings.userName ? `سلام، ${settings.userName}! روز خوبی داشته باشی` : 'روز خوبی داشته باشی';
  }

  function renderTodayDates() {
    const now = new Date();
    const shamsi = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);
    const greg = new Intl.DateTimeFormat('fa-IR', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);
    const hijri = new Intl.DateTimeFormat('fa-IR-u-ca-islamic', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);

    document.getElementById('homeShamsiDate').textContent = shamsi;
    document.getElementById('homeSubDates').textContent = `${greg}  |  ${hijri}`;
  }

  async function loadWeather() {
    const [cityName, lat, lon] = settings.city.split(',');
    document.getElementById('weatherCity').textContent = cityName;
    document.getElementById('prayerCityLabel').textContent = cityName;
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
      const data = await res.json();
      const cw = data.current_weather;
      document.getElementById('weatherTemp').textContent = `${Math.round(cw.temperature)}°C`;
      document.getElementById('weatherDesc').textContent = weatherCodeToFa(cw.weathercode);
      document.getElementById('weatherExtra').textContent = `باد: ${cw.windspeed} km/h`;
    } catch {
      document.getElementById('weatherDesc').textContent = 'عدم دسترسی آنلاین به هواشناسی';
    }
  }

  function weatherCodeToFa(code) {
    if (code === 0) return 'آسمان صاف';
    if (code <= 3) return 'نیمه‌ابری';
    if (code <= 48) return 'مه‌آلود';
    if (code <= 67) return 'بارانی';
    if (code <= 77) return 'برفی';
    return 'بارانی / طوفانی';
  }

  async function loadPrayerTimes() {
    const [, lat, lon] = settings.city.split(',');
    const grid = document.getElementById('prayerGrid');
    grid.innerHTML = '<div class="empty" style="grid-column:span 3;">در حال دریافت...</div>';
    try {
      const res = await fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=7`);
      const data = await res.json();
      const t = data.data.timings;
      const items = [
        ['اذان صبح', t.Fajr],
        ['طلوع آفتاب', t.Sunrise],
        ['اذان ظهر', t.Dhuhr],
        ['عصر', t.Asr],
        ['اذان مغرب', t.Maghrib],
        ['عشا', t.Isha]
      ];
      grid.innerHTML = items
        .map(([k, v]) => `<div class="prayer-cell"><small>${k}</small><strong>${v}</strong></div>`)
        .join('');
    } catch {
      grid.innerHTML = '<div class="empty" style="grid-column:span 3;">عدم دسترسی به اینترنت برای اوقات شرعی</div>';
    }
  }

  function renderBookmarks() {
    const grid = document.getElementById('bookmarksGrid');
    const preview = document.getElementById('homeBookmarksPreview');
    document.getElementById('bmCount').textContent = bookmarks.length;

    grid.innerHTML = '';
    preview.innerHTML = '';

    bookmarks.forEach((bm) => {
      const card = document.createElement('a');
      card.className = 'bm-item';
      card.href = bm.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.innerHTML = `
        <button type="button" class="bm-del" title="حذف">×</button>
        <img src="${getFavicon(bm.url)}" alt="${bm.title}" loading="lazy" onerror="this.src='./icon-192.png'" />
        <span>${bm.title}</span>
      `;
      card.querySelector('.bm-del').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        bookmarks = bookmarks.filter((x) => x.id !== bm.id);
        saveBookmarks();
        renderBookmarks();
      });
      grid.appendChild(card);
    });

    bookmarks.slice(0, 4).forEach((bm) => {
      const card = document.createElement('a');
      card.className = 'bm-item';
      card.href = bm.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.innerHTML = `
        <img src="${getFavicon(bm.url)}" alt="${bm.title}" loading="lazy" onerror="this.src='./icon-192.png'" />
        <span>${bm.title}</span>
      `;
      preview.appendChild(card);
    });
  }

  let viewDate = new Date();
  let selectedKey = dateToKey(new Date());
  window.addEventListener('hamyar:events', () => {
    events = JSON.parse(localStorage.getItem(EVENTS_KEY) || '{}');
    renderCalendar();
    renderEvents();
  });

  function dateToKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function renderCalendar() {
    const weekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
    document.getElementById('calWeekdays').innerHTML = weekdays.map((w) => `<div class="cal-head">${w}</div>`).join('');

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    document.getElementById('calMonthTitle').textContent = new Intl.DateTimeFormat('fa-IR', {
      month: 'long', year: 'numeric'
    }).format(viewDate);

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 1) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = dateToKey(new Date());

    const grid = document.getElementById('calDaysGrid');
    grid.innerHTML = '';

    for (let i = 0; i < startOffset; i++) {
      grid.appendChild(document.createElement('div'));
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const key = dateToKey(d);
      const cell = document.createElement('div');
      cell.className = 'cal-day';
      if (key === todayKey) cell.classList.add('today');
      if (key === selectedKey) cell.classList.add('selected');
      if (events[key] && events[key].length > 0) cell.classList.add('has-event');
      cell.textContent = new Intl.NumberFormat('fa-IR').format(day);
      cell.addEventListener('click', () => {
        selectedKey = key;
        renderCalendar();
        renderEvents();
      });
      grid.appendChild(cell);
    }
  }

  function renderEvents() {
    const [y, m, d] = selectedKey.split('-').map(Number);
    const labelDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(new Date(y, m - 1, d));
    document.getElementById('selectedDateLabel').textContent = labelDate;

    const list = document.getElementById('eventsList');
    const dayEvents = events[selectedKey] || [];
    if (dayEvents.length === 0) {
      list.innerHTML = '<div class="empty">رویدادی برای این روز ثبت نشده است.</div>';
      return;
    }
    list.innerHTML = '';
    dayEvents.forEach((ev, idx) => {
      const row = document.createElement('div');
      row.className = 'item-card';
      row.innerHTML = `<span class="item-text"></span><button class="btn btn-ghost" style="padding:4px 8px;font-size:0.75rem;">حذف</button>`;
      row.querySelector('.item-text').textContent = ev;
      row.querySelector('button').addEventListener('click', () => {
        events[selectedKey].splice(idx, 1);
        saveEvents();
        renderEvents();
        renderCalendar();
      });
      list.appendChild(row);
    });
  }

  function init() {
    applyAppearance();
    renderTodayDates();
    renderBookmarks();
    renderCalendar();
    renderEvents();
    loadWeather();
    loadPrayerTimes();
    window.HamyarTasks.init();

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => goToPage(btn.dataset.page));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => goToPage(btn.dataset.goto));
    });

    document.getElementById('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('searchInput').value.trim();
      const engine = document.getElementById('searchEngine').value;
      if (q) window.open(engine + encodeURIComponent(q), '_blank', 'noopener');
    });

    document.getElementById('addBookmarkForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('bmTitle').value.trim();
      let url = document.getElementById('bmUrl').value.trim();
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      bookmarks.push({ id: Date.now(), title, url });
      saveBookmarks();
      renderBookmarks();
      e.target.reset();
    });

    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      renderCalendar();
    });
    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
      renderCalendar();
    });
    document.getElementById('addEventForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('eventInput').value.trim();
      if (!val) return;
      if (!events[selectedKey]) events[selectedKey] = [];
      events[selectedKey].push(val);
      saveEvents();
      document.getElementById('eventInput').value = '';
      renderEvents();
      renderCalendar();
    });

    document.getElementById('refreshWeatherBtn').addEventListener('click', loadWeather);

    const modal = document.getElementById('settingsModal');
    document.getElementById('openSettingsBtn').addEventListener('click', () => {
      document.getElementById('settingUserName').value = settings.userName;
      document.getElementById('settingCity').value = settings.city;
      document.getElementById('settingTheme').value = settings.theme;
      modal.classList.add('open');
    });
    document.getElementById('closeSettingsBtn').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      settings.userName = document.getElementById('settingUserName').value.trim();
      settings.city = document.getElementById('settingCity').value;
      settings.theme = document.getElementById('settingTheme').value;
      saveSettings();
      applyAppearance();
      loadWeather();
      loadPrayerTimes();
      modal.classList.remove('open');
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', () => {
      if (confirm('آیا مطمئن هستید که همه کارها، یادداشت‌ها، رویدادها و تنظیمات پاک شوند؟')) {
        localStorage.clear();
        location.reload();
      }
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
