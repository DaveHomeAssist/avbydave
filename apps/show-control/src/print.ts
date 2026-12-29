import type { PrintSheet } from '../../shared/av-console/printSheet';
import { cueState } from '../../../show-control/model.mjs';
import type { CallingRun } from './model';

const clock = (at: string) => { const time = new Date(at); return Number.isNaN(time.getTime()) ? at : time.toLocaleString(); };
export function printDoc(run: CallingRun): PrintSheet {
  return { department: 'Show Control', title: run.title, facts: [['Notes', run.notes]], sections: [
    { heading: 'Cues', columns: ['Cue', 'Time', 'Action', 'Owner', 'Status', 'Called', 'Notes'], rows: run.cues.map((cue, index) => [cue.number || index + 1, cue.time, cue.action, cue.owner, cue.status, cueState(run, index), cue.notes]) },
    { heading: 'Call log', columns: ['Time', 'Call', 'Cue'], rows: run.events.map(event => [clock(event.at), event.action, event.cue]) },
  ] };
}
