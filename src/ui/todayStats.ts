import { bodyweightTrend, rateText, upsertBodyweight, weighInDue } from '../domain/bodyweight';
import { deloadAdvice, isDeloadWeek, weeksSinceDeload } from '../domain/deload';
import { weekCount } from '../domain/today';
import type { WeightGoal } from '../domain/types';
import { dateKey, weekStartKey } from '../lib/dates';
import { parseKg } from './format';
import { h } from './h';
import type { Ctx } from './today';

let weightOpen = false;
let goalOpen = false;

const fmtRate = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r).toFixed(1)} kg/wk`;

const GOALS: [WeightGoal, string, string][] = [
  ['lose', 'Lose', 'Slowly, to protect muscle'],
  ['keep', 'Keep', 'Stay about the same'],
  ['gain', 'Gain', "Slowly, so it's mostly muscle"],
];

/** Asked once after the first weigh-in; opened again with Change. One tap answers it. */
function goalPanel(ctx: Ctx): HTMLElement {
  const { store } = ctx;
  const goal = store.data.settings.weightGoal;
  const pick = (weightGoal: WeightGoal | 'none') => {
    void store.setSettings({ ...store.data.settings, weightGoal });
    goalOpen = false;
    ctx.rerender();
  };
  return h('section.panel.weight', null,
    h('h2', null, "What's your goal?"),
    GOALS.map(([id, name, how]) =>
      h(id === goal ? 'button.goal.on' : 'button.goal', { type: 'button', 'aria-pressed': String(id === goal), onclick: () => pick(id) },
        h('b', null, name), h('span', null, how))),
    h('button.ghost.wide', { type: 'button', onclick: () => pick('none') }, goal === null ? 'Skip' : 'No goal'));
}

/** Tiles (week count, weeks since deload, bodyweight), the weight form, and the deload suggestion. */
export function todayStats(ctx: Ctx): HTMLElement[] {
  const { store } = ctx;
  const { data } = store;
  const now = new Date();
  const count = weekCount(data.sessions, now);
  const deload = isDeloadWeek(now, data.settings);
  const since = weeksSinceDeload(now, data.settings, data.sessions);
  const trend = bodyweightTrend(data.bodyweight);
  const due = weighInDue(data.bodyweight, dateKey(now));
  const goal = data.settings.weightGoal;

  const tiles = h('div.stats.stats-3', null,
    h('div.stat', null, h('span.stat-label', null, 'This week'), h('span.stat-value', null, String(count), h('small', null, ' / 3'))),
    h(deload ? 'div.stat.stat-accent' : 'div.stat', null,
      h('span.stat-label', null, deload ? 'This week' : 'Since deload'),
      h('span.stat-value', null, deload ? 'Deload' : since === null ? '—' : `${since}`, !deload && since !== null ? h('small', null, ' wk') : null)),
    h(due ? 'button.stat.stat-btn.due' : 'button.stat.stat-btn', {
      type: 'button',
      'aria-expanded': String(weightOpen),
      onclick: () => { weightOpen = !weightOpen; goalOpen = false; ctx.rerender(); },
    },
      h('span.stat-label', null, 'Weight'),
      h('span.stat-value', null, trend ? `${trend.latest.kg}` : '+', trend ? h('small', null, ' kg') : null),
      due ? h('span.stat-sub', null, 'Weigh in')
        : trend?.ratePerWeek != null ? h('span.stat-sub', null, fmtRate(trend.ratePerWeek)) : null));

  const out: HTMLElement[] = [tiles];

  if (goalOpen || (goal === null && trend)) out.push(goalPanel(ctx));
  else if (weightOpen) {
    const today = dateKey(now);
    const todays = data.bodyweight.find((e) => e.date === today);
    const input = h<HTMLInputElement>('input.num', {
      type: 'text', inputMode: 'decimal', placeholder: trend ? String(trend.latest.kg) : 'kg',
      value: todays?.kg ?? '', 'aria-label': 'Bodyweight in kg', enterKeyHint: 'done',
    });
    out.push(h('form.panel.weight', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        const kg = parseKg(input.value);
        if (kg === null || kg < 30 || kg > 300) return ctx.toast('Enter your weight in kg, e.g. 70.5');
        void store.setBodyweight(upsertBodyweight(data.bodyweight, today, kg));
        weightOpen = false;
        ctx.toast('Weight saved');
        ctx.rerender();
      },
    },
    h('p.field-label', null, 'Once a week is plenty. Any day is fine.'),
    h('div.row', null, input, h('button.primary', { type: 'submit' }, 'Save')),
    trend?.ratePerWeek != null ? h('p.muted.small', null, rateText(trend.ratePerWeek, trend.latest.kg, goal)) : null,
    trend ? h('div.goal-line', null,
      h('span', null, `Goal: ${GOALS.find(([id]) => id === goal)?.[1] ?? 'none'}`),
      h('button.ghost', { type: 'button', onclick: () => { goalOpen = true; ctx.rerender(); } }, 'Change')) : null));
  }

  if (deload) {
    out.push(h('p.callout', null, 'Deload week: one set fewer per exercise. Same weights or a little lighter.'));
  } else {
    const advice = deloadAdvice(now, data);
    if (advice) {
      const names = advice.stalled.map((id) => store.exercise(id)?.name ?? id);
      const why = advice.reason === 'due' || names.length === 0
        ? `It's been ${advice.weeks} weeks since your last lighter week.`
        : `${names.join(' and ')} haven't gone up in their last 4 workouts (${advice.weeks} weeks since the last lighter week).`;
      const week = weekStartKey(now);
      out.push(h('div.callout.callout-action', null,
        h('p', null, h('strong', null, 'Lighter week? '), why),
        h('div.row.end', null,
          h('button.ghost', {
            type: 'button',
            onclick: () => { void store.setSettings({ ...data.settings, deloadDismissedWeek: week }); ctx.rerender(); },
          }, 'Not now'),
          h('button.primary', {
            type: 'button',
            onclick: () => {
              void store.setSettings({ ...data.settings, deloadWeeks: [...data.settings.deloadWeeks, week] });
              ctx.toast('Deload week: one set fewer per exercise');
              ctx.rerender();
            },
          }, 'Deload this week'))));
    }
  }
  return out;
}
