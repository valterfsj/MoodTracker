const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const MOODS = [
  { score: 7, key: 'great', label: 'Great' },
  { score: 6, key: 'good', label: 'Good' },
  { score: 5, key: 'above_average', label: 'Above average' },
  { score: 4, key: 'average', label: 'Average' },
  { score: 3, key: 'below_average', label: 'Below average' },
  { score: 2, key: 'bad', label: 'Bad' },
  { score: 1, key: 'awful', label: 'Awful' },
];

const MOOD_BY_SCORE = new Map(MOODS.map((m) => [m.score, m]));

const state = {
  tab: 'today',
  user: null,
  authMode: 'login',
  selectedDate: toLocalDateStr(new Date()),
  selectedScore: 4,
  selectedYear: new Date().getFullYear(),
  yearView: 'month',
  weekAnchor: toLocalDateStr(new Date()),
  entriesByDate: new Map(),
  loading: true,
  error: null,
};

const els = {
  loading: document.getElementById('app-state-loading'),
  error: document.getElementById('app-state-error'),
  errorMsg: document.getElementById('error-message'),
  retryBtn: document.getElementById('retry-btn'),
  auth: document.getElementById('app-state-auth'),
  authHeading: document.getElementById('auth-heading'),
  authSubtitle: document.getElementById('auth-subtitle'),
  authModeLogin: document.getElementById('auth-mode-login'),
  authModeRegister: document.getElementById('auth-mode-register'),
  authForm: document.getElementById('auth-form'),
  authUsername: document.getElementById('auth-username'),
  authPassword: document.getElementById('auth-password'),
  authSubmit: document.getElementById('auth-submit'),
  authStatus: document.getElementById('auth-status'),
  userBar: document.getElementById('user-bar'),
  userName: document.getElementById('user-name'),
  logoutBtn: document.getElementById('logout-btn'),
  navTabs: document.querySelector('.tabs[role="tablist"]'),
  content: document.getElementById('app-content'),
  tabs: [...document.querySelectorAll('.tab[data-tab]')],
  panels: {
    today: document.getElementById('panel-today'),
    weekly: document.getElementById('panel-weekly'),
    year: document.getElementById('panel-year'),
  },
  entryHeading: document.getElementById('entry-heading'),
  entrySubtitle: document.getElementById('entry-subtitle'),
  datePicker: document.getElementById('date-picker'),
  datePrev: document.getElementById('date-prev'),
  dateNext: document.getElementById('date-next'),
  dateToday: document.getElementById('date-today'),
  form: document.getElementById('entry-form'),
  todayEditorSlot: document.getElementById('today-editor-slot'),
  yearEditorSlot: document.getElementById('year-editor-slot'),
  moodPicker: document.getElementById('mood-picker'),
  moodGroupLabel: document.getElementById('mood-group-label'),
  noteInput: document.getElementById('note-input'),
  noteMeta: document.getElementById('note-meta'),
  promptBtns: [...document.querySelectorAll('[data-prompt]')],
  detectedTags: document.getElementById('detected-tags'),
  saveBtn: document.getElementById('save-btn'),
  deleteBtn: document.getElementById('delete-btn'),
  confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
  cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
  saveStatus: document.getElementById('save-status'),
  weekHeading: document.getElementById('week-heading'),
  weekRange: document.getElementById('week-range'),
  weekPrev: document.getElementById('week-prev'),
  weekCurrent: document.getElementById('week-current'),
  weekNext: document.getElementById('week-next'),
  weeklyEmpty: document.getElementById('weekly-empty'),
  weeklyLogCta: document.getElementById('weekly-log-cta'),
  weeklyFull: document.getElementById('weekly-full'),
  statAvg: document.getElementById('stat-avg'),
  statAvgSub: document.getElementById('stat-avg-sub'),
  statCount: document.getElementById('stat-count'),
  statBest: document.getElementById('stat-best'),
  statBestDay: document.getElementById('stat-best-day'),
  statLow: document.getElementById('stat-low'),
  statLowDay: document.getElementById('stat-low-day'),
  weekDelta: document.getElementById('week-delta'),
  weekBars: document.getElementById('week-bars'),
  weekTags: document.getElementById('week-tags'),
  weekNotes: document.getElementById('week-notes'),
  yearHeading: document.getElementById('year-heading'),
  yearSummary: document.getElementById('year-summary'),
  yearLabel: document.getElementById('year-label'),
  yearPrev: document.getElementById('year-prev'),
  yearNext: document.getElementById('year-next'),
  yearEmpty: document.getElementById('year-empty'),
  yearEmptyTitle: document.getElementById('year-empty-title'),
  yearLogCta: document.getElementById('year-log-cta'),
  yearPixels: document.getElementById('year-pixels'),
  yearWeeksWrap: document.getElementById('year-weeks-wrap'),
  yearWeeks: document.getElementById('year-weeks'),
  yearViewMonth: document.getElementById('year-view-month'),
  yearViewWeek: document.getElementById('year-view-week'),
  yearLegend: document.getElementById('year-legend'),
  tooltip: document.getElementById('pile-tooltip'),
};

function toLocalDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseUTC(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`);
}

function addDays(dateStr, delta) {
  const d = parseUTC(dateStr);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function mondayOfWeek(dateStr) {
  const d = parseUTC(dateStr);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}

function isoWeekInfo(dateStr) {
  const d = parseUTC(dateStr);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return { isoYear: d.getUTCFullYear(), isoWeek: week };
}

function daysInMonth(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function formatShortDate(dateStr) {
  const d = parseUTC(dateStr);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatLongDate(dateStr) {
  const d = parseUTC(dateStr);
  const wd = DAY_NAMES[(d.getUTCDay() || 7) - 1];
  return `${wd}, ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function moodLabel(score) {
  return MOOD_BY_SCORE.get(Math.max(1, Math.min(7, Math.round(score))))?.label || 'Average';
}

function extractTags(note) {
  const matches = note.match(/#[\p{L}\p{N}_-]+/gu) || [];
  return [...new Set(matches.map((t) => t.slice(1).toLowerCase()))];
}

function countWords(note) {
  const t = note.trim();
  return t ? t.split(/\s+/).length : 0;
}

function syncUrl() {
  const params = new URLSearchParams();
  params.set('tab', state.tab);
  if (state.tab === 'today') params.set('date', state.selectedDate);
  if (state.tab === 'weekly') params.set('week', mondayOfWeek(state.weekAnchor));
  if (state.tab === 'year') {
    params.set('year', String(state.selectedYear));
    params.set('view', state.yearView);
  }
  history.replaceState(null, '', `?${params.toString()}`);
}

function readUrl() {
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');
  if (tab === 'today' || tab === 'weekly' || tab === 'year') state.tab = tab;
  const date = params.get('date');
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) state.selectedDate = date;
  const week = params.get('week');
  if (week && /^\d{4}-\d{2}-\d{2}$/.test(week)) state.weekAnchor = week;
  const year = Number(params.get('year'));
  if (Number.isInteger(year) && year >= 2000 && year <= 2100) state.selectedYear = year;
  const view = params.get('view');
  if (view === 'month' || view === 'week') state.yearView = view;
}

function buildStaticUI() {
  els.moodPicker.replaceChildren();
  for (const mood of MOODS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mood-option';
    btn.setAttribute('role', 'radio');
    btn.dataset.score = String(mood.score);
    btn.setAttribute('aria-checked', String(mood.score === state.selectedScore));

    const swatch = document.createElement('span');
    swatch.className = `mood-option__swatch mood-swatch--${mood.score}`;
    swatch.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = mood.label;

    btn.append(swatch, label);
    btn.addEventListener('click', () => updateScoreUI(mood.score));
    els.moodPicker.appendChild(btn);
  }

  els.yearLegend.replaceChildren();
  for (const mood of MOODS) {
    const li = document.createElement('li');
    li.className = 'pixel-legend__item';

    const swatch = document.createElement('span');
    swatch.className = 'pixel-legend__swatch';
    swatch.dataset.mood = String(mood.score);
    swatch.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = mood.label;

    li.append(swatch, label);
    els.yearLegend.appendChild(li);
  }
}

function setAppView() {
  const authed = Boolean(state.user);
  els.loading.hidden = !state.loading;
  els.error.hidden = state.loading || !state.error;
  els.auth.hidden = state.loading || Boolean(state.error) || authed;
  els.content.hidden = state.loading || Boolean(state.error) || !authed;
  els.userBar.hidden = !authed;
  els.navTabs.hidden = !authed;
  if (authed) els.userName.textContent = state.user.username;
  if (state.error) els.errorMsg.textContent = state.error;
}

function setAuthMode(mode) {
  state.authMode = mode;
  const isLogin = mode === 'login';
  els.authModeLogin.setAttribute('aria-pressed', String(isLogin));
  els.authModeRegister.setAttribute('aria-pressed', String(!isLogin));
  els.authHeading.textContent = isLogin ? 'Sign in to Daypile' : 'Create your account';
  els.authSubtitle.textContent = isLogin
    ? 'Your mood entries and notes stay private to your account.'
    : 'Pick a username and password (at least 6 characters).';
  els.authPassword.autocomplete = isLogin ? 'current-password' : 'new-password';
  els.authSubmit.textContent = isLogin ? 'Sign in' : 'Create account';
  els.authStatus.textContent = '';
  els.authStatus.dataset.kind = '';
}

function switchTab(tab, opts = {}) {
  const safeTab = els.panels[tab] ? tab : 'today';
  state.tab = safeTab;
  for (const btn of els.tabs) {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === safeTab));
  }
  for (const [key, panel] of Object.entries(els.panels)) {
    panel.hidden = key !== safeTab;
  }
  if (safeTab === 'year') {
    els.yearEditorSlot.appendChild(els.form);
  } else if (safeTab === 'today') {
    els.todayEditorSlot.appendChild(els.form);
  }
  if (opts.render !== false) renderActiveTab();
  syncUrl();
}

