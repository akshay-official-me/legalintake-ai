// Deterministic sample workspace: today's inquiries plus two weeks of already-decided ones. All of it is fictional.
import { decide, makeRec, saveNote } from "./actions";
import { INTAKES, type Intake, type MatterTypeId } from "./data";
import { emptyState, SAMPLE_START, type Member, type State } from "./db";

export const MEMBERS: Member[] = [
  { id: "m-hale", name: "Marguerite Hale", email: "marguerite@harlowpryce.example", role: "admin", status: "active" },
  { id: "m-sam", name: "Samuel Adeyemi", email: "samuel@harlowpryce.example", role: "attorney", status: "active" },
  { id: "m-noor", name: "Noor Castellan", email: "noor@harlowpryce.example", role: "paralegal", status: "active" },
];

// [type, opposing party, days from key date to the sample "today", text]
const PAST: [MatterTypeId, string, number, string][] = [
  ["employment", "Fenwick Catering Co", 40, "My shifts were cut to nothing after I asked about vacation pay. I have the schedule screenshots and the messages from my supervisor."],
  ["contract", "Ashgrove Print Works", 120, "We paid a deposit for printed packaging that never arrived and the printer has stopped returning calls. I have the invoice and bank record."],
  ["tenancy", "Millbank Property Management", 65, "My deposit has not been returned two months after I moved out and the property manager says there was damage that was there when I moved in."],
  ["injury", "Cobalt Recreation Centers", 300, "I slipped on an unmarked wet floor at the recreation center and injured my knee. A staff member filled out an accident report."],
  ["defamation", "A former business partner", 20, "A former partner posted claims that I stole from the company in a trade group with several hundred members. I saved screenshots."],
  ["immigration", "State Immigration Agency (sample)", 9, "My visa extension was denied and the letter mentions an appeal. I need help understanding the next step and the documents required."],
  ["contract", "Penhallow Logistics", 200, "Penhallow lost a pallet of our stock in transit and refuses to cover it. The delivery receipt is signed by their driver."],
  ["employment", "Corvane Holdings", 80, "I was passed over and then dismissed shortly after telling my manager I was pregnant. I have the review documents from before and after."],
];
const WHO = ["Ines Albuquerque", "Rafael Kowalczyk", "Hana Suzuki", "Marek Dolan", "Bettina Krause", "Yusuf Demir", "Clara Voss", "Anton Petrov", "Priya Raman", "Callum Reid", "Sofia Marchetti", "Idris Bello", "Greta Lindqvist", "Owen Pritchard", "Amara Nwosu", "Felix Brandt", "Maeve Donnelly", "Nikos Andreou"];
const COUNT = 18;
function past(): Intake[] {
  const today = Date.parse("2026-12-01T00:00:00Z");
  return Array.from({ length: COUNT }, (_, i) => {
    const [matterType, adverse, ago, description] = PAST[(i * 3) % PAST.length];
    const name = WHO[i];
    const day = 17 + Math.floor((i * 14) / COUNT);
    return { id: `H-${String(i + 1).padStart(2, "0")}`, received: `2026-11-${day} ${String(8 + (i % 9)).padStart(2, "0")}:${String((i * 17) % 60).padStart(2, "0")}`, name, email: `${name.split(" ")[0].toLowerCase()}@mailbox.example`, matterType, adverse, keyDate: new Date(today - (ago + i * 3) * 86_400_000).toISOString().slice(0, 10), hearingDate: "", safety: false, description, sample: true };
  });
}

export function seedState(): State {
  let s: State = { ...emptyState(), seeded: true, clockOrigin: Date.now(), members: MEMBERS };
  const old = past();
  for (const i of [...INTAKES, ...old]) s = { ...s, matters: { ...s.matters, [i.id]: makeRec(i, s) }, order: [...s.order, i.id] };
  // Replay decisions for the past inquiries, with sample timestamps after each arrived.
  old.forEach((i, n) => {
    const who = MEMBERS[n % 2];
    const arrived = Date.parse(`${i.received.replace(" ", "T")}:00Z`), later = arrived + [2, 3, 5, 9, 21, 30][n % 6] * 3_600_000;
    // Never after the demo's "now": a decision from the future would sort above what the visitor does.
    const at = new Date(later < SAMPLE_START ? later : arrived + 2 * 3_600_000).toISOString();
    s = { ...s, me: who.id, matters: { ...s.matters, [i.id]: { ...s.matters[i.id], assignee: who.name } } };
    const level = s.matters[i.id].run.conflicts.level;
    if (level === "Review") s = saveNote(s, i.id, "Former matter reviewed by the partner: unrelated (sample note).").s;
    const outcome = level === "Hard" ? "declined" : n % 7 === 4 ? "info" : n % 9 === 8 ? "declined" : "approved";
    s = decide(s, i.id, outcome, { ackConflict: true, verifiedDates: true }).s;
    const m = s.matters[i.id];
    s = { ...s, matters: { ...s.matters, [i.id]: { ...m, decision: m.decision && { ...m.decision, at } } }, audit: s.audit.map((a) => (a.ref === i.id ? { ...a, at } : a)) };
  });
  const audit = [...s.audit].sort((a, b) => a.at.localeCompare(b.at)).map((a, n) => ({ ...a, id: n + 1 }));
  return {
    ...s, me: null, clockOrigin: Date.now(), audit, onboarding: { dismissed: false, steps: {} },
    notices: [
      { id: 2, at: "2026-12-01T12:55:00.000Z", title: "Hearing in 9 days", body: "Lena Hartmann has a scheduled eviction hearing (sample).", href: "/app/matter/?id=S-05", read: false },
      { id: 1, at: "2026-12-01T09:00:00.000Z", title: "Hard conflict", body: "Tomasz Wren names a current client as the opposing party.", href: "/app/matter/?id=S-02", read: false },
    ],
  };
}
