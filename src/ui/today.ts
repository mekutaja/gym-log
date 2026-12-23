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
import { DAY_LABEL, dateLine } from './format';
import { h } from './h';
import { icon } from './icons';
import type { RestTimerBar } from './restTimer';
import { bodyMap } from './bodyMap';
import { cfgLine, getRun, renderInterval } from './intervalTimer';
import { todayStats } from './todayStats';
import { workoutCards } from './workoutCards';
import { adapt, daysAway, easeFor } from '../domain/adapt';
import { fitRow, openFit, withTips } from './fit';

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
  const q = question ?? `Discard this ${DAY_LABEL[session.day]} workout and its ${n} logged set${n === 1 ? '' : 's'}?`;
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

  const start = (day: DayType) => {
    if (getRun()) return ctx.toast('Stop the interval timer first');
    if (active) {
      const n = loggedSets(active);
      const q = `Discard the ${DAY_LABEL[active.day]} workout in progress (${n} logged set${n === 1 ? '' : 's'}) and start ${DAY_LABEL[day]}?`;
      if (!discard(ctx, active, q)) return;
    }
    showPicker = false;
    const s = startSession(data, day, Date.now(), newId());
    // Deload weeks keep last time's weights: no suggestions.
    if (!s.deload) s.exercises = s.exercises.map((l) => withSuggestion(l, ctx.store.exercise(l.exerciseId), data.sessions));
    const ease = s.deload ? null : easeFor(daysAway(data.sessions, s.startedAt));
    if (ease) s.exercises = withTips(ctx, adapt(s, data, { mins: null, sore: [], gear: 'gym', ease }), ease);
    void ctx.store.putSession(s, false);
    ctx.rerender();
    window.scrollTo(0, 0);
  };

  const plan = (day: DayType): Session => {
    const s = startSession(data, day, Date.now(), newId());
    if (!s.deload) s.exercises = s.exercises.map((l) => withSuggestion(l, ctx.store.exercise(l.exerciseId), data.sessions));
    return s;
  };
  const away = daysAway(data.sessions, Date.now());
  const ease = easeFor(away);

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
    ease && !active ? h('p.callout', null, h('strong', null, `Welcome back. ${away} days off.`), ` Weights start about ${Math.round((1 - ease.share) * 100)}% lighter today${ease.dropSet ? ', with one set fewer' : ''}. Reps decide how fast you climb back.`) : null,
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
            h('span.hero-title', null, DAY_LABEL[active.day]),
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
          h('span.hero-top', null, h('span.overline', null, 'Up next'), h('span.hero-count', null, `${data.program.days[suggested].length} exercises`)),
          h('span.hero-title', null, DAY_LABEL[suggested]),
          h('span.hero-sub', null, preview(suggested)),
          h('span.hero-cta', null, 'Start workout', icon('arrow', 22))),
    active || run ? null : fitRow('Not a normal day?', 'Less time, something hurts, another gym', () => openFit(ctx, plan(suggested), true, () => { showPicker = false; ctx.rerender(); window.scrollTo(0, 0); })),
    h('p.section-label', null, active ? 'Or switch to another day' : 'Or pick another day'),
    h('div.list', null,
      others.map((d) =>
        h('button.list-row', { type: 'button', onclick: () => start(d) },
          h('span.list-main', null, h('span.list-title', null, DAY_LABEL[d]), h('span.list-sub', null, preview(d))),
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
  const progressFill = h('div.progress-fill');
  const progressText = h('span.progress-text');
  const updateProgress = () => {
    const total = session.exercises.reduce((n, e) => n + e.sets.length, 0);
    const done = session.exercises.reduce((n, e) => n + doneSets(e).length, 0);
    progressText.textContent = `${done} of ${total} sets`;
    const est = finishEstimate(session, Date.now());
    eta.textContent = est ? `~${est.minsLeft} min left · done ≈ ${formatTime(new Date(est.at))}` : '';
    eta.hidden = !est;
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
      ctx.toast(`Workout saved · ${sets} sets`);
    }
    ctx.rerender();
    window.scrollTo(0, 0);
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
    h('button.back', { type: 'button', onclick: back, 'aria-label': 'Back to Today' }, icon('back', 22), 'Back'),
    h('header.session-head', null,
      h('div', null,
        h('p.overline', null, dateLine(new Date(session.startedAt)), session.deload ? h('span.badge', null, 'Deload') : null),
        h('h1', null, DAY_LABEL[session.day])),
      h('button.btn-outline', { type: 'button', onclick: finish }, 'Finish')),
    h('div.progress', null, h('div.progress-track', null, progressFill), progressText),
    eta,
    fitRow('Something changed?', 'Fit the rest to your time, body or gym', () => openFit(ctx, session, false, () => ctx.rerender())),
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
