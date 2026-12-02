import { Suspense } from "react";
import { MatterPage } from "@/components/app/pages/matter";
export const metadata = { title: "Matter · LegalIntake AI demo" };
export default function Page() {
  return <Suspense><MatterPage /></Suspense>;
}
