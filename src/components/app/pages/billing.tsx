"use client";
import { Badge, Button, Card, PageHeader } from "@/components/kit/ui";
import { Meter } from "@/components/kit/charts";
import { useToast } from "@/components/kit/toast";
import { useWorkspace } from "../workspace";

const PLANS = [
  { id: "solo", name: "Solo", price: 0, leads: 30, seats: 1, blurb: "One lawyer taking their own inquiries." },
  { id: "firm", name: "Small firm", price: 59, leads: 300, seats: 8, blurb: "A small firm with an intake desk." },
  { id: "group", name: "Practice group", price: 149, leads: 1500, seats: 25, blurb: "Several practice groups." },
];
const CURRENT = "firm";
export function BillingPage() {
  const { s } = useWorkspace();
  const toast = useToast();
  const plan = PLANS.find((p) => p.id === CURRENT)!;
  const month = s.order.filter((i) => s.matters[i].received.startsWith("2026-11")).length;
  return (
    <>
      <PageHeader title="Usage and billing" sub="Simulated: invented plans and prices to show the screen. No card is asked for, nothing is charged and this demo is not for sale at these prices." />
      <Card>
        <h2 className="flex flex-wrap items-center gap-2">Current plan: {plan.name} <Badge>simulated</Badge></h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div><p className="num mb-1 text-sm">Inquiries checked in November (sample): {month} of {plan.leads}</p><Meter value={month} max={plan.leads} label="Inquiries checked in November" /></div>
          <div><p className="num mb-1 text-sm">Seats: {s.members.length} of {plan.seats}</p><Meter value={s.members.length} max={plan.seats} label="Seats used" /></div>
        </div>
      </Card>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">{PLANS.map((p) => (
        <li key={p.id}><Card className="flex h-full flex-col"><h2 className="flex items-center gap-2">{p.name}{p.id === CURRENT && <Badge tone="ok">Current</Badge>}</h2><p className="num mt-1 text-2xl">US${p.price}<span className="text-sm text-muted-foreground"> / month</span></p><p className="mt-1 flex-1 text-sm text-muted-foreground">{p.blurb} {p.leads} inquiries, {p.seats} seat(s).</p>
          <Button className="mt-3" variant="outline" disabled={p.id === CURRENT} onClick={() => toast("Plan changes are not available in this demo. Nothing was charged.", { tone: "info" })}>{p.id === CURRENT ? "Your plan" : `Try switching to ${p.name}`}</Button></Card></li>
      ))}</ul>
    </>
  );
}
