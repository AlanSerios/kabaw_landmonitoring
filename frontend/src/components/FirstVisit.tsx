"use client";
import { useState } from "react";
import Image from "next/image";
import { useAppStore } from "@/store";

export default function FirstVisit({ onFinish }: { onFinish: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const ceb = useAppStore((state) => state.farmerLanguage === "ceb");
  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onFinish, 250);
  };
  return (
    <button
      type="button"
      data-haptic
      className={`first-visit ${leaving ? "leaving" : ""}`}
      onClick={enter}
      aria-label={ceb ? "Pindota bisan asa aron ablihan ang KABAW" : "Tap anywhere to open KABAW"}
    >
      <Image src="/uni_kuyawkabaw_mascot.svg" alt="" width={104} height={104} priority />
      <strong>KABAW</strong>
      <span>{ceb ? "Mga nota sa uma ug panahon para sa imong sakahan" : "Field notes and weather for your farm"}</span>
      <small><i /> {ceb ? "Pindota bisan asa aron magpadayon" : "Tap anywhere to continue"}</small>
    </button>
  );
}