function updateScoreUI(score) {
  state.selectedScore = score;
  for (const btn of els.moodPicker.querySelectorAll('.mood-option')) {
    btn.setAttribute('aria-checked', String(Number(btn.dataset.score) === score));
  }
}

function updateNoteMeta() {
  const text = els.noteInput.value;
  const words = countWords(text);
  els.noteMeta.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  const tags = extractTags(text);
  els.detectedTags.replaceChildren();
  for (const tag of tags) {
    const el = document.createElement('span');
    el.className = 'tag';
    el.textContent = `#${tag}`;
    els.detectedTags.appendChild(el);
  }
}

function hideDeleteConfirm() {
  els.confirmDeleteBtn.hidden = true;
  els.cancelDeleteBtn.hidden = true;
  els.deleteBtn.hidden = !state.entriesByDate.has(state.selectedDate);
}

function renderComposer() {
  const today = toLocalDateStr(new Date());
  const existing = state.entriesByDate.get(state.selectedDate);
  els.datePicker.value = state.selectedDate;
  els.entryHeading.textContent = state.selectedDate === today ? 'Log today' : formatLongDate(state.selectedDate);
  els.moodGroupLabel.textContent = state.tab === 'year' ? formatLongDate(state.selectedDate) : 'How did you feel this day?';
  els.entrySubtitle.textContent = existing
    ? `Saved entry updated ${new Date(existing.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.`
    : 'Pick how the day felt and write freely so future stats can read the context.';
  updateScoreUI(existing ? existing.score : 4);
  els.noteInput.value = existing ? existing.note : '';
  updateNoteMeta();
  els.saveBtn.textContent = existing ? 'Update entry' : 'Save entry';
  els.saveStatus.textContent = '';
  els.saveStatus.dataset.kind = '';
  hideDeleteConfirm();
}

function weekDates(mondayStr) {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayStr, i));
}

