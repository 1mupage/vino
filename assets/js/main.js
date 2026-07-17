/* ВИНО лаунж-бар — интерактив главной страницы */
(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Шапка: залипание и скрытие при скролле вниз ── */
  const nav = $('#nav');
  let lastY = 0;

  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 40);
    nav.classList.toggle('is-hidden', y > 320 && y > lastY && !drawer.classList.contains('is-open'));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });

  /* ── Мобильная шторка ───────────────────────────── */
  const drawer = $('#drawer');
  const burger = $('#burger');

  const setDrawer = (open) => {
    drawer.classList.toggle('is-open', open);
    drawer.inert = !open;
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
  };

  burger.addEventListener('click', () => setDrawer(!drawer.classList.contains('is-open')));
  $$('a', drawer).forEach(a => a.addEventListener('click', () => setDrawer(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });

  /* ── Аккордеон «Кухня и бар» ────────────────────── */
  const rows = $$('[data-row]');

  const setRow = (row) => {
    rows.forEach(r => {
      const on = r === row;
      r.classList.toggle('is-open', on);
      $('.row__hd', r).setAttribute('aria-expanded', String(on));
    });
  };

  rows.forEach(row => {
    $('.row__hd', row).addEventListener('click', () => {
      setRow(row.classList.contains('is-open') ? null : row);
    });
  });

  /* Раскрытие по скроллу: блоки открываются по очереди, пока гость идёт по секции.
     Индекс считаем от прогресса всей ленты, а не от позиций строк — высоты строк
     меняются при раскрытии, и отсчёт от них начал бы дёргаться. */
  const rowsBox = $('#rows');

  if (rowsBox && rows.length) {
    const ENTER = 0.82;   // на какой высоте экрана лента считается «вошедшей»
    const EXTRA = 0.75;   // добавочный ход в экранах: растягивает переключение,
                          // иначе блоки перещёлкиваются от пары движений колеса

    let idx = -1;
    let rowTick = false;

    const driveRows = () => {
      rowTick = false;
      const r = rowsBox.getBoundingClientRect();

      if (r.bottom < 0 || r.top > innerHeight) return;

      const total = r.height + innerHeight * EXTRA;
      const progress = (innerHeight * ENTER - r.top) / total;
      const next = Math.max(0, Math.min(rows.length - 1, Math.floor(progress * rows.length)));

      if (progress < 0 || next === idx) return;
      idx = next;
      setRow(rows[next]);
    };

    addEventListener('scroll', () => {
      if (rowTick) return;
      rowTick = true;
      requestAnimationFrame(driveRows);
    }, { passive: true });

    driveRows();
  }

  /* ── Появление блоков при скролле ───────────────── */

  // разбиваем текст на слова, чтобы они «набирались» друг за другом
  $$('.reveal-words').forEach(el => {
    // trim: иначе отступы разметки дают пустое слово и сдвиг первой строки
    const html = el.innerHTML.trim().split(/(\s+)/).map(chunk =>
      /^\s+$/.test(chunk) ? chunk : `<span class="w">${chunk}</span>`
    ).join('');
    el.innerHTML = html;
    $$('.w', el).forEach((w, i) => { w.style.transitionDelay = `${i * 26}ms`; });
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

  $$('.reveal, .reveal-words').forEach((el, i) => {
    // лёгкая каскадность для соседних элементов одной группы
    if (el.classList.contains('reveal')) el.style.transitionDelay = `${(i % 4) * 70}ms`;
    io.observe(el);
  });

  // кадры раскрываются маской — тот же наблюдатель, но без общей задержки
  $$('.shot').forEach(el => io.observe(el));

  /* ── Параллакс кадров ───────────────────────────
     Сдвигаем картинку внутри её рамки — запас даёт scale в CSS. */
  const shots = $$('[data-par]');

  if (shots.length && !calm) {
    let ticking = false;

    const park = () => {
      const vh = innerHeight;
      shots.forEach(fig => {
        const img = $('img', fig);
        if (!img) return;
        const r = fig.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;           // за экраном — не считаем
        const mid = r.top + r.height / 2;
        const off = (mid - vh / 2) / vh;                  // -1…1 относительно центра экрана
        img.style.translate = `0 ${(off * parseFloat(fig.dataset.par) * -100).toFixed(2)}px`;
      });
      ticking = false;
    };

    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(park);
    }, { passive: true });

    addEventListener('resize', park, { passive: true });
    park();
  }

  /* ── Бегущая строка ─────────────────────────────
     Анимация уводит ленту на -50%, то есть ровно на половину её длины.
     Петля бесшовна только если половина не уже экрана — иначе в конце
     прохода появляется пустота. Поэтому набираем фразы до ширины экрана
     с запасом и лишь потом удваиваем. */
  const marq = $('#marq');

  if (marq) {
    const base = marq.innerHTML;

    const fill = () => {
      marq.innerHTML = base;
      let guard = 0;
      while (marq.scrollWidth < innerWidth * 1.2 && guard++ < 20) marq.innerHTML += base;
      marq.innerHTML += marq.innerHTML;   // вторая половина — та же самая
    };

    fill();

    // Первый замер идёт по запасному шрифту: он шире, и после подмены на Moniqa
    // лента сжимается — половина снова оказывается короче экрана. Пересчитываем.
    document.fonts?.ready.then(fill);

    // на повороте экрана половина может опять не покрыть окно
    let marqTimer;
    addEventListener('resize', () => {
      clearTimeout(marqTimer);
      marqTimer = setTimeout(fill, 250);
    }, { passive: true });
  }

  /* ── «Открыто сейчас» по времени Бердянска (UTC+3) ── */
  const OPEN_H = 11, CLOSE_H = 23;

  const berdyanskNow = () => {
    // сдвигаем текущий момент в UTC+3 независимо от часового пояса гостя
    const utcMs = Date.now() + new Date().getTimezoneOffset() * 60000;
    return new Date(utcMs + 3 * 3600000);
  };

  const paintStatus = () => {
    const now = berdyanskNow();
    const mins = now.getHours() * 60 + now.getMinutes();
    const open = mins >= OPEN_H * 60 && mins < CLOSE_H * 60;

    $$('[data-status]').forEach(el => {
      el.hidden = false;
      el.classList.toggle('is-open', open);
      el.classList.toggle('is-closed', !open);

      const txt = $('.status__txt', el);
      if (!txt) return;

      if (open) {
        const left = CLOSE_H * 60 - mins;
        txt.textContent = left <= 60 ? `Открыто · закрываемся через ${left} мин` : 'Открыто сейчас';
      } else {
        txt.textContent = mins < OPEN_H * 60 ? 'Откроемся в 11:00' : 'Закрыто · откроемся в 11:00';
      }
    });
  };

  paintStatus();
  setInterval(paintStatus, 60000);

  /* ── Видео: грузим только то, что реально видно ──
     На мобильном работает полноэкранный фон, на десктопе — вертикальный кадр.
     Второе видео не качаем вовсе.                                            */
  const mqMobile = matchMedia('(max-width: 900px)');

  const startVideo = () => {
    const active = mqMobile.matches ? $('#heroVideo') : $('#frameVideo');
    if (!active || active.dataset.on) return;
    active.dataset.on = '1';

    if (calm) return;            // при reduced-motion остаётся постер
    active.load();
    active.play().catch(() => {}); // автоплей может быть заблокирован — постер спасает
  };

  // ждём первый экран и стартуем; при смене брейкпоинта поднимаем нужное видео
  if ('requestIdleCallback' in window) requestIdleCallback(startVideo, { timeout: 1200 });
  else addEventListener('load', startVideo);
  mqMobile.addEventListener('change', startVideo);

  /* ── Разделы меню (страница menu.html) ──────────── */
  const tabsBar = $('#tabs');

  if (tabsBar) {
    const tabs = $$('.tab', tabsBar);
    const panels = $$('[data-panel]');

    const showPanel = (name) => {
      tabs.forEach(t => t.classList.toggle('is-on', t.dataset.tab === name));
      panels.forEach(p => { p.hidden = p.dataset.panel !== name; });
    };

    tabs.forEach(t => t.addEventListener('click', () => {
      showPanel(t.dataset.tab);
      history.replaceState(null, '', '#' + t.dataset.tab);
      // если гость ушёл вглубь длинного раздела, возвращаем его к началу нового
      if (tabsBar.getBoundingClientRect().top < 0) tabsBar.scrollIntoView({ block: 'start' });
    }));

    // раздел можно открыть прямой ссылкой: menu.html#wine
    const fromHash = () => {
      const want = decodeURIComponent(location.hash.slice(1));
      if (want && panels.some(p => p.dataset.panel === want)) showPanel(want);
    };
    fromHash();
    // смена только якоря страницу не перезагружает — ловим её отдельно
    addEventListener('hashchange', fromHash);
  }

  /* ── Модальное окно брони ───────────────────────── */

  // Пусто — заявка уходит через Telegram (см. ниже).
  // Появится бэкенд/бот — впишите сюда URL, POST-отправка включится сама.
  const BOOKING_ENDPOINT = '';

  const modal = $('#modal');
  const win = $('.modal__win', modal);
  const form = $('#bookForm');
  const done = $('#bookDone');
  const formBox = $('.modal__body', modal);
  let lastFocus = null;

  const openModal = () => {
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('is-locked');
    requestAnimationFrame(() => modal.classList.add('is-open'));
    setTimeout(() => $('#fName').focus(), 340);
  };

  const closeModal = () => {
    modal.classList.remove('is-open');
    setTimeout(() => {
      modal.hidden = true;
      document.body.classList.remove('is-locked');
      // возвращаем форму в исходное состояние — вдруг откроют снова
      formBox.hidden = false;
      done.hidden = true;
      lastFocus?.focus();
    }, 480);
  };

  $$('[data-book]').forEach(b => b.addEventListener('click', () => {
    if (drawer.classList.contains('is-open')) setDrawer(false);
    openModal();
  }));
  $$('[data-close]', modal).forEach(b => b.addEventListener('click', closeModal));

  addEventListener('keydown', e => {
    if (modal.hidden) return;

    if (e.key === 'Escape') { closeModal(); return; }

    // фокус не должен уходить за пределы окна, пока оно открыто
    if (e.key !== 'Tab') return;
    const items = $$('a[href], button, input, select, textarea', win)
      .filter(el => !el.disabled && el.offsetParent !== null);
    if (!items.length) return;

    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ── Валидация ──────────────────────────────────── */

  const dateEl = $('#fDate');
  // бронь задним числом невозможна
  const today = new Date();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  dateEl.min = iso(today);
  dateEl.value = iso(today);

  const telEl = $('#fTel');
  telEl.addEventListener('input', () => {
    // оставляем только осмысленные символы, не мешая вставке из буфера
    telEl.value = telEl.value.replace(/[^\d+()\-\s]/g, '');
  });

  const digits = s => (s.match(/\d/g) || []).length;

  const checks = {
    name: v => v.trim().length >= 2 || 'Укажите имя — хотя бы 2 буквы',
    phone: v => digits(v) >= 10 || 'Телефон из 10–11 цифр',
    date: v => !!v || 'Выберите дату',
    time: v => {
      if (!v) return 'Выберите время';
      const [h, m] = v.split(':').map(Number);
      const mins = h * 60 + m;
      return (mins >= 11 * 60 && mins <= 23 * 60) || 'Мы работаем с 11:00 до 23:00';
    },
    guests: v => !!v || 'Выберите количество',
  };

  const validate = (el) => {
    const rule = checks[el.name];
    if (!rule) return true;

    const res = rule(el.value);
    const field = el.closest('.field');
    const box = $('[data-err]', field);

    if (res === true) {
      field.classList.remove('is-bad');
      el.setAttribute('aria-invalid', 'false');
      if (box) box.textContent = '';
      return true;
    }
    field.classList.add('is-bad');
    el.setAttribute('aria-invalid', 'true');
    if (box) box.textContent = res;
    return false;
  };

  $$('.field__i', form).forEach(el => {
    el.addEventListener('blur', () => validate(el));
    el.addEventListener('input', () => {
      if (el.closest('.field').classList.contains('is-bad')) validate(el);
    });
  });

  /* ── Отправка ───────────────────────────────────── */

  const compose = (d) => [
    'Заявка на бронь — ВИНО лаунж-бар',
    `Имя: ${d.name}`,
    `Телефон: ${d.phone}`,
    `Дата: ${d.date.split('-').reverse().join('.')}`,
    `Время: ${d.time}`,
    `Гостей: ${d.guests}`,
    `Повод: ${d.occasion}`,
    d.note.trim() ? `Пожелания: ${d.note.trim()}` : null,
  ].filter(Boolean).join('\n');

  const showDone = (text, msg) => {
    formBox.hidden = true;
    done.hidden = false;
    $('#doneTxt').textContent = text;
    $('#doneMsg').textContent = msg;
    win.scrollTop = 0;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fields = $$('.field__i', form).filter(el => checks[el.name]);
    const ok = fields.map(validate).every(Boolean);
    if (!ok) {
      $('.field.is-bad .field__i', form)?.focus();
      return;
    }

    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    data.note = data.note || '';
    const text = compose(data);

    const btn = $('.form__go', form);
    btn.disabled = true;

    if (BOOKING_ENDPOINT) {
      try {
        const r = await fetch(BOOKING_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!r.ok) throw new Error(r.status);
        showDone(text, 'Мы получили заявку и перезвоним, чтобы подтвердить бронь.');
      } catch {
        showDone(text, 'Не удалось отправить автоматически. Перешлите заявку в Telegram или позвоните нам.');
      }
      btn.disabled = false;
      return;
    }

    // бэкенда пока нет: кладём заявку в буфер и предлагаем отправить в Telegram
    try { await navigator.clipboard.writeText(text); } catch {}
    $('#doneTg').href = 'https://t.me/vino_brd';
    showDone(text, 'Заявка скопирована — отправьте её нам в Telegram или позвоните, мы подтвердим бронь.');
    btn.disabled = false;
  });

  /* ── Год в подвале ──────────────────────────────── */
  $('#year').textContent = new Date().getFullYear();

  onScroll();
})();
