import {validateState as validatePlanner, blankState, storageKey, dailyTotals} from './planner-logic/tracker.mjs';
import {validateState as validateJournal, freshState} from './core.js';
import {mealTotals} from './food-logic.js';

export function keysFor(base) {
  return {journal: 'still.v1:' + base, planner: storageKey(base + 'planner/'), previousPlanner: storageKey(base)};
}
export function validateBackup(input) {
  if(input?.format !== 'daily-plate-complete' || input.version !== 1) throw Error('This is not a complete Daily Plate backup.');
  return {format: input.format, version: 1, journal: validateJournal(input.journal), planner: validatePlanner(input.planner)};
}
export function readPlanner(storage, key) {
  const raw = storage.getItem(key);
  return raw ? validatePlanner(JSON.parse(raw)) : blankState();
}
export function backupAll(storage, keys) {
  const raw = storage.getItem(keys.journal);
  return validateBackup({format:'daily-plate-complete',version:1,journal:raw?JSON.parse(raw):freshState(),planner:readPlanner(storage,keys.planner)});
}
export function restoreAll(storage, keys, input) {
  // Validate both halves before changing either. Roll back if the second write fails.
  const safe = validateBackup(input), oldJournal = storage.getItem(keys.journal), oldPlanner = storage.getItem(keys.planner);
  try {
    storage.setItem(keys.journal, JSON.stringify(safe.journal));
    storage.setItem(keys.planner, JSON.stringify(safe.planner));
  } catch(error) {
    for(const [key,value] of [[keys.journal,oldJournal],[keys.planner,oldPlanner]]) {
      try { value === null ? storage.removeItem(key) : storage.setItem(key,value); } catch {}
    }
    throw error;
  }
  return safe;
}
export function combinedTotals(planner, journal, plans, date) {
  const selected = planner.selectedPlan === 'alternative' ? 'alternative' : 'original';
  const records = selected === 'alternative' ? planner.alternativeDays : planner.days;
  const p = dailyTotals(plans[selected],date,records?.[date]);
  const entries = journal.meals.filter(m=>m.date===date);
  const extras = entries.length ? mealTotals(entries) : {best:0,low:0,high:0};
  return {kcal:extras.best===null?null:p.k+extras.best,low:p.k+extras.low,high:p.k+extras.high,protein:p.p,plannerKcal:p.k,extraKcal:extras.best,selected};
}
