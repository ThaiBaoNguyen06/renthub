import type { Metadata } from "next";
import { ViewingList } from "@/components/viewing-list";
import { requireRole } from "@/lib/auth";
import { listViewings } from "@/services/viewing-service";
import { AgentShell } from "../_components/agent-shell";

export const metadata: Metadata = { title: "Lịch hẹn xem nhà", robots: { index: false } };

export default function AgentViewingsPage() {
  return (
    <AgentShell title="Lịch hẹn xem nhà" active="viewings">
      <Viewings />
    </AgentShell>
  );
}

// Only viewings on listings this Agent manages (the service filters).
async function Viewings() {
  const agent = await requireRole("agent");
  return <ViewingList {...await listViewings(agent)} side="agent" />;
}
