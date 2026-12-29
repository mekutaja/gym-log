import { doneSets } from '../domain/metrics';
import { planDay } from '../domain/program';
import { nextDay } from '../domain/rotation';
import { startSession } from '../domain/sessionBuilder';
import { withSuggestion } from '../domain/suggest';
import { finishEstimate } from '../domain/eta';
import { activeSession } from '../domain/today';
import type { DayType, Session } from '../domain/types';
import { formatTime } from '../lib/dates';
import { newId, type Store } from '../store';
import { dateLine, dayName, exerciseCount, sessionName } from './format';
import { h } from './h';
import { icon } from './icons';
import type { RestTimerBar } from './restTimer';
import { showDay } from './program';
import { openShort } from './short';
import { openFinished } from './finish';
import { openHurts } from './hurts';
import { bodyMap } from './bodyMap';
import { cfgLine, getRun, renderInterval } from './intervalTimer';
import { todayStats } from './todayStats';
import { workoutCards } from './workoutCards';

export interface Ctx {
  store: Store;
  timer: RestTimerBar;
  rerender: () => void;
  toast: (msg: string) => void;
}

/** Back was tapped: show the day picker while the workout stays in progress. */
let showPicker = false;
/** The interval timer screen is open (setup or running). */
let showInterval = false;

export function renderToday(ctx: Ctx): HTMLElement {
  const active = activeSession(ctx.store.data.sessions, Date.now());
  const run = getRun();
  if (!active && !run) showPicker = false;
  if (showInterval || (run && !showPicker))
    return renderInterval(ctx, () => { showInterval = false; showPicker = true; ctx.rerender(); window.scrollTo(0, 0); });
  return active && !showPicker ? renderSession(ctx, active) : renderPicker(ctx, active);
}

const loggedSets = (s: Session) => s.exercises.reduce((n, e) => n + doneSets(e).length, 0);
const totalSets = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.length, 0);

/** Delete a workout. Asks first only if something was logged. Returns false if cancelled. */
function discard(ctx: Ctx, session: Session, question?: string): boolean {
  const n = loggedSets(session);
  const q = question ?? `Discard this ${sessionName(session)} workout and its ${n} logged set${n === 1 ? '' : 's'}?`;
  if (n > 0 && !confirm(q)) return false;
  ctx.timer.stop();
  void ctx.store.removeSession(session.id);
  if (n > 0) ctx.toast('Workout discarded');
  return true;
}

/* ---------- Day picker ---------- */

function renderPicker(ctx: Ctx, active: Session | null): HTMLElement {
  const { data } = ctx.store;
  const run = getRun();
  const now = new Date();
  const suggested = nextDay(data.sessions, data.program.order);

  const empty = (d: DayType) => data.program.days[d].length === 0;
  const start = (day: DayType) => {
    // Nothing to train yet: add exercises instead.
    if (empty(day)) {
      showDay(day);
      location.hash = '#/program';
      return;
    }
    if (getRun()) return ctx.toast('Stop the interval timer first');
    if (active) {
      const n = loggedSets(active);
      const q = `Discard the ${sessionName(active)} workout in progress (${n} logged set${n === 1 ? '' : 's'}) and start ${dayName(data.program, day)}?`;
      if (!discard(ctx, active, q)) return;
    }
    begin(plan(day));
  };
  const begin = (s: Session) => {
    showPicker = false;
    void ctx.store.putSession(s, false);
    ctx.rerender();
    window.scrollTo(0, 0);
  };
  const plan = (day: DayType): Session => {
    const s = startSession(data, day, Date.now(), newId());
    // Deload weeks keep last time's weights: no suggestions.
    if (!s.deload) s.exercises = s.exercises.map((l) => withSuggestion(l, ctx.store.exercise(l.exerciseId), data.sessions));
    return s;
  };

  const beginNow = (s: Session) => begin({ ...s, startedAt: Date.now(), updatedAt: Date.now() });
  const anyDay = { all: data.program.order.filter((d) => !empty(d)), plan };

  const heroDay = active ? active.day : suggested;
  const others = data.program.order.filter((d) => d !== heroDay);
  const resume = () => {
    showPicker = false;
    if (run) showInterval = true;
    ctx.rerender();
    window.scrollTo(0, 0);
  };
  const names = (d: DayType) => planDay(data.program, d, data.sessions).map(({ option: o }) => ctx.store.exercise(o.exerciseId)?.name ?? o.exerciseId);
  const preview = (d: DayType) => {
    if (empty(d)) return 'No exercises yet';
    const n = names(d);
    return n.slice(0, 2).join(' · ') + (n.length > 2 ? ` · +${n.length - 2} more` : '');
  };

  return h(
    'main.screen',
    null,
    h('header.page-head.with-action', null,
      h('div', null,
        h('p.overline', null, dateLine(now)),
        h('h1', null, 'Today')),
      h('button.it-pill', {
        type: 'button',
        onclick: () => {
          showInterval = true;
          ctx.rerender();
          window.scrollTo(0, 0);
        },
      }, icon('timer', 16), 'Timer')),
    todayStats(ctx),
    run
      ? [
          h('button.hero', { type: 'button', onclick: resume },
            h('span.hero-top', null, h('span.overline', null, 'In progress'), h('span.hero-count', null, `Started ${formatTime(new Date(run.startedAt))}`)),
            h('span.hero-title', null, 'Interval timer'),
            h('span.hero-sub', null, cfgLine(run.cfg)),
            h('span.hero-cta', null, 'Back to the timer', icon('arrow', 22))),
        ]
    : active
      ? [
          h('button.hero', { type: 'button', onclick: resume },
            h('span.hero-top', null, h('span.overline', null, 'In progress'), h('span.hero-count', null, `Started ${formatTime(new Date(active.startedAt))}`)),
            h('span.hero-title', null, sessionName(active)),
            h('span.hero-sub', null, `${loggedSets(active)} of ${totalSets(active)} sets logged`),
            h('span.hero-cta', null, 'Resume workout', icon('arrow', 22))),
          h('button.text-danger', {
            type: 'button',
            onclick: () => {
              if (discard(ctx, active)) ctx.rerender();
            },
          }, 'Discard workout'),
        ]
      : h('button.hero', { type: 'button', onclick: () => start(suggested) },
          h('span.hero-top', null, h('span.overline', null, 'Up next'), h('span.hero-count', null, exerciseCount(data.program.days[suggested].length))),
          h('span.hero-title', null, dayName(data.program, suggested)),
          h('span.hero-sub', null, preview(suggested)),
          h('span.hero-cta', null, empty(suggested) ? 'Add exercises' : 'Start workout', icon('arrow', 22))),
    active || run || empty(suggested) ? null
      : h('div.odd-day', null,
          h('button.hurt-row', { type: 'button', onclick: () => openHurts(ctx, plan(suggested), true, beginNow, anyDay) },
            h('span', null, h('b', null, 'Something hurts?'), h('small', null, 'Train around it'))),
          h('button.hurt-row', { type: 'button', onclick: () => openShort(ctx, plan(suggested), beginNow, anyDay) },
            h('span', null, h('b', null, 'Short on time?'), h('small', null, 'Fit your minutes')))),
    h('p.section-label', null, active ? 'Or switch to another day' : 'Or pick another day'),
    h('div.list', null,
      others.map((d) =>
        h('button.list-row', { type: 'button', onclick: () => start(d) },
          h('span.list-main', null, h('span.list-title', null, dayName(data.program, d)), h('span.list-sub', null, preview(d))),
          icon('chevron', 20)))),
    bodyMap(ctx),
  );
}


