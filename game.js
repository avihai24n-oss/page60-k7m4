'use strict';
/* כמה אתם מכירים את אמא? · מעטפה 03
   כל התשובות, הספרות, הרמזים וההסברים מגיעים מ-rounds.js בלבד. אין כאן תשובה או ספרה קבועה.
   סבב נחשב מוכן רק כש-ready:true ולכל התמונות שלו יש src. כשמגיעים לסבב שעוד לא מוכן
   מוצג מסך "המשך יבוא", בלי לטעון תמונה חסרה ובלי לחשוף את הספרה שלו.
   כשכל הסבבים מוכנים המשחק ממשיך לבד עד הקוד ומשימת הספה. */

const $ = id => document.getElementById(id);
const game = $('game'), modal = $('detail'), step = $('step'), statusLine = $('status'), resetBtn = $('reset');

const album = typeof rounds !== 'undefined' && Array.isArray(rounds) ? rounds : [];
const total = album.length;
const SOFA = 'assets/sofa.webp';
const PHASES = ['home', 'round', 'reveal', 'code', 'final', 'end', 'preview'];
const TILT = [-1.8, 1.4, 1.5, -1.6];
const ZOOM = 2.6;

const playable = r => !!r && r.ready === true && Array.isArray(r.cards) && r.cards.length > 1 &&
  r.cards.every(c => c && typeof c.src === 'string' && c.src.trim() !== '') &&
  Number.isInteger(r.correct) && r.correct >= 0 && r.correct < r.cards.length &&
  /^\d$/.test(String(r.digit));

let readyCount = 0;
while (readyCount < total && playable(album[readyCount])) readyCount++;
const complete = total > 0 && readyCount === total;
const demo = !complete;
// הקוד המלא קיים בזיכרון רק כשכל הסבבים מוכנים
const key = complete ? album.map(r => String(r.digit)).join('') : '';

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h ^ s.charCodeAt(i)) >>> 0; return h.toString(36) };
// שינוי בנתוני הסבבים (למשל הוספת התמונה האחרונה) פותח התקדמות חדשה
const storeKey = 'page60:env3:' + hash(JSON.stringify(album.map(r => r && [r.ready, r.correct, r.digit, (r.cards || []).map(c => c && [c.id, c.src])])));

const blank = () => ({ phase: 'home', round: 0, wrong: [], hint: false });

function normalize(s) {
  if (!s || typeof s !== 'object' || !PHASES.includes(s.phase) || s.phase === 'home') return blank();
  const round = Number.isInteger(s.round) && s.round >= 0 && s.round < total ? s.round : 0;
  const waiting = () => complete ? blank() : Object.assign(blank(), { phase: 'preview', round: readyCount });
  if (s.phase === 'preview') return round < readyCount ? Object.assign(blank(), { phase: 'round', round }) : waiting();
  if (s.phase === 'round' || s.phase === 'reveal') {
    if (round >= readyCount) return waiting();
    const R = album[round];
    const wrong = Array.isArray(s.wrong) ? [...new Set(s.wrong)].filter(i => Number.isInteger(i) && i >= 0 && i < R.cards.length && i !== R.correct) : [];
    return { phase: s.phase, round, wrong, hint: !!s.hint };
  }
  return complete ? Object.assign(blank(), { phase: s.phase, round: total - 1 }) : waiting();
}

let S = blank(), V = null, lastView = '', booted = false;
try { S = normalize(JSON.parse(localStorage.getItem(storeKey))) } catch { S = blank() }

function save() { try { localStorage.setItem(storeKey, JSON.stringify(S)) } catch {} }
function go(phase, o) { S.phase = phase; save(); render(o) }

