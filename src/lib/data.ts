// Everything here is fictional: the firm, the clients, the prospects and the matters. No real person or company is described.
export const FIRM = "Harlow & Pryce LLP";
/** Fixed "today" so every sample deadline is deterministic and testable. Custom intakes use it too. */
export const SAMPLE_TODAY = "2026-12-01";

export type MatterTypeId = "injury" | "contract" | "employment" | "tenancy" | "immigration" | "defamation";
export type MatterType = { id: MatterTypeId; label: string; days: number; anchor: string; keyLabel: string };
/** Illustrative periods for the demo only. They are NOT a statement of law in any jurisdiction. */
export const MATTER_TYPES: MatterType[] = [
  { id: "injury", label: "Personal injury", days: 730, anchor: "incident date", keyLabel: "Date of the incident" },
  { id: "contract", label: "Contract dispute", days: 2190, anchor: "breach date", keyLabel: "Date of the alleged breach" },
  { id: "employment", label: "Employment claim", days: 180, anchor: "decision date", keyLabel: "Date of the employer's decision" },
  { id: "tenancy", label: "Landlord and tenant", days: 365, anchor: "incident date", keyLabel: "Date of the incident" },
  { id: "immigration", label: "Immigration appeal", days: 30, anchor: "decision date", keyLabel: "Date on the decision letter" },
  { id: "defamation", label: "Defamation", days: 365, anchor: "publication date", keyLabel: "Date of publication" },
];

export type Role = "current" | "former" | "adverse";
export type ClientEntry = { name: string; role: Role; matter: string; against?: string };
/** The firm's sample conflicts list. A real check must search the firm's full records, not a list like this. */
export const CLIENTS: ClientEntry[] = [
  { name: "Brightwater Marine LLC", role: "current", matter: "HP-24-0118 Charter dispute" },
  { name: "Orchard & Vale Foods", role: "current", matter: "HP-25-0302 Supplier contract" },
  { name: "Penhallow Logistics", role: "current", matter: "HP-26-0071 Freight claim" },
  { name: "Dr. Imara Okafor", role: "current", matter: "HP-26-0140 Practice lease" },
  { name: "Nordkamp Software GmbH", role: "current", matter: "HP-25-0219 License audit" },
  { name: "Corvane Holdings", role: "former", matter: "HP-22-0090 Acquisition (closed 2023)" },
  { name: "Tessellate Retail Inc", role: "former", matter: "HP-23-0211 Employment advice (closed 2024)" },
  { name: "Gannet Freight Services", role: "adverse", matter: "HP-26-0071 Freight claim", against: "Penhallow Logistics" },
  { name: "Rylance Property Group", role: "adverse", matter: "HP-26-0140 Practice lease", against: "Dr. Imara Okafor" },
  { name: "Marlow Dental Partners", role: "adverse", matter: "HP-24-0305 Referral fees", against: "Dr. Imara Okafor" },
];

/** The parts of the checks a partner can change. Periods are illustrative, not law. */
export type Rules = { periods: Record<MatterTypeId, number>; criticalDays: number; urgentDays: number; hearingCriticalDays: number; hearingUrgentDays: number; maxEdits: number; list: ClientEntry[] };
export const DEFAULT_RULES: Rules = {
  periods: Object.fromEntries(MATTER_TYPES.map((m) => [m.id, m.days])) as Record<MatterTypeId, number>,
  criticalDays: 14, urgentDays: 60, hearingCriticalDays: 14, hearingUrgentDays: 45, maxEdits: 2, list: [],
};

export type Intake = {
  id: string; received: string; name: string; email: string; matterType: MatterTypeId;
  keyDate: string; adverse: string; description: string; hearingDate: string; safety: boolean; sample: boolean;
};
DEFAULT_RULES.list = CLIENTS;
export const INTAKES: Intake[] = [
  { id: "S-01", received: "2026-12-01 07:40", name: "Joanna Reyes", email: "joanna.reyes@mailbox.example", matterType: "injury", keyDate: "2024-12-09", adverse: "Gannet Freight Services", hearingDate: "", safety: false, sample: true,
    description: "On 9 December 2024 a delivery truck reversed into me in the parking lot of my workplace. I broke my wrist and was off work for eleven weeks. The driver's employer has stopped answering my emails. I have my hospital records and a photo of the truck's license plate." },
  { id: "S-02", received: "2026-12-01 08:05", name: "Tomasz Wren", email: "tomasz@harborlanebakery.example", matterType: "contract", keyDate: "2026-09-14", adverse: "Orchard & Vale Foods", hearingDate: "", safety: false, sample: true,
    description: "Orchard & Vale agreed in writing to buy 400 loaves a week from my bakery and stopped ordering in September without notice. I want to know whether I can claim for the lost orders and the flour I had already bought." },
  { id: "S-03", received: "2026-12-01 08:32", name: "Ayesha Moyo", email: "ayesha.moyo@mailbox.example", matterType: "employment", keyDate: "2026-10-30", adverse: "Tesselate Retail Incorporated", hearingDate: "", safety: false, sample: true,
    description: "I was dismissed on 30 October 2026 after raising a complaint about unpaid overtime with my store manager. I was told my position was eliminated, but they hired someone for the same job two weeks later. I have the emails about the overtime." },
  { id: "S-04", received: "2026-12-01 09:10", name: "Daniel Osei", email: "daniel.osei@mailbox.example", matterType: "immigration", keyDate: "2026-11-20", adverse: "State Immigration Agency (sample)", hearingDate: "", safety: false, sample: true,
    description: "My application to adjust status was denied by a letter dated 20 November 2026. The letter says I can appeal but I did not understand the deadline. I have lived here for nine years and my two children go to school here." },
  { id: "S-05", received: "2026-12-01 09:48", name: "Lena Hartmann", email: "lena.hartmann@mailbox.example", matterType: "tenancy", keyDate: "2026-02-15", adverse: "Rylance Property Group", hearingDate: "2026-12-10", safety: false, sample: true,
    description: "My landlord has been trying to end my lease since the heating failed in February 2026 and has now served court papers. There is an eviction hearing scheduled for 10 December 2026. I have photos of the water damage and my rent receipts." },
  { id: "S-06", received: "2026-12-01 10:15", name: "Kofi Adjei", email: "kofi.adjei@mailbox.example", matterType: "contract", keyDate: "", adverse: "", hearingDate: "", safety: false, sample: true,
    description: "A supplier has not delivered what we paid for. I am not sure when it started or what exactly the contract says, I would need to check with my business partner. Can someone call me?" },
];