/* ---------- Workout ---------- */

function renderSession(ctx: Ctx, session: Session): HTMLElement {
  const { store } = ctx;
  const save = () => store.putSession(session);
  // Estimated finish time, from this workout's own pace.
  const eta = h('p.eta', { hidden: true });
  const short = h('button.short-btn', {
    type: 'button',
    onclick: () => openShort(ctx, session, (next) => {
      session.exercises = next.exercises;
      session.cut = next.cut;
      void save();
      ctx.rerender();
    }),
  });
  const progressFill = h('div.progress-fill');
  const progressText = h('span.progress-text');
  const updateProgress = () => {
    const total = session.exercises.reduce((n, e) => n + e.sets.length, 0);
    const done = session.exercises.reduce((n, e) => n + doneSets(e).length, 0);
    progressText.textContent = `${done} of ${total} sets`;
    const est = finishEstimate(session, Date.now());
    eta.textContent = est ? `~${est.minsLeft} min left · done ≈ ${formatTime(new Date(est.at))}` : '';
    eta.hidden = !est;
    short.textContent = session.cut?.length ? 'Shortened. Change it' : 'Short on time?';
    short.hidden = done === total && !session.cut?.length;
    progressFill.style.width = total ? `${(done / total) * 100}%` : '0';
  };

  const finish = () => {
    ctx.timer.stop();
    const sets = session.exercises.reduce((n, e) => n + doneSets(e).length, 0);
    if (sets === 0) {
      void store.removeSession(session.id);
      ctx.toast('Workout discarded (nothing logged)');
    } else {
      session.finishedAt = Date.now();
      void save();
    }
    ctx.rerender();
    window.scrollTo(0, 0);
    if (sets > 0) openFinished(ctx, session);
  };

  // Back only leaves the screen: the workout stays in progress (and saved).
  const back = () => {
    showPicker = true;
    ctx.rerender();
    window.scrollTo(0, 0);
  };

  const { cards, add } = workoutCards(ctx, session, { live: true, onChange: updateProgress });
  // Keep "min left" current between sets; stops once this screen is gone.
  const tick = window.setInterval(() => (eta.isConnected ? updateProgress() : clearInterval(tick)), 30_000);

  return h(
    'main.screen.session',
    null,
    h('button.back', { type: 'button', 'data-back': true, onclick: back, 'aria-label': 'Back to Today' }, icon('back', 22), 'Back'),
    h('header.session-head', null,
      h('div', null,
        h('p.overline', null, dateLine(new Date(session.startedAt)), session.deload ? h('span.badge', null, 'Lighter week') : null),
        h('h1', null, sessionName(session))),
      h('button.btn-outline', { type: 'button', onclick: finish }, 'Finish')),
    h('div.progress', null, h('div.progress-track', null, progressFill), progressText),
    h('div.eta-row', null, eta, short),
    cards,
    add,
    h('button.primary.wide.finish', { type: 'button', onclick: finish }, 'Finish workout'),
    h('button.text-danger.wide', {
      type: 'button',
      onclick: () => {
        if (!discard(ctx, session)) return;
        ctx.rerender();
        window.scrollTo(0, 0);
      },
    }, 'Discard workout'),
  );
}