const MAG = '<svg class="mag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M6 10h8m-4-4v8"/></svg>';
const CHEV = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (d > 0 ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7') + '"/></svg>';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clamp = v => Math.min(1, Math.max(0, v));
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const action = (id, text, cls = 'primary') => '<button type="button" class="' + cls + '" id="' + id + '">' + text + '</button>';
const shot = (src, alt = '') => '<span class="shot"><img draggable="false" decoding="async" alt="' + esc(alt) + '" src="' + esc(src) + '"></span>';
const digits = n => album.slice(0, n).map(r => String(r.digit));
const warm = list => list.forEach(src => { if (src) { const im = new Image(); im.decoding = 'async'; im.src = src } });

function slots(vals, at = -1, n = total, label = '') {
  return '<div class="slots"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : '') + '>' +
    Array.from({ length: n }, (_, i) => '<b class="' + (i === at ? 'now' : vals[i] ? '' : 'lock') + '">' + (vals[i] ? esc(vals[i]) : '·') + '</b>').join('') + '</div>';
}

function begin() { S = blank(); go(readyCount > 0 ? 'round' : 'preview') }

function advance() {
  const n = S.round + 1;
  if (n >= total) { go('code'); return }
  S.round = n; S.wrong = []; S.hint = false;
  go(n < readyCount ? 'round' : 'preview');
}

function restart(ask) {
  if (ask && !window.confirm('להתחיל מחדש ולמחוק את ההתקדמות?')) return;
  S = blank(); go('home');
}

/* ---------- מסכים ---------- */
const SCREENS = {
  home() {
    // תמונות השער נבחרות לפי מיקום קבוע בסבב, בלי קשר לתשובה הנכונה
    const pics = [];
    for (let i = 0; i < readyCount && pics.length < 3; i++) { const c = album[i].cards; pics.push(c[(i + 1) % c.length].src) }
    const spots = [[pics[1], '30%', '-13%', '13deg'], [pics[2], '-30%', '-6%', '-16deg'], [pics[0], '0%', '12%', '-3deg']];
    game.innerHTML =
      '<div class="fan" aria-hidden="true">' + spots.map(([src, x, y, t]) => '<div class="paper" style="--angle:' + t + ';--x:' + x + ';--y:' + y + '">' + (src ? shot(src) : '<span class="shot veil"></span>') + '</div>').join('') + '</div>' +
      '<h1 tabindex="-1">כמה אתם<br>מכירים את <em>אמא?</em></h1>' +
      '<p>מישהו נגע באלבום המשפחתי.<br>בכל סבב ארבע תמונות, ורק באחת מהן שונה פרט אחד. מצאו אותה, הפכו את הקלף וחשפו ספרה מהקוד.</p>' +
      action('start', 'פותחים את האלבום ←') +
      (demo && total ? '<div class="note">תצוגה מקדימה · ' + readyCount + ' מתוך ' + total + ' סבבים מוכנים</div>' : '');
    $('start').onclick = begin;
  },

  round(r, R, o, same) {
    const gone = i => S.wrong.includes(i);
    const hint = () => '<p class="hint" id="hintText" tabindex="-1"><b>רמז</b>' + esc(R.hint) + '</p>';
    game.innerHTML =
      '<div class="flag">' + esc(R.title) + '</div>' +
      '<h2 tabindex="-1">איזו תמונה <em>שונתה?</em></h2>' +
      '<p class="lead' + (o.note ? ' alert' : '') + '">' + (o.note ? esc(o.note) : 'רק באחת מהן שונה פרט אחד. לחצו על תמונה כדי לבדוק אותה מקרוב.') + '</p>' +
      '<div class="cards' + (same ? ' still' : '') + '">' + R.cards.map((c, i) =>
        '<button type="button" class="paper' + (gone(i) ? ' wrong' : '') + (o.card === i ? ' fresh' : '') + '" style="--angle:' + TILT[i % TILT.length] + 'deg;--delay:' + i * 80 + 'ms" aria-label="תמונה ' + (i + 1) + (gone(i) ? ', כבר נבדקה ונמצאה מקורית' : ', לבדיקה מקרוב') + '">' +
        shot(c.src) + '<span class="bar"><strong>' + (gone(i) ? 'מקורית ✓' : 'תמונה ' + (i + 1)) + '</strong>' + MAG + '</span></button>').join('') + '</div>' +
      '<div class="tiny">הספרות שאספתם</div>' + slots(digits(r), r, total, 'נאספו ' + r + ' מתוך ' + total + ' ספרות') +
      '<div id="hintBox">' + (R.hint && S.hint ? hint() : R.hint && S.wrong.length >= 2 ? '<button type="button" class="text" id="hint">צריכים רמז?</button>' : '') + '</div>';
    game.querySelectorAll('.cards button').forEach((b, i) => {
      b.onclick = () => inspect(i);
      // תמונה לאורך מקבלת במסך רחב מסגרת צרה
      const im = b.querySelector('img'), fit = () => b.classList.toggle('tall', im.naturalHeight > im.naturalWidth);
      if (im.complete && im.naturalWidth) fit(); else im.onload = fit;
    });
    const h = $('hint');
    if (h) h.onclick = () => { S.hint = true; save(); $('hintBox').innerHTML = hint(); $('hintText').focus({ preventScroll: true }) };
    // טעינה מוקדמת רק של מה שבאמת קיים
    if (r + 1 < readyCount) warm(album[r + 1].cards.map(c => c.src));
    else if (complete && r + 1 === total) warm([SOFA]);
  },

  reveal(r, R) {
    const last = r + 1 >= total, more = r + 1 < readyCount, d = String(R.digit);
    game.innerHTML =
      '<div class="flag">סבב ' + (r + 1) + ' הושלם</div>' +
      '<h2 tabindex="-1">תפסתם את <em>השינוי!</em></h2>' +
      '<div class="flip" id="flip"><div class="flipInner"><div class="paper">' + shot(R.cards[R.correct].src, 'התמונה ששונתה') + '</div>' +
      '<div class="back" role="img" data-label="סבב ' + (r + 1) + '" aria-label="הספרה שנחשפה: ' + esc(d) + '">' + esc(d) + '</div></div></div>' +
      '<button type="button" class="text small" id="turn"></button>' +
      (R.explanation ? '<p>' + esc(R.explanation) + '</p>' : '') +
      action('next', last ? 'להזנת הקוד ←' : more ? 'לסבב הבא ←' : 'ממשיכים ←');
    const flip = $('flip'), turn = $('turn');
    let touched = false;
    const set = on => { flip.classList.toggle('flipped', on); turn.textContent = on ? 'להציג שוב את התמונה' : 'להפוך את הקלף לספרה' };
    const toggle = () => { touched = true; set(!flip.classList.contains('flipped')) };
    set(false);
    turn.onclick = toggle;
    flip.onclick = toggle;
    setTimeout(() => { if (flip.isConnected && !touched) { set(true); statusLine.textContent = 'הספרה שנחשפה: ' + d } }, calm() ? 0 : 900);
    $('next').onclick = advance;
  },

  code() {
    const n = key.length;
    game.innerHTML =
      '<div class="flag">כל הסבבים הושלמו</div>' +
      '<h1 tabindex="-1">מה הקוד <em>שלכם?</em></h1>' +
      '<p>הקלידו את הספרות שאספתם לפי סדר הסבבים, מהראשון עד האחרון.</p>' +
      '<form id="unlock" novalidate><div class="code">' + slots([], -1, n) +
      '<input dir="ltr" id="pin" type="text" aria-label="קוד בן ' + n + ' ספרות" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" maxlength="' + n + '"></div>' +
      '<div class="err" role="alert" id="error"></div>' +
      '<button type="submit" class="primary" id="enter">פתיחת העמוד</button></form>' +
      '<button type="button" class="text" id="peek" aria-expanded="false" aria-controls="memory">להציץ בגב הקלפים</button><div id="memory" hidden></div>';
    const pin = $('pin'), enter = $('enter'), err = $('error'), peek = $('peek'), cells = [...game.querySelectorAll('.code b')];
    const paint = () => {
      pin.value = pin.value.replace(/[^0-9]/g, '').slice(0, n);
      err.textContent = '';
      cells.forEach((b, i) => { b.textContent = pin.value[i] || '·'; b.className = i === pin.value.length ? 'now' : pin.value[i] ? '' : 'lock' });
      enter.disabled = pin.value.length !== n;
    };
    pin.oninput = paint;
    paint();
    $('unlock').onsubmit = e => {
      e.preventDefault();
      if (pin.value.length !== n) return;
      if (pin.value === key) { go('final'); return }
      pin.value = ''; paint();
      err.textContent = 'הקוד לא מתאים. נסו שוב לפי סדר הסבבים.';
      const box = pin.parentNode; box.classList.remove('alert'); void box.offsetWidth; box.classList.add('alert');
      pin.focus();
    };
    peek.onclick = () => {
      const m = $('memory'), on = m.hidden;
      if (on && !m.firstChild) m.innerHTML = slots(key.split(''), -1, n, 'הספרות לפי סדר הסבבים');
      m.hidden = !on;
      peek.textContent = on ? 'להסתיר את הספרות' : 'להציץ בגב הקלפים';
      peek.setAttribute('aria-expanded', on);
    };
    warm([SOFA]);
  },

  final() {
    game.innerHTML =
      '<div class="flag">עמוד 60 נפתח</div>' +
      '<h1 tabindex="-1">ועכשיו <em>לספה!</em></h1>' +
      '<button type="button" class="paper end" id="sofa" aria-label="תמונת השחזור, להגדלה">' + shot(SOFA, 'תמונת השחזור') + '<span class="bar"><strong>התמונה לשחזור</strong>' + MAG + '</span></button>' +
      '<p>אמא, זה העמוד שהכנו לך.<br>' +
      'עדי, אריאל ואביחי, תפסו את מקומכם לפי התמונה. שחזרו את התנוחות והפרצופים. אבא מצלם ואמא מחליטה אם עברתם.</p>' +
      action('done', 'אמא אישרה את השחזור ✓');
    $('sofa').onclick = () => openViewer([{ src: SOFA, name: 'התמונה לשחזור', alt: 'תמונת השחזור' }], 0, false);
    $('done').onclick = () => go('end');
  },

  end() {
    game.innerHTML =
      '<div class="medal" aria-hidden="true">60</div>' +
      '<div class="flag">המשימה הושלמה</div>' +
      '<h1 tabindex="-1">אמא, <em>מזל טוב!</em></h1>' +
      '<p>לאלבום המשפחתי יש עכשיו תמונה חדשה.<br>ועכשיו תבחרי איפה בווילה נצטלם כולנו היום.</p>' +
      '<p><strong>יום הולדת 60 שמח, אמא!</strong><br>מאיתנו אלייך</p>' +
      action('again', 'משחק חדש', 'text');
    $('again').onclick = () => restart(true);
  },

  // מסך סיום זמני: מגיעים אליו כשהסבב הבא עוד לא מוכן. מוצגות רק ספרות של סבבים שנפתרו.
  preview(r) {
    const done = Math.min(r, readyCount);
    game.innerHTML =
      '<div class="flag">תצוגה מקדימה</div>' +
      '<div class="develop" aria-hidden="true"><div class="paper"><span class="shot veil"></span><span class="bar"><strong>בפיתוח</strong></span></div></div>' +
      '<h1 tabindex="-1">המשך <em>יבוא</em></h1>' +
      '<p>' + (done ? 'פתרתם את כל הסבבים שכבר מוכנים. ' : '') +
      (total ? 'התמונות של סבב ' + (done + 1) + ' עדיין בחדר החושך. כשהן ייכנסו לאלבום, המשחק ימשיך מעצמו עד הקוד המלא ומשימת הספה.' : 'האלבום עדיין ריק. התמונות בדרך.') + '</p>' +
      (done ? '<div class="tiny">הספרות שאספתם עד עכשיו</div>' + slots(digits(done), -1, total, 'נאספו ' + done + ' מתוך ' + total + ' ספרות') : '') +
      action('again', 'משחק חדש');
    $('again').onclick = () => restart(false);
  }
};

const LABELS = { home: 'מעטפה 03', code: 'הקוד הסודי', final: 'המשימה האחרונה', end: 'המשימה האחרונה', preview: 'תצוגה מקדימה' };

function render(o = {}) {
  if (modal.open) modal.close();
  const r = S.round, R = album[r], view = S.phase + ':' + r, same = view === lastView;
  lastView = view;
  statusLine.textContent = '';
  if (!same) { window.scrollTo(0, 0); game.className = ''; void game.offsetWidth; game.className = 'enter' }
  document.body.dataset.phase = S.phase;
  resetBtn.hidden = ['home', 'end', 'preview'].includes(S.phase);
  step.textContent = LABELS[S.phase] || 'סבב ' + (r + 1) + ' מתוך ' + total;
  SCREENS[S.phase](r, R, o, same);
  if (o.note) statusLine.textContent = o.note;
  // מיקוד: אחרי בחירה שגויה חוזרים לקלף שנבדק, אחרת לכותרת המסך
  const card = o.card != null ? game.querySelectorAll('.cards button')[o.card] : null;
  const target = card || (booted ? game.querySelector('h1,h2') : null);
  if (target) target.focus({ preventScroll: true });
  booted = true;
}

/* ---------- בדיקה מקרוב ---------- */
function inspect(i) {
  const R = album[S.round];
  if (S.phase !== 'round' || !playable(R)) return;
  openViewer(R.cards.map((c, k) => ({ src: c.src, name: 'תמונה ' + (k + 1), alt: 'תצלום ' + (k + 1) })), i, true);
}

function openViewer(items, i, decide) {
  const many = items.length > 1;
  V = { items, i: 0, zoom: 1, decide };
  modal.innerHTML =
    '<div class="bar top">' + action('close', '× חזרה', 'secondary') + '<b id="count"></b>' + action('zoom', 'הגדלה ＋', 'secondary') + '</div>' +
    '<div class="zoom" id="zoomarea"><img id="big" draggable="false" alt=""></div>' +
    '<div class="dlgFoot">' +
    (many ? '<div class="arrows"><button type="button" id="prev" aria-label="התמונה הקודמת">' + CHEV(1) + '</button><div class="strip">' +
      items.map(it => '<button type="button" class="thumb" aria-label="' + esc(it.name) + '"><img draggable="false" alt="" src="' + esc(it.src) + '"></button>').join('') +
      '</div><button type="button" id="nextPhoto" aria-label="התמונה הבאה">' + CHEV(-1) + '</button></div>' : '') +
    '<div id="decision"></div></div>';

  const a = $('zoomarea');
  $('close').onclick = () => modal.close();
  $('zoom').onclick = () => setZoom(V.zoom > 1 ? 1 : ZOOM);
  if (many) {
    $('prev').onclick = () => show(V.i - 1);
    $('nextPhoto').onclick = () => show(V.i + 1);
    modal.querySelectorAll('.thumb').forEach((t, k) => { t.onclick = () => show(k) });
  }

  // לחיצה על התמונה מגדילה סביב הנקודה שנלחצה; גרירה בעכבר מזיזה תמונה מוגדלת
  let from = null, drag = null, moved = false, sx = null;
  a.onpointerdown = e => {
    moved = false; from = [e.clientX, e.clientY]; drag = null;
    if (e.pointerType === 'mouse' && e.button === 0 && V && V.zoom > 1) {
      drag = [a.scrollLeft, a.scrollTop];
      try { a.setPointerCapture(e.pointerId) } catch {}
      a.classList.add('grab');
    }
  };
  a.onpointermove = e => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    if (Math.hypot(dx, dy) > 6) moved = true;
    if (drag) { a.scrollLeft = drag[0] - dx; a.scrollTop = drag[1] - dy }
  };
  a.onpointerup = a.onpointercancel = () => { from = drag = null; a.classList.remove('grab') };
  a.onclick = e => {
    if (moved) { moved = false; return }
    if (!V) return;
    if (V.zoom > 1) setZoom(1); else setZoom(ZOOM, ...pointOf(e));
  };
  // החלקה בין תמונות, רק כשהתמונה לא מוגדלת
  a.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null }, { passive: true });
  a.addEventListener('touchend', e => {
    if (sx == null || !V || V.zoom > 1 || !many) { sx = null; return }
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 60) { moved = true; show(V.i + (dx > 0 ? 1 : -1)) }
  }, { passive: true });

  show(i);
  if (!modal.open) modal.showModal();
  document.documentElement.classList.add('locked');
}

