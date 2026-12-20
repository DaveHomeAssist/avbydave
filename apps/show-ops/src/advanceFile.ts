// The generated advance questions, and the Show Advance file that carries them to Front Office.
// Front Office owns the advance: it imports this schema into a job and tracks each request there.
export const ADVANCE_SCHEMA = "system-by-dave.show-advance.v1";
export const topics = [
  ["Power", "Which circuits or services are available at each production position, who verifies capacity, and when can the house electrician meet the crew?"],
  ["Network", "Which drops are assigned to production, what traffic is permitted, and who can test the connection with us before doors?"],
  ["Rigging", "Which elements require suspension, who approves the design and hardware, and when will the qualified rigging lead review it?"],
  ["Access", "What are the dock appointment, vehicle restrictions, route dimensions and building access hours?"],
  ["Labor", "Who supplies each department, what are the call and break arrangements, and who can approve a change?"],
] as const;
export type Topic = typeof topics[number][0];
const specific: Record<string, [Topic, string]> = {
  keynote: ["Network", "Does the presenter’s remote contribution need a dedicated wired connection, and when can both ends rehearse?"],
  club: ["Access", "When can the support act clear the deck, and where can the headliner stage the changeover cases?"],
  theatre: ["Rigging", "Which scenic moves share space with the projected image, and when can the qualified leads review the plot together?"],
  worship: ["Labor", "Which volunteer covers lyrics, stream monitoring and speaking-microphone handoff during the service?"],
  esports: ["Network", "Who supplies the isolated competition and broadcast networks, and when can observer feeds and replay be tested?"],
  broadcast: ["Network", "Who owns the primary and backup contribution paths, and when can the remote guest and transmission desk join a line test?"],
};
// Front Office has no rigging or access section; both are questions for the venue.
const section: Record<Topic, string> = { Power: "power", Network: "network", Rigging: "venue", Access: "venue", Labor: "labor" };

export function advanceQuestions(gig: string, selected: readonly string[]): { topic: Topic; lines: string[] }[] {
  const extra = specific[gig];
  return topics.filter(([topic]) => selected.includes(topic)).map(([topic, question]) => ({ topic, lines: extra && extra[0] === topic ? [question, extra[1]] : [question] }));
}
export function advanceFile(input: { gig: string; show: string; label: string; date: string; venue?: string; client?: string; selected: readonly string[] }): string {
  const items = advanceQuestions(input.gig, input.selected).flatMap(({ topic, lines }) => lines.map((ask, index) => ({
    id: `show-ops:${input.gig}:${topic.toLowerCase()}:${index + 1}`, section: section[topic], ask, owner: "", due: "", priority: "medium", status: "needed", details: topic, notes: "" })));
  return JSON.stringify({ schema: ADVANCE_SCHEMA, meta: { showName: input.show || input.label, client: input.client ?? "", venue: input.venue ?? "", showDate: input.date }, items }, null, 2);
}
