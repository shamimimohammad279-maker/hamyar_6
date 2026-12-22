(function () {
  const REMINDERS_KEY = 'hamyar_task_reminders_v1';
  const SETTINGS_KEY = 'hamyar_settings_v1';

  let reminders = JSON.parse(localStorage.getItem(REMINDERS_KEY) || '{}');
  function saveReminders() {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
  }

  function ensureToastContainer() {
    let box = document.getElementById('hamyarToastBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'hamyarToastBox';
      box.style.cssText =
        'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;width:calc(100% - 28px);max-width:440px;pointer-events:none;';
      document.body.appendChild(box);
    }
    return box;
  }

  function showTaskToast(title, body) {
    const box = ensureToastContainer();
    const el = document.createElement('div');
    el.style.cssText =
      'pointer-events:auto;background:rgba(15,23,42,0.92);color:#F8FAFC;border:1px solid rgba(11,158,150,0.7);backdrop-filter:blur(14px);border-radius:16px;padding:12px 14px;box-shadow:0 10px 28px rgba(0,0,0,0.35);font-size:0.84rem;line-height:1.5;';
    el.innerHTML = `<div style="font-weight:700;color:#5EEAD4;">${escapeHtml(title)}</div><div>${escapeHtml(body)}</div>`;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  async function notifyTask(title, body) {
    showTaskToast(title, body);
    if ('Notification' in window) {
      if (Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch {}
      }
      if (Notification.permission === 'granted') {
        const opts = { body, icon: './icon-192.png', badge: './icon-192.png', vibrate: [200, 100, 200], dir: 'rtl', lang: 'fa' };
        try {
          // کروم اندروید فقط اعلان از طریق سرویس‌ورکر را قبول می‌کند
          const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
          if (reg && reg.active) await reg.showNotification(title, opts);
          else new Notification(title, opts);
        } catch (err) { console.warn('notification failed', err); }
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function addTaskReminderControl() {
    const addTaskForm = document.getElementById('addTaskForm');
    if (!addTaskForm || document.getElementById('taskReminderTime')) return;

    const wrap = document.createElement('div');
    wrap.className = 'row-gap';
    wrap.style.alignItems = 'center';
    wrap.innerHTML = `
      <label style="font-size:0.78rem;color:var(--muted);">یادآور (دقیقه بعد):</label>
      <input type="number" id="taskReminderTime" class="field" min="1" max="1440" placeholder="مثلاً 15 (اختیاری)" style="flex:1;" />
      <button type="button" class="btn btn-ghost" id="enableNotifyBtn" style="font-size:0.76rem;">فعال‌سازی اعلان</button>
    `;
    addTaskForm.insertBefore(wrap, addTaskForm.lastElementChild);

    document.getElementById('enableNotifyBtn').addEventListener('click', async () => {
      if (!('Notification' in window)) {
        showTaskToast('اعلان', 'مرورگر شما از اعلان سیستمی پشتیبانی نمی‌کند؛ اعلان داخلی فعال است.');
        return;
      }
      const perm = await Notification.requestPermission();
      showTaskToast('وضعیت اعلان', perm === 'granted' ? 'اعلان گوشی فعال شد.' : 'فقط اعلان داخلی فعال است.');
    });

    addTaskForm.addEventListener('submit', () => {
      const taskText = (document.getElementById('taskInput')?.value || '').trim();
      const mins = parseInt(document.getElementById('taskReminderTime')?.value || '0', 10);
      if (mins > 0 && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      if (taskText) {
        notifyTask('تسک جدید ثبت شد', taskText);
        if (mins > 0) {
          const fireAt = Date.now() + mins * 60000;
          const id = 'rem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          reminders[id] = { text: taskText, fireAt };
          saveReminders();
          document.getElementById('taskReminderTime').value = '';
          showTaskToast('یادآور تنظیم شد', `تا ${mins} دقیقه دیگر یادآوری می‌شود.`);
        }
      }
    }, true);
  }

  function checkRemindersLoop() {
    const check = () => {
      const now = Date.now();
      let changed = false;
      Object.keys(reminders).forEach((id) => {
        if (reminders[id].fireAt <= now) {
          notifyTask('یادآوری تسک همیار', reminders[id].text);
          delete reminders[id];
          changed = true;
        }
      });
      if (changed) saveReminders();
    };
    check();
    setInterval(check, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  function detectCategory(text) {
    if (/خرید|نان|شیر|میوه|بازار|سوپر/.test(text)) return 'خرید';
    if (/درس|امتحان|جزوه|دانشگاه|تمرین|مطالعه/.test(text)) return 'درسی';
    if (/جلسه|پروژه|ایمیل|گزارش|تماس|کار/.test(text)) return 'کاری';
    if (/ورزش|پیاده|دکتر|دارو|آب|خواب/.test(text)) return 'سلامتی';
    return 'دستیار';
  }

  function upgradeAssistant() {
    const form = document.getElementById('assistantForm');
    const input = document.getElementById('assistantInput');
    const chat = document.getElementById('assistantChat');
    if (!form || !input || !chat || form.dataset.upgraded) return;
    form.dataset.upgraded = '1';

    const quickRow = document.createElement('div');
    quickRow.className = 'row-gap';
    quickRow.style.marginTop = '8px';
    quickRow.innerHTML = `
      <button type="button" class="btn btn-ghost" id="qExportSummaryBtn" style="font-size:0.74rem;padding:6px 10px;">کپی خلاصه</button>
      <button type="button" class="btn btn-ghost" id="qClearChatBtn" style="font-size:0.74rem;padding:6px 10px;">پاک کردن چت</button>
    `;
    form.parentElement.insertBefore(quickRow, form);

    document.getElementById('qClearChatBtn').addEventListener('click', () => {
      localStorage.removeItem('hamyar_chat_v1');
      chat.innerHTML = '';
      showTaskToast('دستیار', 'تاریخچه گفتگو پاک شد.');
    });

    document.getElementById('qExportSummaryBtn').addEventListener('click', () => {
      const tasks = JSON.parse(localStorage.getItem('hamyar_tasks_v1') || '[]');
      const openTasks = tasks.filter((t) => !t.done).map((t, i) => `${i + 1}. ${t.text} [${t.category}]`);
      const text = openTasks.length ? openTasks.join('\n') : 'همه تسک‌ها انجام شده‌اند.';
      navigator.clipboard?.writeText(text).catch(() => {});
      showTaskToast('کپی شد', 'خلاصه کارهای باز در کلیپ‌بورد کپی شد.');
    });

    form.addEventListener('submit', (e) => {
      const raw = input.value.trim();
      const doneMatch = raw.match(/^(?:انجام شد|تیک بزن|تمام شد)\s+(.+)$/);
      const findMatch = raw.match(/^(?:بگرد|جستجو کن|پیدا کن)\s+(.+)$/);
      const remindMatch = raw.match(/^یادآور\s+(\d+)\s*دقیقه\s+(.+)$/);

      if (doneMatch || findMatch || remindMatch) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const userBubble = document.createElement('div');
        userBubble.className = 'msg user';
        userBubble.textContent = raw;
        chat.appendChild(userBubble);

        const botBubble = document.createElement('div');
        botBubble.className = 'msg bot';

        if (doneMatch) {
          const key = doneMatch[1].trim();
          const tasks = JSON.parse(localStorage.getItem('hamyar_tasks_v1') || '[]');
          let hit = 0;
          tasks.forEach((t) => {
            if (!t.done && t.text.includes(key)) { t.done = true; hit++; }
          });
          localStorage.setItem('hamyar_tasks_v1', JSON.stringify(tasks));
          botBubble.textContent = hit ? `${hit} تسک مرتبط با «${key}» انجام‌شده علامت خورد.` : `تسک بازی با عبارت «${key}» پیدا نشد.`;
          window.HamyarTasks?.init?.();
        } else if (findMatch) {
          const key = findMatch[1].trim();
          const tasks = JSON.parse(localStorage.getItem('hamyar_tasks_v1') || '[]');
          const matches = tasks.filter((t) => t.text.includes(key) || t.category.includes(key));
          botBubble.textContent = matches.length
            ? matches.map((t, i) => `${i + 1}. ${t.text} (${t.done ? 'انجام‌شده' : 'باز'})`).join('\n')
            : `موردی برای «${key}» یافت نشد.`;
        } else if (remindMatch) {
          const mins = parseInt(remindMatch[1], 10);
          const text = remindMatch[2].trim();
          const tasks = JSON.parse(localStorage.getItem('hamyar_tasks_v1') || '[]');
          tasks.unshift({ id: Date.now() + Math.random(), text, category: detectCategory(text), done: false });
          localStorage.setItem('hamyar_tasks_v1', JSON.stringify(tasks));
          const id = 'rem_' + Date.now();
          reminders[id] = { text, fireAt: Date.now() + mins * 60000 };
          saveReminders();
          botBubble.textContent = `تسک «${text}» ثبت شد و تا ${mins} دقیقه دیگر اعلان می‌فرستم.`;
          notifyTask('یادآور ثبت شد', `${text} (${mins} دقیقه دیگر)`);
          window.HamyarTasks?.init?.();
        }

        chat.appendChild(botBubble);
        chat.scrollTop = chat.scrollHeight;
        input.value = '';
      }
    }, true);
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      addTaskReminderControl();
      upgradeAssistant();
      checkRemindersLoop();
    }, 120);
  });
})();


// === v3 Patch: Fix Custom Background (IndexedDB) + Note File Attachments ===
(function () {
  const BG_DB_NAME = 'my_hamyar_bg_db';
  const BG_STORE = 'kv';
  const BG_KEY = 'custom_bg';
  const NOTE_FILES_KEY = 'hamyar_note_files_v1';

  function getNoteFiles() {
    try { return JSON.parse(localStorage.getItem(NOTE_FILES_KEY) || '[]'); } catch { return []; }
  }
  function saveNoteFiles(arr) {
    localStorage.setItem(NOTE_FILES_KEY, JSON.stringify(arr));
  }

  function renderNoteFiles() {
    const box = document.getElementById('noteFilesList');
    if (!box) return;
    const files = getNoteFiles();
    if (!files.length) {
      box.innerHTML = '<div class="empty" style="padding:8px;">فایلی پیوست نشده است.</div>';
      return;
    }
    box.innerHTML = '';
    files.forEach((f) => {
      const row = document.createElement('div');
      row.className = 'item-card';
      row.style.alignItems = 'center';
      const info = document.createElement('div');
      info.style.flex = '1';
      info.innerHTML = '<div class="item-text" style="font-weight:600;">📎 ' + f.name + '</div><div class="item-meta">' + f.sizeLabel + '</div>';
      const actions = document.createElement('div');
      actions.className = 'row-gap';

      const dl = document.createElement('a');
      dl.href = f.dataUrl;
      dl.download = f.name;
      dl.className = 'btn btn-primary';
      dl.style.cssText = 'padding:4px 10px;font-size:0.74rem;text-decoration:none;';
      dl.textContent = 'دانلود';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-ghost';
      del.style.cssText = 'padding:4px 8px;font-size:0.74rem;';
      del.textContent = 'حذف';
      del.addEventListener('click', () => {
        saveNoteFiles(getNoteFiles().filter((x) => x.id !== f.id));
        renderNoteFiles();
      });

      actions.appendChild(dl);
      actions.appendChild(del);
      row.appendChild(info);
      row.appendChild(actions);
      box.appendChild(row);
    });
  }

  function initNoteAttachments() {
    const notesPanel = document.getElementById('notesPanel');
    if (!notesPanel || document.getElementById('noteFileCard')) return;

    const card = document.createElement('div');
    card.id = 'noteFileCard';
    card.className = 'glass col-gap';
    card.innerHTML = `
      <div class="card-title" style="margin-bottom:4px;">
        <span class="label">پیوست فایل به یادداشت‌ها</span>
      </div>
      <label class="btn btn-ghost" style="cursor:pointer;">
        انتخاب فایل برای پیوست (تا ۱.۵ مگابایت)
        <input type="file" id="noteFileInput" hidden />
      </label>
      <div id="noteFilesList" class="col-gap"></div>
    `;
    notesPanel.insertBefore(card, notesPanel.lastElementChild);

    document.getElementById('noteFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 1.5 * 1024 * 1024) {
        alert('حجم فایل باید کمتر از ۱.۵ مگابایت باشد.');
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const list = getNoteFiles();
        list.unshift({
          id: Date.now() + Math.random(),
          name: file.name,
          sizeLabel: (file.size / 1024).toFixed(1) + ' KB',
          dataUrl: String(reader.result || '')
        });
        try { saveNoteFiles(list); renderNoteFiles(); }
        catch { alert('حافظه مرورگر پر است.'); }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    renderNoteFiles();
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { initNoteAttachments(); }, 250);
  });
})();
