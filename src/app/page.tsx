import { SiteShell } from "@/components/kit/site-shell";
import { LegalIntake } from "@/components/legalintake";

export default function Home() {
  return (
    <SiteShell name="LegalIntake AI" tagline="Legal intake with attorney approval · portfolio demo" repo="https://github.com/akshay-official-me/legalintake-ai">
      <LegalIntake />
    </SiteShell>
  );
}