function show(k) {
  const n = V.items.length;
  V.i = k = (k % n + n) % n;
  setZoom(1);
  const it = V.items[k], im = $('big'), d = $('decision');
  const held = d.contains(document.activeElement);
  im.src = it.src;
  im.alt = it.alt || it.name;
  $('count').textContent = n > 1 ? it.name + ' מתוך ' + n : it.name;
  modal.querySelectorAll('.thumb').forEach((t, j) => {
    t.classList.toggle('on', j === k);
    t.classList.toggle('wrong', V.decide && S.wrong.includes(j));
    if (j === k) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
  });
  decision(k);
  if (held) ($('accuse') || $('close')).focus();
}

// בחירה מכוונת: קודם "זו התמונה", ורק אחרי אישור של כולם בודקים
function decision(k) {
  const d = $('decision');
  if (!V.decide) { d.innerHTML = ''; return }
  if (S.wrong.includes(k)) { d.innerHTML = '<p>כבר בדקתם. זו תמונה מקורית.</p>'; return }
  d.innerHTML = action('accuse', 'זו התמונה ששונתה');
  $('accuse').onclick = () => {
    d.innerHTML = '<p class="ask">כולם מסכימים על תמונה ' + (k + 1) + '?</p><div class="btns">' + action('yes', 'כן, בחרנו') + action('no', 'עוד מבט', 'secondary') + '</div>';
    $('no').onclick = () => { decision(k); $('accuse').focus() };
    $('yes').onclick = () => verdict(k);
    $('yes').focus();
  };
}

