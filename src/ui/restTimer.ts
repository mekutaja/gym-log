import { adjustTimer, formatClock, remainingSec, startTimer, type RestTimer } from '../domain/timer';
import { h } from './h';
import { icon } from './icons';

const KEY = 'gym-log.restTimer';

/**
 * Sticky rest timer. The countdown is wall-clock based and saved, so it is right
 * after the screen locks or the app is reopened. The end beep is scheduled on the
 * Web Audio clock up front, so it still fires if JS timers are throttled. iOS
 * plays it only while the app is open; there is no vibration API on iOS.
 */
export class RestTimerBar {
  readonly el: HTMLElement;
  private label: HTMLElement;
  private fill: HTMLElement;
  private timer: RestTimer | null = null;
  private alerted = false;
  private ctx: AudioContext | null = null;
  private beeps: OscillatorNode[] = [];
  /** When the end beep is due, on the audio clock (it stands still while audio is paused). */
  private beepAt = 0;
  private cues: OscillatorNode[] = [];
  private hideAt = 0;
  /** Full-screen version, opened by tapping the bar: two equal layers, the orange one drains. */
  private big: HTMLElement;
  private bigLayers: { root: HTMLElement; rir: HTMLElement; time: HTMLElement; title: HTMLElement; value: HTMLElement }[] = [];
  /** What the big timer shows as next. Set by the workout screen. */
  nextInfo: (() => { title: string; value: string } | null) | null = null;

  /** "Reps left" of the set just logged, to tap on the big timer. Set by the workout screen. */
  rirInfo: (() => { label: string; value: number | undefined; pick: (v: number) => void } | null) | null = null;

