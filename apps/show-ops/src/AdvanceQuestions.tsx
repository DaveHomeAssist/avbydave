import { useState } from "react";
import { download } from "../../shared/av-console/pack";
import { advanceFile, advanceQuestions, topics } from "./advanceFile";

export function AdvanceQuestions({ gig, label, show, date, venue }: { gig: string; label: string; show: string; date: string; venue?: string }) {
  const [selected, setSelected] = useState<string[]>(topics.map(([topic]) => topic));
  const questions = advanceQuestions(gig, selected);
  const text = [show || label, [date, label, "Advance questions"].filter(Boolean).join(" · "), ...questions.flatMap(({topic, lines}) => ["", topic, ...lines.map(line => "- " + line)])].join("\n");
  return <details className="ops-advance-questions"><summary>Generate advance questions</summary>
    <fieldset><legend>Topics to include</legend>
      {topics.map(([topic]) => <label className="ops-check-choice" key={topic}><input type="checkbox" checked={selected.includes(topic)}
        onChange={() => setSelected(current => current.includes(topic) ? current.filter(name => name !== topic) : [...current, topic])} /> {topic}</label>)}
    </fieldset>
    {questions.map(({topic, lines}) => <div key={topic}><h3>{topic}</h3><ul>{lines.map(line => <li key={line}>{line}</li>)}</ul></div>)}
    {!questions.length && <p>Choose a topic to generate questions.</p>}
    <button type="button" disabled={!questions.length} onClick={() => download("advance-" + gig + ".txt", text, "text/plain;charset=utf-8")}>Download selected questions</button>
    <button type="button" disabled={!questions.length} onClick={() => download("show-advance-" + gig + ".json", advanceFile({ gig, show, label, date, venue, selected }))}>Download as Show Advance</button>
    <p className="ops-advance-note">The advance is tracked in Front Office. Use Import Show Advance there to add these questions to a job, each marked needed.</p>
  </details>;
}