function verdict(k) {
  const R = album[S.round];
  if (k === R.correct) { go('reveal'); return }
  if (!S.wrong.includes(k)) S.wrong.push(k);
  save();
  render({ note: 'תמונה ' + (k + 1) + ' מקורית. חפשו פרט אחר.', card: k });
}

// הנקודה שנלחצה, כחלק יחסי מהתמונה כפי שהיא מוצגת במלואה
function pointOf(e) {
  const a = $('zoomarea'), im = $('big'), b = a.getBoundingClientRect();
  const nw = im.naturalWidth || b.width, nh = im.naturalHeight || b.height, f = Math.min(b.width / nw, b.height / nh), w = nw * f, h = nh * f;
  return [clamp((e.clientX - b.left - (b.width - w) / 2) / w), clamp((e.clientY - b.top - (b.height - h) / 2) / h)];
}

function setZoom(z, fx = .5, fy = .5) {
  const a = $('zoomarea'), im = $('big'), b = $('zoom');
  if (!V || !a) return;
  const on = z > 1;
  V.zoom = z;
  a.classList.toggle('big', on);
  b.textContent = on ? 'הקטנה −' : 'הגדלה ＋';
  b.setAttribute('aria-pressed', on);
  if (!on) { im.style.width = im.style.height = ''; a.scrollLeft = a.scrollTop = 0; a.removeAttribute('tabindex'); return }
  const cw = a.clientWidth, ch = a.clientHeight, nw = im.naturalWidth || cw, nh = im.naturalHeight || ch, f = Math.min(cw / nw, ch / nh) * z;
  im.style.width = Math.round(nw * f) + 'px';
  im.style.height = Math.round(nh * f) + 'px';
  a.tabIndex = 0;
  a.scrollLeft = im.offsetLeft + nw * f * fx - cw / 2;
  a.scrollTop = im.offsetTop + nh * f * fy - ch / 2;
}