function renderWeekly() {
  const monday = mondayOfWeek(state.weekAnchor);
  const dates = weekDates(monday);
  const sunday = dates[6];
  const { isoYear, isoWeek } = isoWeekInfo(monday);

  els.weekHeading.textContent = `Week ${isoWeek}, ${isoYear}`;
  els.weekRange.textContent = `${formatShortDate(monday)} to ${formatShortDate(sunday)}`;

  const weekEntries = dates.map((d) => ({ date: d, entry: state.entriesByDate.get(d) || null }));
  const logged = weekEntries.filter((x) => x.entry);

  if (logged.length === 0) {
    els.weeklyEmpty.hidden = false;
    els.weeklyFull.hidden = true;
    return;
  }

  els.weeklyEmpty.hidden = true;
  els.weeklyFull.hidden = false;

  const avgRaw = logged.reduce((a, x) => a + x.entry.score, 0) / logged.length;
  const best = logged.reduce((a, b) => (b.entry.score > a.entry.score ? b : a));
  const low = logged.reduce((a, b) => (b.entry.score < a.entry.score ? b : a));

  els.statAvg.textContent = moodLabel(avgRaw);
  els.statAvgSub.textContent = `${avgRaw.toFixed(1)} / 7 average`;
  els.statCount.textContent = `${logged.length}/7`;
  els.statBest.textContent = moodLabel(best.entry.score);
  els.statBestDay.textContent = `Best: ${formatShortDate(best.date)}`;
  els.statLow.textContent = moodLabel(low.entry.score);
  els.statLowDay.textContent = `Lowest: ${formatShortDate(low.date)}`;

  const prevMonday = addDays(monday, -7);
  const prevLogged = weekDates(prevMonday).map((d) => state.entriesByDate.get(d)).filter(Boolean);
  if (prevLogged.length > 0) {
    const prevAvg = prevLogged.reduce((a, e) => a + e.score, 0) / prevLogged.length;
    const diff = avgRaw - prevAvg;
    const sign = diff > 0 ? '+' : '';
    els.weekDelta.textContent = Math.abs(diff) < 0.05
      ? `Same average as Week ${isoWeekInfo(prevMonday).isoWeek} (${moodLabel(prevAvg)}).`
      : `${sign}${diff.toFixed(1)} points vs Week ${isoWeekInfo(prevMonday).isoWeek} (${moodLabel(prevAvg)}).`;
  } else {
    els.weekDelta.textContent = '';
  }

  els.weekBars.replaceChildren();
  weekEntries.forEach(({ date, entry }, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bar-col';
    btn.setAttribute('role', 'listitem');
    btn.setAttribute('aria-label', entry ? `${formatLongDate(date)}, ${moodLabel(entry.score)}` : `${formatLongDate(date)}, unlogged`);
    btn.addEventListener('click', () => {
      state.selectedDate = date;
      switchTab('today');
    });

    const scoreEl = document.createElement('span');
    scoreEl.className = 'bar-col__score';
    scoreEl.textContent = entry ? moodLabel(entry.score).split(' ')[0] : '';

    const well = document.createElement('span');
    well.className = 'bar-col__well';
    const fill = document.createElement('span');
    fill.className = 'bar-col__fill';
    if (entry) {
      fill.style.height = `${Math.round((entry.score / 7) * 100)}%`;
      fill.dataset.mood = String(entry.score);
    } else {
      fill.style.height = '4px';
    }
    well.appendChild(fill);

    const dayEl = document.createElement('span');
    dayEl.className = 'bar-col__day';
    dayEl.textContent = DAY_NAMES[idx];

    btn.append(scoreEl, well, dayEl);
    els.weekBars.appendChild(btn);
  });

  const tagCounts = new Map();
  for (const { entry } of logged) {
    for (const tag of entry.tags || []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  els.weekTags.replaceChildren();
  if (tagCounts.size === 0) {
    const p = document.createElement('p');
    p.className = 'meta-text';
    p.textContent = 'No #tags used this week yet.';
    els.weekTags.appendChild(p);
  } else {
    const sorted = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    for (const [tag, count] of sorted) {
      const span = document.createElement('span');
      span.className = 'tag num';
      span.textContent = `#${tag} (${count})`;
      els.weekTags.appendChild(span);
    }
  }

  els.weekNotes.replaceChildren();
  for (const { date, entry } of logged) {
    const li = document.createElement('li');
    li.className = 'note-item';

    const dateBtn = document.createElement('button');
    dateBtn.type = 'button';
    dateBtn.className = 'note-item__date';
    dateBtn.textContent = formatShortDate(date);
    dateBtn.addEventListener('click', () => {
      state.selectedDate = date;
      switchTab('today');
    });

    const badge = document.createElement('span');
    badge.className = 'note-item__score';
    badge.dataset.mood = String(entry.score);
    badge.textContent = moodLabel(entry.score);

    const body = document.createElement('p');
    body.className = 'note-item__body';
    body.textContent = entry.note || 'No note written.';

    li.append(dateBtn, badge, body);
    els.weekNotes.appendChild(li);
  }
}

function showTooltip(target, text) {
  els.tooltip.textContent = text;
  els.tooltip.hidden = false;
  const rect = target.getBoundingClientRect();
  const top = rect.top - els.tooltip.offsetHeight - 8;
  const left = Math.min(window.innerWidth - els.tooltip.offsetWidth - 12, Math.max(12, rect.left + rect.width / 2 - els.tooltip.offsetWidth / 2));
  els.tooltip.style.top = `${top < 8 ? rect.bottom + 8 : top}px`;
  els.tooltip.style.left = `${left}px`;
}

function hideTooltip() {
  els.tooltip.hidden = true;
}

function createPixelCell(date, today, outside = false) {
  const entry = state.entriesByDate.get(date);
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'px-cell';
  if (outside) cell.classList.add('is-outside');
  if (date === today) cell.classList.add('is-today');
  if (date === state.selectedDate) cell.classList.add('is-selected');
  if (entry) cell.dataset.mood = String(entry.score);

  const snippet = entry?.note ? ` — ${entry.note.slice(0, 80)}${entry.note.length > 80 ? '...' : ''}` : '';
  const tip = entry ? `${formatLongDate(date)}: ${moodLabel(entry.score)}${snippet}` : `${formatLongDate(date)}: unlogged`;
  cell.setAttribute('aria-label', tip);
  cell.addEventListener('mouseenter', () => showTooltip(cell, tip));
  cell.addEventListener('focus', () => showTooltip(cell, tip));
  cell.addEventListener('mouseleave', hideTooltip);
  cell.addEventListener('blur', hideTooltip);
  cell.addEventListener('click', () => {
    hideTooltip();
    state.selectedDate = date;
    for (const el of document.querySelectorAll('.px-cell.is-selected')) {
      el.classList.remove('is-selected');
    }
    cell.classList.add('is-selected');
    renderComposer();
    syncUrl();
  });
  return cell;
}

function getYearWeeks(year) {
  const jan1 = `${year}-01-01`;
  const dec31 = `${year}-12-31`;
  let cursor = mondayOfWeek(jan1);
  const weeks = [];
  while (cursor <= dec31) {
    const days = weekDates(cursor);
    weeks.push({ monday: cursor, days, ...isoWeekInfo(cursor) });
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

function renderYearPixels() {
  const year = state.selectedYear;
  const today = toLocalDateStr(new Date());
  const yearEntries = [...state.entriesByDate.values()].filter((e) => e.date.startsWith(`${year}-`));

  els.yearViewMonth.setAttribute('aria-pressed', String(state.yearView === 'month'));
  els.yearViewWeek.setAttribute('aria-pressed', String(state.yearView === 'week'));
  els.yearPixels.hidden = state.yearView !== 'month';
  els.yearWeeksWrap.hidden = state.yearView !== 'week';

  els.yearLabel.textContent = String(year);
  els.yearHeading.textContent = `${year} year grid`;
  if (yearEntries.length === 0) {
    els.yearSummary.textContent = state.yearView === 'week'
      ? 'Every week of the year stacked Monday to Sunday'
      : 'Every day of the year in one pixel grid';
    els.yearEmpty.hidden = false;
    els.yearEmptyTitle.textContent = `Nothing logged in ${year} yet`;
  } else {
    const avg = yearEntries.reduce((a, e) => a + e.score, 0) / yearEntries.length;
    els.yearSummary.textContent = `${yearEntries.length} logged days, ${moodLabel(avg)} average`;
    els.yearEmpty.hidden = true;
  }

  if (state.yearView === 'week') {
    els.yearWeeks.replaceChildren();
    for (const w of getYearWeeks(year)) {
      const row = document.createElement('div');
      row.className = 'week-row';
      row.setAttribute('role', 'row');

      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'week-label num';
      wBtn.textContent = `W${String(w.isoWeek).padStart(2, '0')}`;
      wBtn.title = `Open Week ${w.isoWeek} stats`;
      wBtn.addEventListener('click', () => {
        state.weekAnchor = w.monday;
        switchTab('weekly');
      });
      row.appendChild(wBtn);

      for (const date of w.days) {
        row.appendChild(createPixelCell(date, today, !date.startsWith(`${year}-`)));
      }
      els.yearWeeks.appendChild(row);
    }
    return;
  }

  els.yearPixels.replaceChildren();

  const corner = document.createElement('span');
  corner.className = 'px-corner';
  corner.setAttribute('aria-hidden', 'true');
  els.yearPixels.appendChild(corner);

  for (let m = 0; m < 12; m += 1) {
    const mh = document.createElement('span');
    mh.className = 'px-month';
    mh.textContent = MONTH_INITIALS[m];
    mh.title = MONTH_NAMES[m];
    els.yearPixels.appendChild(mh);
  }

  for (let day = 1; day <= 31; day += 1) {
    const dh = document.createElement('span');
    dh.className = 'px-day num';
    dh.textContent = String(day);
    els.yearPixels.appendChild(dh);

    for (let m = 0; m < 12; m += 1) {
      if (day > daysInMonth(year, m)) {
        const blank = document.createElement('span');
        blank.className = 'px-invalid';
        blank.setAttribute('aria-hidden', 'true');
        els.yearPixels.appendChild(blank);
        continue;
      }
      const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      els.yearPixels.appendChild(createPixelCell(date, today, false));
    }
  }
}

function renderActiveTab() {
  if (state.tab === 'today') {
    renderComposer();
  } else if (state.tab === 'weekly') {
    renderWeekly();
  } else {
    renderYearPixels();
    renderComposer();
  }
}

async function loadEntries() {
  state.loading = true;
  state.error = null;
  setAppView();
  try {
    const meRes = await fetch('./api/auth/me', { cache: 'no-store' });
    if (meRes.status === 401) {
      state.user = null;
      state.entriesByDate = new Map();
      state.loading = false;
      setAppView();
      return;
    }
    if (!meRes.ok) throw new Error(`Server responded with ${meRes.status}`);
    const meData = await meRes.json();
    state.user = meData.user;

    const res = await fetch('./api/entries', { cache: 'no-store' });
    if (res.status === 401) {
      state.user = null;
      state.loading = false;
      setAppView();
      return;
    }
    if (!res.ok) throw new Error(`Server responded with ${res.status}`);
    const data = await res.json();
    state.entriesByDate = new Map((data.entries || []).map((e) => [e.date, e]));
    state.loading = false;
    setAppView();
    switchTab(state.tab);
  } catch (err) {
    state.loading = false;
    state.error = err.message || 'Unable to load entries.';
    setAppView();
  }
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const username = els.authUsername.value.trim();
  const password = els.authPassword.value;
  const endpoint = state.authMode === 'login' ? './api/auth/login' : './api/auth/register';

  els.authSubmit.disabled = true;
  els.authStatus.textContent = state.authMode === 'login' ? 'Signing in...' : 'Creating account...';
  els.authStatus.dataset.kind = '';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed.');
    els.authPassword.value = '';
    state.user = data.user;
    await loadEntries();
  } catch (err) {
    els.authStatus.textContent = err.message || 'Authentication failed.';
    els.authStatus.dataset.kind = 'error';
  } finally {
    els.authSubmit.disabled = false;
  }
}

async function handleLogout() {
  try {
    await fetch('./api/auth/logout', { method: 'POST' });
  } finally {
    state.user = null;
    state.entriesByDate = new Map();
    setAuthMode('login');
    setAppView();
  }
}

async function saveEntry(event) {
  event.preventDefault();
  const date = state.selectedDate;
  const score = state.selectedScore;
  const note = els.noteInput.value;

  els.saveBtn.disabled = true;
  els.saveStatus.textContent = 'Saving...';
  els.saveStatus.dataset.kind = '';

  try {
    const res = await fetch(`./api/entries/${encodeURIComponent(date)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score, note }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Save failed (${res.status})`);
    state.entriesByDate.set(date, data.entry);
    els.saveBtn.textContent = 'Update entry';
    els.saveStatus.textContent = 'Saved.';
    els.saveStatus.dataset.kind = 'success';
    hideDeleteConfirm();
    els.entrySubtitle.textContent = `Saved entry updated ${new Date(data.entry.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.`;
    if (state.tab === 'year') renderYearPixels();
  } catch (err) {
    els.saveStatus.textContent = err.message || 'Could not save entry.';
    els.saveStatus.dataset.kind = 'error';
  } finally {
    els.saveBtn.disabled = false;
  }
}

async function deleteEntry() {
  const date = state.selectedDate;
  els.confirmDeleteBtn.disabled = true;
  try {
    const res = await fetch(`./api/entries/${encodeURIComponent(date)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`Delete failed (${res.status})`);
    state.entriesByDate.delete(date);
    renderComposer();
    if (state.tab === 'year') renderYearPixels();
    els.saveStatus.textContent = 'Deleted.';
    els.saveStatus.dataset.kind = 'success';
  } catch (err) {
    els.saveStatus.textContent = err.message || 'Could not delete entry.';
    els.saveStatus.dataset.kind = 'error';
    hideDeleteConfirm();
  } finally {
    els.confirmDeleteBtn.disabled = false;
  }
}

// Wire events
for (const btn of els.tabs) {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
}
els.retryBtn.addEventListener('click', loadEntries);
els.authModeLogin.addEventListener('click', () => setAuthMode('login'));
els.authModeRegister.addEventListener('click', () => setAuthMode('register'));
els.authForm.addEventListener('submit', handleAuthSubmit);
els.logoutBtn.addEventListener('click', handleLogout);

els.datePrev.addEventListener('click', () => {
  state.selectedDate = addDays(state.selectedDate, -1);
  renderComposer();
  syncUrl();
});
els.dateNext.addEventListener('click', () => {
  state.selectedDate = addDays(state.selectedDate, 1);
  renderComposer();
  syncUrl();
});
els.dateToday.addEventListener('click', () => {
  state.selectedDate = toLocalDateStr(new Date());
  renderComposer();
  syncUrl();
});
els.datePicker.addEventListener('change', () => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(els.datePicker.value)) {
    state.selectedDate = els.datePicker.value;
    renderComposer();
    syncUrl();
  }
});

els.noteInput.addEventListener('input', updateNoteMeta);

for (const btn of els.promptBtns) {
  btn.addEventListener('click', () => {
    const prompt = btn.dataset.prompt;
    const current = els.noteInput.value;
    const prefix = current.length === 0 || current.endsWith('\n') ? '' : '\n';
    els.noteInput.value = `${current}${prefix}${prompt}`;
    els.noteInput.focus();
    updateNoteMeta();
  });
}

els.form.addEventListener('submit', saveEntry);
els.deleteBtn.addEventListener('click', () => {
  els.deleteBtn.hidden = true;
  els.confirmDeleteBtn.hidden = false;
  els.cancelDeleteBtn.hidden = false;
});
els.cancelDeleteBtn.addEventListener('click', hideDeleteConfirm);
els.confirmDeleteBtn.addEventListener('click', deleteEntry);

els.weekPrev.addEventListener('click', () => {
  state.weekAnchor = addDays(mondayOfWeek(state.weekAnchor), -7);
  renderWeekly();
  syncUrl();
});
els.weekCurrent.addEventListener('click', () => {
  state.weekAnchor = toLocalDateStr(new Date());
  renderWeekly();
  syncUrl();
});
els.weekNext.addEventListener('click', () => {
  state.weekAnchor = addDays(mondayOfWeek(state.weekAnchor), 7);
  renderWeekly();
  syncUrl();
});
els.weeklyLogCta.addEventListener('click', () => {
  state.selectedDate = mondayOfWeek(state.weekAnchor);
  switchTab('today');
});

els.yearPrev.addEventListener('click', () => {
  state.selectedYear -= 1;
  renderYearPixels();
  syncUrl();
});
els.yearViewMonth.addEventListener('click', () => {
  state.yearView = 'month';
  renderYearPixels();
  syncUrl();
});
els.yearViewWeek.addEventListener('click', () => {
  state.yearView = 'week';
  renderYearPixels();
  syncUrl();
});
els.yearNext.addEventListener('click', () => {
  state.selectedYear += 1;
  renderYearPixels();
  syncUrl();
});
els.yearLogCta.addEventListener('click', () => {
  state.selectedDate = toLocalDateStr(new Date());
  switchTab('today');
});

buildStaticUI();
readUrl();
loadEntries();
