import { MUSCLES, MUSCLE_LABEL, type Muscle } from '../domain/muscles';
import { OWN_MOVES, saidMove } from '../domain/ownMoves';
import type { Exercise } from '../domain/types';
import { h } from './h';

/** For someone's own exercise: its muscle, then how it moves when that muscle has more than one way (owner picked A of three). */
export function ownFields(from: Pick<Exercise, 'muscle' | 'move'> = {}) {
  let move = saidMove(from)?.id;
  const select = h<HTMLSelectElement>('select', { onchange: () => { move = select.value === initial ? saidMove(from)?.id : undefined; draw(); } }, h('option', { value: '' }, 'Choose'),
    MUSCLES.map((x) => h('option', { value: x }, MUSCLE_LABEL[x])), h('option', { value: 'none' }, 'Not on this list'));
  select.value = from.muscle && MUSCLES.includes(from.muscle) ? from.muscle : '';
  const initial = select.value;
  const muscle = () => (MUSCLES.includes(select.value as Muscle) ? (select.value as Muscle) : undefined);
  const how = h('div.field');
  const draw = () => {
    const m = muscle();
    const moves = m ? OWN_MOVES[m] : [];
    if (moves.length === 1) move = moves[0].id;
    how.hidden = moves.length < 2;
    how.replaceChildren('How does it move?',
      h('div.seg.own-seg', { role: 'radiogroup', 'aria-label': 'How does it move?' }, moves.map((x) => h(x.id === move ? 'button.seg-btn.on' : 'button.seg-btn', {
        type: 'button', role: 'radio', 'aria-checked': String(x.id === move), onclick: () => { move = x.id; draw(); },
      }, x.label))),
      h('span.own-like', { role: 'status' }, moves.find((x) => x.id === move)?.like ?? ''));
  };
  draw();
  return {
    els: [h('label.field', null, 'Which muscle does it work most?', select), how],
    value: () => ({ muscle: muscle(), move }),
    /** The muscle is another one than the form opened with. */
    changed: () => select.value !== initial,
    /** What still needs an answer, or null. */
    missing: () => (!select.value ? 'Choose the muscle it works most' : muscle() && !move ? 'Choose how it moves' : null),
  };
}
