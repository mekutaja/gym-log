import { installHelp } from '../lib/install';
import { h } from './h';
import { icon } from './icons';

/** Before the plan: put the app on the Home Screen first. On iPhone the browser and the Home Screen app keep separate workouts. */
export function openInstall(then: () => void): void {
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const phone = installHelp(navigator.userAgent, navigator.maxTouchPoints, standalone);
  if (!phone) return then();
  const ios = phone === 'ios';
  const step = (ic: string, title: string, sub?: string) => h('li', null, h('i', null, icon(ic, 22)), h('span', null, title, sub ? h('small', null, sub) : null));
  const root = h('div.focus.plan-pick', { role: 'dialog', 'aria-label': 'Add to your Home Screen' },
    h('p.overline', null, 'Simple Gym Log'),
    h('h1', null, 'First, put it on your Home Screen'),
    h('p.muted', null, ios ? 'Your workouts are saved on this phone, in the place where you start.' : 'It opens like any other app. Your workouts are saved on this phone.'),
    h('ol.steps', null,
      ios ? step('share', 'Tap Share', 'In Safari. It can be behind the ··· button') : step('dots', 'Open the browser menu', 'In Chrome: ⋮ at the top right'),
      step('addbox', ios ? 'Tap “Add to Home Screen”' : 'Tap “Add to Home screen”', ios ? undefined : 'Or “Install app”'),
      step('today', 'Open Simple Gym Log from there', 'Start logging in that one')),
    h('p.muted.small.steps-help', null, `Can’t find it? Open this page in ${ios ? 'Safari' : 'Chrome'}.`),
    h('div.hurt-cta', null, h('button.ghost.wide', { type: 'button', onclick: () => { root.remove(); then(); } }, 'Continue in the browser')));
  document.body.append(root);
}
