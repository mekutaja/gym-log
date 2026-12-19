import { BackupError, parseBackupJson, toBackupJson } from '../data/backup';
import { fromCsv, toCsv } from '../data/csv';
import { DAY_TYPES } from '../domain/types';
import { dateKey } from '../lib/dates';
import { requestPersistentStorage } from '../storage';
import { DAY_LABEL } from './format';
import { h } from './h';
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

  const rest = DAY_TYPES.map((d) => h('label.field', null, `${DAY_LABEL[d]} rest (s)`,
    h<HTMLInputElement>('input.num', {
      type: 'text', inputMode: 'numeric', value: s.restSec[d],
      onchange: (e: Event) => {
        const v = Number((e.target as HTMLInputElement).value);
        if (Number.isInteger(v) && v >= 10 && v <= 600) void store.setSettings({ ...store.data.settings, restSec: { ...store.data.settings.restSec, [d]: v } });
        else ctx.toast('Rest must be 10–600 seconds');
      },
    })));

  const anchor = h<HTMLInputElement>('input.text', {
    type: 'date', value: s.deloadAnchor ?? '', max: today,
    onchange: () => void store.setSettings({ ...store.data.settings, deloadAnchor: anchor.value || null }),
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
    h('header.page-head', null, h('p.overline', null, 'Gym Log'), h('h1', null, 'Settings')),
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
      h('div.grid3', null, rest)),
    h('section.panel', null,
      h('h2', null, 'Deload'),
      h('p.muted.small', null, 'Every 4th week is a deload week. Counted from this date; leave empty to count from your first workout.'),
      h('label.field', null, 'Cycle start', anchor)),
    h('p.muted.small.center', null, `Gym Log · ${__APP_VERSION__}`));
}
