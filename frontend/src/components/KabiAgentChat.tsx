"use client";

import { AgentChat } from "@/components/application/agent-chat/agent-chat";
import { useAppStore } from "@/store";

const COMMUNITY_CENTERS = [
  { name: "Miarayon", lat: 8.0219, lng: 124.7904 },
  { name: "San Miguel", lat: 8.0086, lng: 124.7521 },
];

function formatIndex(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : "not available";
}

export default function KabiAgentChat({
  resetNonce = 0,
  queuedPrompt = null,
}: {
  resetNonce?: number;
  queuedPrompt?: { id: number; text: string } | null;
} = {}) {
  const { selectedLocation, scanResult, scanRadius, language } = useAppStore();

  const knownCommunity = selectedLocation && COMMUNITY_CENTERS.find(
    (community) => community.lat === selectedLocation.lat && community.lng === selectedLocation.lng,
  );
  const area = knownCommunity ? `${knownCommunity.name}, Talakag` : selectedLocation ? "the selected map area" : "no area selected yet";
  const history = scanResult?.history;
  const periods = Array.isArray(history)
    ? history
    : [...(history?.years ?? []), ...(history?.months ?? []), ...(history?.days ?? [])];
  const latest = periods.findLast((period: { ndvi?: unknown }) => Number.isFinite(period.ndvi));

  const context = [
    `Selected area: ${area}.`,
    `Scan radius: ${scanRadius} metres.`,
    `Latest NDVI: ${formatIndex(scanResult?.ndvi_score)}.`,
    `Latest NDWI: ${formatIndex(scanResult?.ndwi_score)}.`,
    `Latest available satellite period: ${latest?.date ?? "not available"}.`,
    "These are satellite indicators, not direct soil measurements, disease diagnoses, yield estimates, or a planting recommendation.",
  ].join("\n");

  return (
    <div className="kabi-agent-chat-frame">
      <AgentChat
        contained
        title="Kabi · Farm guide"
        context={context}
        language={language}
        resetNonce={resetNonce}
        queuedPrompt={queuedPrompt}
        className="kabi-agent-chat"
      />
    </div>
  );
}
