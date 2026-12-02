import { Suspense } from "react";
import { QueuePage } from "@/components/app/pages/queue";
export const metadata = { title: "Intake queue · LegalIntake AI demo" };
export default function Page() {
  return <Suspense><QueuePage /></Suspense>;
}
