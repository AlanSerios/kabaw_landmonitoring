"use client";

import { useEffect, useState } from "react";
import { useRive } from "@rive-app/react-canvas";
import { RuntimeLoader } from "@rive-app/canvas";
import Image from "next/image";

export type KabiMode = "welcome" | "scanning" | "result" | "unavailable";

const expressions = {
  welcome: { pose: 0, mood: 1 },
  scanning: { pose: 19, mood: 0 },
  result: { pose: 21, mood: 1 },
  unavailable: { pose: 26, mood: 0 },
};

RuntimeLoader.setWasmUrl("/kabi-runtime.wasm");

export default function KabiMascot({ mode, label }: { mode: KabiMode; label: string }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);
  const [failed, setFailed] = useState(false);
  const { rive, RiveComponent } = useRive({
    src: "/kabi.riv",
    stateMachine: "Kabi",
    autoplay: true,
    onLoadError: () => setFailed(true),
  });

  useEffect(() => {
    if (!rive) return;
    const inputs = rive.stateMachineInputs("Kabi") ?? [];
    const expression = expressions[mode];
    for (const input of inputs) {
      if (input.name === "pose") input.value = expression.pose;
      if (input.name === "mood") input.value = expression.mood;
      if (input.name === "glasses") input.value = false;
      if (input.name === "shirt") input.value = true;
      // The mascot editor defines green as skin index 4.
      if (input.name === "color") input.value = 4;
    }
    if (reducedMotion) rive.pause();
    else rive.play();
  }, [rive, mode, reducedMotion]);

  return (
    <button
      type="button"
      className="relative h-36 w-32 shrink-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 md:h-44 md:w-44"
      aria-label={label}
      onClick={() => {
        if (!reducedMotion) rive?.stateMachineInputs("Kabi")?.find(input => input.name === "hi")?.fire();
      }}
      data-kabi-mode={mode}
      data-kabi-ready={!!rive && !failed && !reducedMotion}
    >
      {(!rive || failed || reducedMotion) && (
        <Image src="/uni_kuyawkabaw_mascot.svg" alt="" fill className="object-contain" />
      )}
      <div className={failed || reducedMotion || !rive ? "absolute inset-0 invisible" : "absolute inset-0"} aria-hidden="true">
        <RiveComponent className="h-full w-full pointer-events-none" />
      </div>
    </button>
  );
}

