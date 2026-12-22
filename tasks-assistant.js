window.HamyarTasks = (function () {
  const TASKS_KEY = 'hamyar_tasks_v1';
  const NOTES_KEY = 'hamyar_notes_v1';
  const CHAT_KEY = 'hamyar_chat_v1';

  let tasks = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
  let notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
  let chat = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]');

  if (tasks.length === 0) {
    tasks = [
      { id: Date.now() - 2, text: 'بررسی ایمیل‌ها و پیام‌های امروز', category: 'کاری', done: false },
      { id: Date.now() - 1, text: 'پیاده‌روی عصرگاهی (۳۰ دقیقه)', category: 'سلامتی', done: false }
    ];
    saveTasks();
  }

  if (chat.length === 0) {
    chat = [{
      role: 'bot',
      text: 'سلام! من همیار هستم.\nمی‌توانید بنویسید: «اضافه کن خرید نان» یا فایل متنی آپلود کنید تا کارهای داخل آن را خلاصه و ثبت کنم.'
    }];
    saveChat();
  }

  function saveTasks() { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); }
  function saveNotes() { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); }
  function saveChat() { localStorage.setItem(CHAT_KEY, JSON.stringify(chat)); }

  function addTask(text, category = 'شخصی') {
    const clean = text.trim();
    if (!clean) return false;
    tasks.unshift({ id: Date.now() + Math.random(), text: clean, category, done: false });
    saveTasks();
    renderTasks();
    renderHomePreview();
    return true;
  }

  function toggleTask(id) {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    saveTasks();
    renderTasks();
    renderHomePreview();
  }

  function deleteTask(id) {
    tasks = tasks.filter((x) => x.id !== id);
    saveTasks();
    renderTasks();
    renderHomePreview();
  }

  function renderHomePreview() {
    const el = document.getElementById('homeTasksPreview');
    if (!el) return;
    const pending = tasks.filter((t) => !t.done).slice(0, 3);
    if (pending.length === 0) {
      el.innerHTML = '<div class="empty">همه کارها انجام شده‌اند!</div>';
      return;
    }
    el.innerHTML = '';
    pending.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'item-card';
      row.innerHTML = `
        <div class="item-left">
          <input type="checkbox" ${t.done ? 'checked' : ''} style="margin-top:4px;accent-color:#0B9E96;width:18px;height:18px;" />
          <div>
            <div class="item-text">${escapeHtml(t.text)}</div>
            <span class="tag">${escapeHtml(t.category)}</span>
          </div>
        </div>
      `;
      row.querySelector('input').addEventListener('change', () => toggleTask(t.id));
      el.appendChild(row);
    });
  }

  function renderTasks() {
    const el = document.getElementById('tasksList');
    if (!el) return;
    if (tasks.length === 0) {
      el.innerHTML = '<div class="empty">هنوز کاری ثبت نشده است.</div>';
      return;
    }
    el.innerHTML = '';
    tasks.forEach((t) => {
      const row = document.createElement('div');
      row.className = `item-card ${t.done ? 'done' : ''}`;
      row.innerHTML = `
        <div class="item-left">
          <input type="checkbox" ${t.done ? 'checked' : ''} style="margin-top:4px;accent-color:#0B9E96;width:18px;height:18px;" />
          <div>
            <div class="item-text">${escapeHtml(t.text)}</div>
            <span class="tag">${escapeHtml(t.category)}</span>
          </div>
        </div>
        <button class="btn btn-ghost" style="padding:4px 8px;font-size:0.75rem;">حذف</button>
      `;
      row.querySelector('input').addEventListener('change', () => toggleTask(t.id));
      row.querySelector('button').addEventListener('click', () => deleteTask(t.id));
      el.appendChild(row);
    });
  }

  function renderNotes() {
    const el = document.getElementById('notesList');
    if (!el) return;
    if (notes.length === 0) {
      el.innerHTML = '<div class="empty">هنوز یادداشتی ثبت نشده است.</div>';
      return;
    }
    el.innerHTML = '';
    notes.forEach((n) => {
      const row = document.createElement('div');
      row.className = 'item-card';
      row.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(n.title)}</div>
          <div class="item-text" style="margin-top:4px;white-space:pre-wrap;">${escapeHtml(n.body)}</div>
          <div class="item-meta">${escapeHtml(n.date)}</div>
        </div>
        <button class="btn btn-ghost" style="padding:4px 8px;font-size:0.75rem;">حذف</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        notes = notes.filter((x) => x.id !== n.id);
        saveNotes();
        renderNotes();
      });
      el.appendChild(row);
    });
  }

  function pushChat(role, text) {
    chat.push({ role, text });
    if (chat.length > 40) chat = chat.slice(-40);
    saveChat();
    renderChat();
  }

  function renderChat() {
    const el = document.getElementById('assistantChat');
    if (!el) return;
    el.innerHTML = '';
    chat.forEach((m) => {
      const div = document.createElement('div');
      div.className = `msg ${m.role}`;
      div.textContent = m.text;
      el.appendChild(div);
    });
    el.scrollTop = el.scrollHeight;
  }

  function handleAssistantText(raw) {
    const text = raw.trim();
    if (!text) return;
    pushChat('user', text);

    const addMatch = text.match(/^(?:اضافه کن|ثبت کن|تسک جدید|کار جدید|یادم بنداز)\s*[:：]?\s*(.+)$/);
    if (addMatch) {
      addTask(addMatch[1], 'دستیار');
      pushChat('bot', `انجام شد! کار «${addMatch[1]}» به لیست کارها اضافه شد.`);
      return;
    }

    if (text.includes('خلاصه') || text.includes('لیست کار') || text.includes('چه کارهایی')) {
      summarizeTasks();
      return;
    }

    if (text.includes('سلام')) {
      pushChat('bot', 'سلام! چه کاری می‌توانم برایتان انجام دهم؟');
      return;
    }

    addTask(text, 'دستیار');
    pushChat('bot', `متن شما را به‌عنوان یک کار جدید در دسته «دستیار» ثبت کردم: «${text}»`);
  }

  function summarizeTasks() {
    const pending = tasks.filter((t) => !t.done);
    const doneCount = tasks.length - pending.length;
    if (pending.length === 0) {
      pushChat('bot', `همه کارها انجام شده‌اند! (${doneCount} کار تکمیل‌شده)`);
      return;
    }
    const lines = pending.slice(0, 8).map((t, i) => `${i + 1}. ${t.text} (${t.category})`).join('\n');
    pushChat('bot', `خلاصه کارهای مانده (${pending.length} مورد باز، ${doneCount} انجام‌شده):\n${lines}`);
  }

  function extractTasksFromFile(content, fileName) {
    const rawLines = content
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.\s[\]xX]+/, '').trim())
      .filter((l) => l.length >= 3);

    const unique = [...new Set(rawLines)].slice(0, 15);
    if (unique.length === 0) {
      pushChat('bot', `فایل «${fileName}» خوانده شد، اما مورد قابل استخراجی پیدا نشد.`);
      return;
    }
    unique.forEach((line) => addTask(line, 'فایل'));
    const preview = unique.map((u, i) => `${i + 1}. ${u}`).join('\n');
    pushChat('bot', `فایل «${fileName}» خوانده شد.\nخلاصه (${unique.length} کار اضافه شد):\n${preview}`);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function init() {
    const tabTasksBtn = document.getElementById('tabTasksBtn');
    const tabNotesBtn = document.getElementById('tabNotesBtn');
    const tasksPanel = document.getElementById('tasksPanel');
    const notesPanel = document.getElementById('notesPanel');

    tabTasksBtn.addEventListener('click', () => {
      tabTasksBtn.classList.add('active');
      tabNotesBtn.classList.remove('active');
      tasksPanel.style.display = 'flex';
      notesPanel.style.display = 'none';
    });

    tabNotesBtn.addEventListener('click', () => {
      tabNotesBtn.classList.add('active');
      tabTasksBtn.classList.remove('active');
      notesPanel.style.display = 'flex';
      tasksPanel.style.display = 'none';
    });

    document.getElementById('addTaskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('taskInput');
      const cat = document.getElementById('taskCategory').value;
      if (addTask(input.value, cat)) input.value = '';
    });

    document.getElementById('addNoteForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('noteTitle');
      const body = document.getElementById('noteBody');
      notes.unshift({
        id: Date.now(),
        title: title.value.trim(),
        body: body.value.trim(),
        date: new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())
      });
      saveNotes();
      title.value = '';
      body.value = '';
      renderNotes();
    });

    document.getElementById('assistantForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('assistantInput');
      handleAssistantText(input.value);
      input.value = '';
    });

    document.getElementById('assistantSummarizeBtn').addEventListener('click', summarizeTasks);

    document.getElementById('assistantFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => extractTasksFromFile(String(reader.result || ''), file.name);
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    renderTasks();
    renderNotes();
    renderChat();
    renderHomePreview();
  }

  return { init, renderHomePreview };
})();