  constructor() {
    this.label = h('span.timer-time');
    this.fill = h('div.timer-fill');
    this.el = h(
      'div.timer-bar',
      { hidden: true, role: 'timer', 'aria-live': 'off' },
      h('div.timer-track', null, this.fill),
      h('div.timer-row', null,
        h('button.timer-open', { type: 'button', onclick: () => this.setBig(true), 'aria-label': 'Open the big timer' },
          h('span.timer-label', null, icon('timer', 18), 'Rest'),
          this.label),
        h('button.timer-btn', { type: 'button', onclick: () => this.adjust(-15), 'aria-label': 'Minus 15 seconds' }, '−15'),
        h('button.timer-btn', { type: 'button', onclick: () => this.adjust(15), 'aria-label': 'Plus 15 seconds' }, '+15'),
        h('button.timer-btn.timer-x', { type: 'button', onclick: () => this.stop(), 'aria-label': 'Stop timer' }, icon('x', 18))),
    );
    this.big = h('div.bigt', { hidden: true, role: 'dialog', 'aria-label': 'Rest timer' }, this.bigLayer(false), this.bigLayer(true));
    document.body.append(this.big);
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestTimer | null;
      if (saved && saved.endsAt > Date.now() - 10_000) {
        this.timer = saved;
        this.alerted = saved.endsAt <= Date.now();
      }
    } catch { /* ignore */ }
    setInterval(() => this.tick(), 250);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      // iOS pauses audio when the app is left: wake it and put the beep back in the right place.
      void this.ctx?.resume().then(() => this.timer && !this.alerted && remainingSec(this.timer, Date.now()) > 0 && this.scheduleBeep()).catch(() => {});
      this.tick();
    });
    this.tick();
  }

  /** The top (orange) layer is only a picture; taps go to the one below. */
  private bigLayer(top: boolean): HTMLElement {
    const time = h('div.bigt-time');
    const title = h('p.bigt-next');
    const value = h('p.bigt-value');
    const rir = h('div.bigt-rir');
    const btn = (label: string, text: string, cls: string, fn: () => void) =>
      h(`button.bigt-btn${cls}`, { type: 'button', 'aria-label': label, tabIndex: top ? -1 : 0, onclick: fn }, text);
    const root = h(top ? 'div.bigt-layer.top' : 'div.bigt-layer', { 'aria-hidden': top ? 'true' : undefined },
      h('button.round', { type: 'button', 'aria-label': 'Make the timer small', 'data-back': !top, tabIndex: top ? -1 : 0, onclick: () => this.setBig(false) }, icon('down', 22)),
      h('div.bigt-mid', null, h('p.bigt-rest', null, 'Rest'), time, rir, title, value),
      h('div.bigt-ctl', null,
        btn('Minus 15 seconds', '−15', '', () => this.adjust(-15)),
        btn('Skip the rest', 'Skip', '.skip', () => this.stop()),
        btn('Plus 15 seconds', '+15', '', () => this.adjust(15))));
    this.bigLayers.push({ root, rir, time, title, value });
    return root;
  }

  openBig(): void {
    this.setBig(true);
  }

  private setBig(open: boolean): void {
    if (open && (!this.timer || remainingSec(this.timer, Date.now()) === 0)) return;
    const next = open ? this.nextInfo?.() : null;
    for (const l of this.bigLayers) {
      l.title.textContent = next?.title ?? '';
      l.value.textContent = next?.value ?? '';
    }
    if (open) this.drawRir();
    this.big.hidden = !open;
    if (open) this.tick();
  }

  private drawRir(): void {
    const info = this.rirInfo?.();
    this.bigLayers.forEach((l, top) => l.rir.replaceChildren(...(info ? [
      h('p', null, info.label),
      h('div', null, [0, 1, 2, 3].map((v) => h(v === info.value ? 'button.bigt-chip.on' : 'button.bigt-chip', {
        type: 'button', tabIndex: top ? -1 : 0, 'aria-pressed': String(v === info.value),
        onclick: () => { info.pick(v); this.drawRir(); },
      }, v === 3 ? '3+' : String(v)))),
    ] : [])));
  }

  /** Must run inside a tap: iOS only allows audio that a user gesture started. */
  unlockAudio(): void {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      // Mix the beep over the user's music instead of stopping it (Safari 16.4+).
      if (nav.audioSession) nav.audioSession.type = 'transient';
      this.ctx ??= new AudioContext();
      // A beep planned while audio was paused would be late: plan it again once it runs.
      if (this.ctx.state !== 'running') void this.ctx.resume().then(() => !this.alerted && this.scheduleBeep()).catch(() => {});
    } catch { /* no audio: flash only */ }
  }

  start(sec: number): void {
    this.unlockAudio();
    this.set(startTimer(sec, Date.now()));
  }

  private adjust(delta: number): void {
    if (!this.timer) return;
    this.unlockAudio();
    this.set(adjustTimer(this.timer, delta));
  }

  stop(): void {
    this.set(null);
  }

  /**
   * Beeps at given wall-clock times (circuit segment changes), scheduled on the audio
   * clock so they still sound with the screen locked. Replaces earlier cues; [] cancels.
   */
  cueAt(times: { at: number; high: boolean }[]): void {
    for (const o of this.cues) try { o.stop(); } catch { /* already stopped */ }
    this.cues = [];
    const ctx = this.ctx;
    if (!ctx) return;
    const now = Date.now();
    for (const { at, high } of times) {
      if (at < now) continue;
      const t = ctx.currentTime + (at - now) / 1000;
      const count = high ? 1 : 2;
      for (let i = 0; i < count; i++) {
        const st = t + i * 0.22;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = high ? 1046 : 660;
        gain.gain.setValueAtTime(0.0001, st);
        gain.gain.exponentialRampToValueAtTime(0.5, st + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, st + (high ? 0.45 : 0.16));
        osc.connect(gain).connect(ctx.destination);
        osc.start(st);
        osc.stop(st + (high ? 0.5 : 0.2));
        this.cues.push(osc);
      }
    }
  }

  private set(t: RestTimer | null): void {
    this.timer = t;
    this.alerted = false;
    this.el.classList.remove('done');
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
    this.scheduleBeep();
    this.tick();
  }

  private scheduleBeep(): void {
    for (const o of this.beeps) try { o.stop(); } catch { /* already stopped */ }
    this.beeps = [];
    const ctx = this.ctx;
    if (!ctx || !this.timer) return;
    this.beepAt = ctx.currentTime + Math.max(0, (this.timer.endsAt - Date.now()) / 1000);
    this.beep(ctx, this.beepAt);
  }

  private beep(ctx: AudioContext, startAt: number): void {
    for (let i = 0; i < 3; i++) {
      const t = startAt + i * 0.25;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
      this.beeps.push(osc);
    }
  }

  /** Time is up. If audio was paused on the way, the planned beep has not sounded: play it now. */
  private catchUp(): void {
    const ctx = this.ctx;
    if (!ctx || (ctx.state === 'running' && ctx.currentTime > this.beepAt - 0.7)) return;
    for (const o of this.beeps) try { o.stop(); } catch { /* already stopped */ }
    this.beeps = [];
    void ctx.resume().then(() => this.beep(ctx, ctx.currentTime)).catch(() => {});
  }

  private tick(): void {
    const t = this.timer;
    if (!t) {
      this.el.hidden = true;
      this.setBig(false);
      return;
    }
    const now = Date.now();
    const left = remainingSec(t, now);
    this.el.hidden = false;
    if (left > 0) {
      this.label.textContent = formatClock(left);
      this.fill.style.width = `${Math.min(1, left / t.durationSec) * 100}%`;
      if (!this.big.hidden) {
        for (const l of this.bigLayers) l.time.textContent = formatClock(left);
        const gone = 1 - Math.min(1, (t.endsAt - now) / 1000 / t.durationSec);
        this.bigLayers[1].root.style.clipPath = `inset(${gone * 100}% 0 0 0)`;
      }
      return;
    }
    this.fill.style.width = '0';
    if (!this.alerted) {
      this.alerted = true;
      // Not for a rest that ran out long ago, while the app was closed.
      if (now - t.endsAt < 5000) this.catchUp();
      this.setBig(false);
      this.hideAt = now + 15_000;
      this.el.classList.add('done');
      this.label.textContent = 'Go';
      navigator.vibrate?.([200, 100, 200]); // Android only; iOS has no vibration API
      document.body.classList.remove('flash');
      void document.body.offsetWidth; // restart the animation
      document.body.classList.add('flash');
    } else if (now > this.hideAt) {
      this.set(null);
    }
  }
}
