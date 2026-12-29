import { STRENGTH_REST } from '../domain/training';
import { BackupError, parseBackupJson, toBackupJson } from '../data/backup';
import { fromCsv, toCsv } from '../data/csv';
import { weeksSinceDeload } from '../domain/deload';
import { dateKey, weekStartKey } from '../lib/dates';
import { requestPersistentStorage } from '../storage';
import { AREAS } from '../domain/joints';
import { h } from './h';
import { jointNotes } from './hurts';
import { openStartOver } from './startOver';
import type { Ctx } from './today';

/** Share sheet where it can take files (iOS: Save to Files), else a download. */
async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  h<HTMLAnchorElement>('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export function backupAge(lastBackupAt: number | null, now = Date.now()): string {
  if (!lastBackupAt) return 'never';
  const days = Math.floor((now - lastBackupAt) / 86_400_000);
  return days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`;
}

export function renderSettings(ctx: Ctx): HTMLElement {
  const { store } = ctx;
  const s = store.data.settings;
  const today = dateKey(new Date());

  const restInput = (kind: 'compound' | 'isolation', label: string) => h('label.field', null, label,
    h<HTMLInputElement>('input.num', {
      type: 'text', inputMode: 'numeric', value: s.restSec[kind],
      onchange: (e: Event) => {
        const v = Number((e.target as HTMLInputElement).value);
        if (Number.isInteger(v) && v >= 10 && v <= 600) void store.setSettings({ ...store.data.settings, restSec: { ...store.data.settings.restSec, [kind]: v } });
        else ctx.toast('Rest must be 10–600 seconds');
      },
    }));

  const thisWeek = weekStartKey(new Date());
  const inDeload = s.deloadWeeks.includes(thisWeek);
  const since = weeksSinceDeload(new Date(), s, store.data.sessions);
  const toggleDeload = () => {
    const weeks = inDeload ? s.deloadWeeks.filter((w) => w !== thisWeek) : [...s.deloadWeeks, thisWeek];
    void store.setSettings({ ...store.data.settings, deloadWeeks: weeks });
    ctx.rerender();
  };

  const rir = h<HTMLInputElement>('input.switch', {
    type: 'checkbox', checked: s.trackRir, role: 'switch',
    onchange: () => void store.setSettings({ ...store.data.settings, trackRir: rir.checked }),
  });

  const full = h<HTMLInputElement>('input.switch', {
    type: 'checkbox', checked: s.fullRest, role: 'switch',
    onchange: () => void store.setSettings({ ...store.data.settings, fullRest: full.checked }),
  });

  const exportJson = async () => {
    const ok = await saveFile(`gym-log-${today}.json`, toBackupJson(store.data, Date.now()), 'application/json');
    if (ok) {
      await store.setSettings({ ...store.data.settings, lastBackupAt: Date.now() });
      ctx.rerender();
    }
  };
  const exportCsv = () => void saveFile(`gym-log-${today}.csv`, toCsv(store.data), 'text/csv');

  const fileInput = h<HTMLInputElement>('input', {
    type: 'file', accept: '.json,.csv,application/json,text/csv', hidden: true,
    onchange: async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      const text = await file.text();
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          const { sessions, newExercises } = fromCsv(text, store.data);
          if (!confirm(`Import ${sessions.length} workouts from CSV? Workouts with the same id are replaced; others are kept.`)) return;
          const ids = new Set(sessions.map((x) => x.id));
          await store.replaceAll({
            ...store.data,
            exercises: [...store.data.exercises, ...newExercises],
            sessions: [...store.data.sessions.filter((x) => !ids.has(x.id)), ...sessions],
          });
        } else {
          const data = parseBackupJson(text);
          if (!confirm(`Replace everything on this phone with this backup (${data.sessions.length} workouts)?`)) return;
          await store.replaceAll(data);
        }
        ctx.toast('Import done');
        ctx.rerender();
      } catch (e) {
        ctx.toast(e instanceof BackupError || e instanceof Error ? e.message : 'Import failed');
      }
    },
  });

  const storageLine = h('span', null, 'checking…');
  void requestPersistentStorage().then((r) => {
    storageLine.textContent = r === 'persisted' ? 'protected from clean-up' : 'may be cleared by the phone. Keep backups.';
  });

  return h('main.screen', null,
    h('header.page-head', null, h('p.overline', null, 'Simple Gym Log'), h('h1', null, 'Settings')),
    h('section.panel', null,
      h('h2', null, 'Backup'),
      h('p.muted', null, `Last backup: ${backupAge(s.lastBackupAt)} · ${store.data.sessions.length} workout${store.data.sessions.length === 1 ? '' : 's'}`),
      h('p.muted.small', null, 'Storage: ', storageLine),
      h('div.stack', null,
        h('button.primary.wide', { type: 'button', onclick: exportJson }, 'Back up (JSON)'),
        h('button.secondary.wide', { type: 'button', onclick: exportCsv }, 'Export CSV (spreadsheet)'),
        h('button.secondary.wide', { type: 'button', onclick: () => fileInput.click() }, 'Import JSON or CSV'),
        fileInput)),
    h('section.panel', null,
      h('h2', null, 'Rest timer'),
      h('p.muted.small', null, 'Longer rest for big lifts (bench, squat, rows…), shorter for small ones (curls, raises…). Set per exercise in Program.'),
      s.training === 'strength' ? h('p.muted.small', null, `With Strength, big lifts rest at least ${STRENGTH_REST} s.`) : null,
      h('div.grid2', null, restInput('compound', 'Big lifts (s)'), restInput('isolation', 'Small lifts (s)')),
      h('label.switch-row.in-panel', null, h('span', null, h('b', null, 'Open full screen'), h('span.muted.small', null, 'When you log a set.')), full)),
    h('section.panel', null,
      h('h2', null, 'Lighter week'),
      h('p.muted.small', null, 'One set fewer per exercise. Suggested on Today when your key lifts stop going up, at most every 6 weeks and at the latest every 8.'),
      h('p.muted', null, inDeload ? 'This week is a lighter week.' : since === null ? 'No workouts yet.' : `${since} week${since === 1 ? '' : 's'} since the last lighter week.`),
      h('button.secondary.wide', { type: 'button', onclick: toggleDeload }, inDeload ? 'Cancel this lighter week' : 'Make this week lighter')),
    Object.keys(s.joints).length
      ? h('section.panel', null, h('h2', null, 'What hurts me'),
          h('p.muted.small', null, 'What you told the app. Forget one, and it goes back to its own guess.'),
          h('ul.hurt-list', null, jointNotes(ctx, AREAS, ctx.rerender)))
      : null,
    h('section.panel', null,
      h('label.switch-row', null,
        h('span', null, h('h2', null, 'Track reps left'), h('span.muted.small', null, 'After logging a set, tap how many more reps you could have done (0–3+). Optional.')),
        rir)),
    h('section.panel', null,
      h('h2', null, 'Start over'),
      h('p.muted.small', null, 'Deletes your workouts, program and settings from this phone, and asks for a plan again.'),
      h('button.secondary.wide.danger.start-over-btn', { type: 'button', onclick: () => openStartOver(ctx, exportJson) }, 'Start over')),
    h('p.muted.small.center', null, `Simple Gym Log · ${__APP_VERSION__}`));
}