function refit() {
  if (!V || V.zoom <= 1) return;
  const a = $('zoomarea'), im = $('big');
  if (!im.offsetWidth || !im.offsetHeight) return;
  setZoom(V.zoom, clamp((a.scrollLeft + a.clientWidth / 2 - im.offsetLeft) / im.offsetWidth), clamp((a.scrollTop + a.clientHeight / 2 - im.offsetTop) / im.offsetHeight));
}

modal.addEventListener('close', () => { if (!modal.open) { V = null; document.documentElement.classList.remove('locked') } });
modal.addEventListener('keydown', e => {
  if (!V || e.altKey || e.ctrlKey || e.metaKey) return;
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && V.items.length > 1 && V.zoom === 1) { e.preventDefault(); show(V.i + (e.key === 'ArrowLeft' ? 1 : -1)) }
  else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(ZOOM) }
  else if (e.key === '-') { e.preventDefault(); setZoom(1) }
});
window.addEventListener('resize', refit);

/* ---------- מחשב וטלוויזיה ---------- */
// מקשים 1 עד 4 פותחים תמונה, גם מהשולחן וגם מתוך הבדיקה מקרוב
document.addEventListener('keydown', e => {
  if (S.phase !== 'round' || e.altKey || e.ctrlKey || e.metaKey || !/^[1-9]$/.test(e.key)) return;
  const i = +e.key - 1;
  if (i >= album[S.round].cards.length) return;
  e.preventDefault();
  if (V) show(i); else inspect(i);
});
const fullBtn = $('full'), rootEl = document.documentElement;
if (document.fullscreenEnabled && rootEl.requestFullscreen) {
  fullBtn.hidden = false;
  fullBtn.onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : rootEl.requestFullscreen()).catch(() => {}) };
  document.addEventListener('fullscreenchange', () => {
    const t = document.fullscreenElement ? 'יציאה ממסך מלא' : 'מסך מלא';
    fullBtn.title = t; fullBtn.setAttribute('aria-label', t);
  });
}
resetBtn.onclick = () => restart(true);

