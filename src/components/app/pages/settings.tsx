"use client";
import { useState } from "react";
import { Button, Card, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { saveSettings } from "@/lib/actions";
import { allowed } from "@/lib/db";
import { ResetDialog, RoleNote } from "../parts";
import { useAct, useWorkspace } from "../workspace";

export function SettingsPage() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const edit = allowed(s, "edit"), canReset = allowed(s, "reset");
  const [f, setF] = useState(s.settings);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <PageHeader title="Settings" sub="Saved in this browser only." />
      <RoleNote need="edit" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2>Intake desk</h2>
          <form className="mt-3 space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); act((x) => saveSettings(x, f), "Settings saved"); }}>
            <Field label="Desk name"><input className={inputCls} maxLength={60} readOnly={!edit} value={f.desk} onChange={(e) => setF({ ...f, desk: e.target.value })} /></Field>
            <Field label="Conflicts escalation contact" hint="Named in the next step of a hard-conflict memo. Memos you have edited are kept."><input className={inputCls} maxLength={60} readOnly={!edit} value={f.partner} onChange={(e) => setF({ ...f, partner: e.target.value })} /></Field>
            <Button type="submit" disabled={!edit}>Save settings</Button>
          </form>
        </Card>
        <div className="space-y-4">
          <AIModePanel />
          <Card>
            <h2>Demo data</h2>
            <p className="mt-1 text-sm text-muted-foreground">Reset removes your inquiries, memos, decisions and rules from this browser and restores the sample workspace.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="danger" disabled={!canReset} onClick={() => setConfirm(true)}>Reset demo data</Button>
              <Button variant="outline" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: false } }))}>Show the first-run guide again</Button>
            </div>
            {!canReset && <p className="mt-2 text-xs text-muted-foreground">Only a partner can reset.</p>}
          </Card>
        </div>
      </div>
      <ResetDialog open={confirm} onClose={() => setConfirm(false)} />
    </>
  );
}
