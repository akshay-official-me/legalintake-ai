import { Suspense } from "react";
import { ShareView } from "@/components/share-view";
export const metadata = { title: "Shared summary · LegalIntake AI demo", robots: { index: false } };
export default function Page() {
  return <Suspense><ShareView /></Suspense>;
}
