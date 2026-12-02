"use client";
import { useState } from "react";
import { Button, ErrorBox } from "@/components/kit/ui";
import { ResetDialog } from "@/components/app/parts";
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <main className="mx-auto max-w-lg space-y-3 p-6">
      <h1 className="text-3xl">Something went wrong</h1>
      <ErrorBox onRetry={reset}>This screen could not be shown. Your saved demo data may be damaged.</ErrorBox>
      <Button variant="outline" onClick={() => setAsking(true)}>Reset demo data</Button>
      <ResetDialog open={asking} onClose={() => setAsking(false)} />
    </main>
  );
}
