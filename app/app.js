// Черновой каркас. Данные берутся из context/*.json (при запуске через http),
// иначе используются пустые структуры: реальные факты не выдумываются.
const EMPTY = { students: [], schedule: [], payments: [], homework: [] };
const state = { role: null, tab: null, data: structuredClone(EMPTY), selectedLesson: null };

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
const ROLE_TABS = {
  tutor: ['Расписание', 'Папки учеников', 'Абонементы'],
  student: ['Расписание', 'Домашние задания', 'Доп. информация'],
  parent: ['Расписание', 'Домашние задания', 'Доп. информация', 'Абонементы']
};

async function loadContext() {
  const files = { students: 'students.json', schedule: 'schedule.json', payments: 'payments.json', homework: 'homework.json' };
  for (const [key, file] of Object.entries(files)) {
    try {
      const res = await fetch('context/' + file);
      if (res.ok) {
        const json = await res.json();
        state.data[key] = Array.isArray(json.items) ? json.items : [];
      }
    } catch (_) { /* file:// или файл ещё не заполнен — оставляем пусто */ }
  }
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

function showLogin() {
  state.role = null;
  document.getElementById('login').hidden = false;
  document.getElementById('app').hidden = true;
  document.getElementById('role-bar').hidden = true;
}

function enterRole(role) {
  state.role = role;
  state.tab = ROLE_TABS[role][0];
  document.getElementById('login').hidden = true;
  document.getElementById('app').hidden = false;
  document.getElementById('role-bar').hidden = false;
  document.getElementById('current-role').textContent = ({ tutor: 'Репетитор', student: 'Ученик', parent: 'Родитель' })[role];
  render();
}

function renderTabs() {
  const box = document.getElementById('tabs');
  box.replaceChildren();
  ROLE_TABS[state.role].forEach(name => {
    const b = el('button', '', name);
    b.type = 'button';
    b.setAttribute('aria-selected', String(state.tab === name));
    b.onclick = () => { state.tab = name; render(); };
    box.append(b);
  });
}

function renderWeekGrid(clickable) {
  const grid = el('div', 'week-grid');
  grid.append(el('div', 'head', ''));
  DAYS.forEach(d => grid.append(el('div', 'head', d)));
  HOURS.forEach(h => {
    grid.append(el('div', 'time', h));
    DAYS.forEach(() => grid.append(el('div', '', '')));
  });
  state.data.schedule.forEach(lesson => {
    const dayIndex = DAYS.indexOf(lesson.day);
    const hourIndex = HOURS.indexOf(lesson.time && lesson.time.slice(0, 5));
    if (dayIndex < 0 || hourIndex < 0) return;
    const cell = grid.children[1 + hourIndex * 8 + dayIndex];
    const card = el('div', 'lesson-card', lesson.student + (lesson.topic ? ' · ' + lesson.topic : ''));
    if (clickable) card.onclick = () => { state.selectedLesson = lesson; render(); };
    cell.append(card);
  });
  return grid;
}

function viewSchedule() {
  const wrap = el('div');
  wrap.append(el('h2', '', 'Расписание (неделя)'));
  wrap.append(renderWeekGrid(state.role === 'tutor'));

  if (state.role === 'tutor') {
    const form = el('form');
    const day = el('label', '', 'День');
    const daySel = el('select');
    DAYS.forEach(d => { const o = el('option', '', d); o.value = d; daySel.append(o); });
    day.append(daySel);
    const time = el('label', '', 'Время');
    const timeSel = el('select');
    HOURS.forEach(h => { const o = el('option', '', h); o.value = h + ':00'; timeSel.append(o); });
    time.append(timeSel);
    const student = el('label', '', 'Ученик');
    const studentIn = el('input');
    studentIn.placeholder = 'имя ученика';
    student.append(studentIn);
    const topic = el('label', '', 'Тема');
    const topicIn = el('input');
    topicIn.placeholder = 'необязательно';
    topic.append(topicIn);
    const add = el('button', '', 'Добавить урок');
    add.type = 'button';
    add.onclick = () => {
      if (!studentIn.value.trim()) return;
      state.data.schedule.push({ day: daySel.value, time: timeSel.value, student: studentIn.value.trim(), topic: topicIn.value.trim(), status: 'запланирован', link: '' });
      render();
    };
    form.append(day, time, student, topic, add);
    wrap.append(form);
    wrap.append(el('p', 'stub', 'Заглушка: уроки добавляются в память сессии, не сохраняются в файл.'));

    if (state.selectedLesson) {
      const d = el('div', 'plate lesson-detail');
      d.append(el('strong', '', state.selectedLesson.student + ' · ' + state.selectedLesson.day + ' ' + state.selectedLesson.time));
      d.append(el('div', 'muted', 'Статус: ' + (state.selectedLesson.status || 'запланирован')));
      d.append(el('div', 'muted', 'Ссылка на подключение: ' + (state.selectedLesson.link || 'не указана')));
      wrap.append(d);
    }
  }
  return wrap;
}

function viewFolders() {
  const wrap = el('div');
  wrap.append(el('h2', '', 'Папки учеников'));
  const cards = el('div', 'cards');
  if (!state.data.students.length) cards.append(el('p', 'muted', 'Список учеников пуст — заполните context/students.json.'));
  state.data.students.forEach(s => {
    const c = el('div', 'folder-card');
    c.append(el('div', 'folder-tab'));
    const body = el('div', 'folder-body');
    body.append(el('strong', '', s.name));
    body.append(el('span', '', 'Абонемент: ' + (s.subscription || 'не указан')));
    body.append(el('span', '', 'Контакт родителя: ' + (s.parentContact || 'не указан')));
    c.append(body);
    cards.append(c);
  });
  wrap.append(cards);
  wrap.append(el('p', 'stub', 'Заглушка: доп. материалы и редактирование ученика не подключены.'));
  return wrap;
}

function viewSubscriptions() {
  const wrap = el('div');
  wrap.append(el('h2', '', 'Абонементы'));
  const filter = el('div', 'tabs');
  ['все', 'оплаченные', 'неоплаченные'].forEach(f => {
    const b = el('button', '', f);
    b.onclick = () => renderSubscriptionsList(wrap, f);
    filter.append(b);
  });
  wrap.append(filter);
  renderSubscriptionsList(wrap, 'все');
  return wrap;
}

function renderSubscriptionsList(wrap, filter) {
  let list = wrap.querySelector('.subs-list');
  if (list) list.remove();
  list = el('div', 'subs-list');
  const rows = state.data.payments.filter(p => filter === 'все' || p.status === (filter === 'оплаченные' ? 'оплачено' : 'не оплачено'));
  if (!rows.length) list.append(el('div', 'plate plain', 'Платежей по фильтру нет.'));
  rows.forEach(p => {
    const plate = el('div', 'plate');
    plate.append(el('strong', '', p.student + ' · ' + (p.status || 'не указан')));
    plate.append(el('div', '', 'Уроков подтверждено: ' + (p.lessons || 0) + ' · Баланс: ' + (p.balance ?? 'не указан')));
    plate.append(el('div', 'muted', 'Чек: ' + (p.receiptUrl || 'не прикреплён')));
    if (state.role === 'tutor') {
      const confirm = el('button', '', 'Подтвердить уроки');
      confirm.onclick = () => { p.lessons = (p.lessons || 0) + 1; render(); };
      const send = el('button', '', 'Активировать рассылку уведомлений');
      send.onclick = () => { p.notify = true; render(); };
      plate.append(confirm, send);
      if (p.notify) plate.append(el('div', 'stub', 'Рассылка активирована (заглушка: бот не подключён).'));
    }
    list.append(plate);
  });
  wrap.append(list);
}

function viewHomework() {
  const wrap = el('div');
  wrap.append(el('h2', '', 'Домашние задания'));
  if (!state.data.homework.length) wrap.append(el('div', 'plate plain', 'Заданий пока нет — заполните context/homework.json.'));
  state.data.homework.forEach(h => {
    const plate = el('div', 'plate');
    const row = el('div', 'check-row');
    row.append(el('span', '', h.title + (h.due ? ' · до ' + h.due : '')));
    if (state.role === 'student') {
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = !!h.done;
      cb.onchange = () => { h.done = cb.checked; render(); };
      row.append(cb);
    } else {
      row.append(el('span', 'muted', h.done ? 'выполнено' : 'не выполнено'));
    }
    plate.append(row);
    wrap.append(plate);
  });
  return wrap;
}

function viewMaterials() {
  const wrap = el('div');
  wrap.append(el('h2', '', 'Доп. информация'));
  wrap.append(el('div', 'plate plain', 'Материалы от репетитора появятся здесь.'));
  const toggle = el('label', 'check-row');
  const cb = el('input');
  cb.type = 'checkbox';
  toggle.append(el('span', '', 'Подключить уведомления о новых занятиях'), cb);
  wrap.append(toggle);
  wrap.append(el('p', 'stub', 'Заглушка: уведомления приходят через бота, пока не подключено.'));
  return wrap;
}

function render() {
  renderTabs();
  const view = document.getElementById('view');
  view.replaceChildren();
  if (state.tab === 'Расписание') view.append(viewSchedule());
  else if (state.tab === 'Папки учеников') view.append(viewFolders());
  else if (state.tab === 'Абонементы') view.append(viewSubscriptions());
  else if (state.tab === 'Домашние задания') view.append(viewHomework());
  else view.append(viewMaterials());
}

document.querySelectorAll('[data-role]').forEach(b => b.onclick = () => enterRole(b.dataset.role));
document.getElementById('exit-role').onclick = showLogin;
loadContext().then(showLogin);
if (window.Telegram && window.Telegram.WebApp) window.Telegram.WebApp.ready();
