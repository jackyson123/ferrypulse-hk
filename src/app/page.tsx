import FerryPulseApp from "@/components/FerryPulseApp";
import { loadFerryData } from "@/lib/ferry/feed";

export const dynamic = "force-dynamic";

export default async function Page() {
  const dataset = await loadFerryData(Date.now());
  return <FerryPulseApp dataset={dataset} />;
}