/* ---------- מוזיקה ---------- */
// השיר מתנגן מהנגן הרשמי של YouTube שבתחתית הדף. דפדפנים מתירים קול רק אחרי נגיעה ראשונה.
// בלי אינטרנט הכפתור לא מופיע והמשחק עובד כרגיל.
(() => {
  const SONG = 'LWXUdqvVO8Y', VOLUME = 35, btn = $('sound'), box = $('song');
  if (!/^https?:$/.test(location.protocol)) return;
  let player = null, touched = false, playing = false, muted = false;
  try { muted = localStorage.getItem('page60:muted') === '1' } catch {}
  const label = () => {
    const t = muted ? 'הפעלת המוזיקה' : 'השתקת המוזיקה';
    btn.classList.toggle('muted', muted); btn.title = t; btn.setAttribute('aria-label', t);
  };
  const start = () => {
    if (!player || !touched || muted || playing) return;
    player.unMute(); player.setVolume(VOLUME); player.playVideo();
    // יש טלפונים שדורשים לחיצה על הנגן עצמו: הכפתור מהבהב ומוביל אליו
    setTimeout(() => btn.classList.toggle('ask', !playing && !muted), 5000);
  };
  btn.onclick = () => {
    touched = true;
    if (!player || btn.classList.contains('ask')) { box.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'end' }); return }
    muted = !muted;
    try { localStorage.setItem('page60:muted', muted ? '1' : '0') } catch {}
    label();
    if (muted) player.pauseVideo(); else { playing = false; start() }
  };
  document.addEventListener('click', e => { if (!btn.contains(e.target)) { touched = true; start() } });
  window.onYouTubeIframeAPIReady = () => {
    box.hidden = btn.hidden = false; label();
    document.body.classList.add('music');
    new YT.Player('yt', {
      width: '100%', height: '100%', videoId: SONG,
      playerVars: { playsinline: 1, loop: 1, playlist: SONG, rel: 0, origin: location.origin },
      events: {
        onReady: e => { player = e.target; start() },
        onStateChange: e => { playing = e.data === 1 || e.data === 3; if (e.data === 1) btn.classList.remove('ask') },
        onError: e => { console.warn('YouTube', e.data); btn.hidden = box.hidden = true; document.body.classList.remove('music') }
      }
    });
  };
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.append(api);
})();

render();
