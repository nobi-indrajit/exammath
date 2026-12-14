/** One-off cleanup for the Speed, time & distance repairs published as generation 306.
 *
 *  Those six rows were repaired after the app's stored attempts were made against the older
 *  wording: three of them moved the key to a different slot, three changed the question under a
 *  slot that stayed put. Either way an attempt already saved against them is no longer an answer
 *  the student gave to the row that now exists, so the attempt is dropped and the row reads as
 *  fresh. Only these six ids are touched - the rest of the history is left alone.
 */
import {type Slot,packAnswers,unpackAnswers,packPrints,unpackPrints} from './PracticeNavigation';
import type {DistractorRow} from './Distractors';

export const repairCleanupIds=[
 'fresh-speed-time-distance-m1-speed-time-distance-speed-ratio',
 'fresh-speed-time-distance-m1-speed-time-distance-late-early',
 'fresh-speed-time-distance-b14-time-seconds-from-km-and-kmh',
 'fresh-speed-time-distance-m12-platform-seen-from-a-moving-train',
 'fresh-speed-time-distance-m13-circular-opposite-starting-points',
 'fresh-speed-time-distance-h12-speed-as-a-fraction-of-another',
];

/* Second one-off cleanup: the bank batch published as generation 310. Nine Probability Expert rows
 *  moved the key to a different slot and five Average rows were repaired, four of them by rewriting
 *  the question and options under a slot that stayed put. In every case the answer the student saved
 *  was given to the row as it was, so the fingerprint guard would either drop it or, worse, score it
 *  against the new key. Their answers are dropped here so those rows read as fresh.
 *  Bookmarks and saved mistakes are kept: the rows themselves still exist and are still worth
 *  returning to, only the recorded answer is no longer evidence.
 */
export const bankCleanupIds=[
 'fresh-probability-m11-prob-product-twelve',
 'fresh-probability-x6-prob-throws-differ',
 'fresh-probability-x5-prob-exactly-two-red-of-three',
 'fresh-probability-x7-prob-exactly-one-king',
 'fresh-probability-h13-prob-first-six-on-fifth-throw',
 'fresh-probability-x2-prob-red-balls-from-probability',
 'fresh-probability-p07-prob-five-coins-exactly-three-heads',
 'fresh-probability-p09-prob-exactly-one-six-in-two-throws',
 'fresh-probability-q08-prob-three-coins-both-faces',
 'fresh-average-e1-average-fifth-number',
 'fresh-average-e1-average-consecutive-largest',
 'fresh-average-x1-average-wedding-age',
 'fresh-average-h1-average-overlap-sixth',
 'fresh-average-e1-average-two-groups',
];

/* Generation 312 retires one row outright: fresh-mensuration-h83 is gone from the bank, so its id
 *  is in no level list any more. Its stored attempt, distractor counts, saved mistake, bookmark and
 *  revision entry all point at a row that no longer exists, so they are cleared here.
 *  The three rows repaired in 312 are not listed: their stems or option texts changed, so the row
 *  fingerprint already drops the stored answer, and the distractor log re-aligns by option text.
 */
export const retiredCleanupIds=[
 'fresh-mensuration-h83-cone-volume-from-circumference-slant-44-25',
 /* Generation 319, from the duplicate test: five rows retired because a chapter-ladder row teaches the
  * same route better. Nothing about them survives in the bank, so their attempt, distractor counts,
  * saved mistake, bookmark and revision entry are cleared here. Score history is untouched by design:
  * it stores round totals, never per-row answers, so a retired row cannot change a past score. */
 'fresh-pct-e07-pct-net-change-from-two-changes',
 'fresh-pct-m11-pct-cube-volume-from-side',
 'fresh-pct-m12-pct-circle-area-from-radius',
 'fresh-pct-h4-pct-girls-share-from-total-rise',
 'fresh-si-ci-u04-simple-interest-time-in-years-and-months',
 /* Generation 322: a Clock row appended at 321 turned out to ask for the halfway value of a sum the
  * bank already tests whole (b3, 156 strokes from 1+2+...+12). Same treatment as the five above. */
 'fresh-clock-b4-clock-strokes-in-twelve-hours-striking',
];

export type EncodedAttemptLike={answers:string;prints?:string;cursor:string;done:boolean};

/** Drop the stored slot and its fingerprint for these keys. The cursor stays where it was, so the
 *  student resumes at the same question; only the answer to the repaired rows is forgotten. */
export function cleanupAttempts<T extends EncodedAttemptLike>(entry:T,keys:Set<string>):T{
 const answers=unpackAnswers(entry.answers),prints=unpackPrints(entry.prints);
 let touched=false;
 for(const key of Object.keys(answers))if(keys.has(key)){delete answers[key];touched=true;}
 for(const key of Object.keys(prints))if(keys.has(key)){delete prints[key];touched=true;}
 if(!touched)return entry;
 return {...entry,answers:packAnswers(answers),prints:packPrints(prints)};
}
export function cleanupAttemptStore<T extends Record<string,EncodedAttemptLike>>(store:T,keys:Set<string>):T{
 const next:Record<string,EncodedAttemptLike>={};let touched=false;
 for(const [name,entry] of Object.entries(store)){const clean=cleanupAttempts(entry,keys);if(clean!==entry)touched=true;next[name]=clean;}
 return (touched?next:store) as T;
}
export function cleanupWrongPicks(list:[string,number][],keys:Set<string>){
 return list.filter(([id])=>!keys.has(id));
}
export function cleanupDistractors(log:DistractorRow[],keys:Set<string>){
 return log.filter(row=>!keys.has(row[0]));
}
export type {Slot};
