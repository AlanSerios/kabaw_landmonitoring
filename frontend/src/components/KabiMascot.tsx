"use client";

import { useEffect, useState } from "react";
import { useRive } from "@rive-app/react-canvas";
import { RuntimeLoader } from "@rive-app/canvas";
import { useTheme } from "next-themes";
import Image from "next/image";
import { cx } from "@/utils/cx";

export type KabiMode = "welcome" | "thinking" | "proud" | "scanning" | "result" | "unavailable";

const expressions: Record<KabiMode, { pose: number; mood: number; trigger?: "hi" | "jump" }> = {
  welcome: { pose: 1, mood: 1, trigger: "hi" }, // wave + happy
  thinking: { pose: 26, mood: 0 }, // listen + neutral
  proud: { pose: 21, mood: 1 }, // presentLeft + happy
  scanning: { pose: 19, mood: 0 }, // thinking + neutral
  result: { pose: 7, mood: 1, trigger: "jump" }, // celebrate + happy
  unavailable: { pose: 20, mood: 4 }, // shrug + surprised/sad
};

RuntimeLoader.setWasmUrl("/kabi-runtime.wasm");

export default function KabiMascot({
  mode = "welcome",
  label = "Kabi",
  headOnly = false,
  className,
}: {
  mode?: KabiMode;
  label?: string;
  headOnly?: boolean;
  className?: string;
}) {
  const { resolvedTheme } = useTheme();
  const [reducedMotion, setReducedMotion] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  const { rive, RiveComponent } = useRive({
    src: "/kabi.riv",
    stateMachines: "Kabi",
    autoplay: true,
    onLoad: () => setLoaded(true),
    onLoadError: () => setFailed(true),
  });

  useEffect(() => {
    if (!rive || !loaded) return;
    const inputs = rive.stateMachineInputs("Kabi") ?? [];
    const expression = expressions[mode];
    const isDark = resolvedTheme !== "light";

    for (const input of inputs) {
      if (input.name === "pose") input.value = expression.pose;
      if (input.name === "mood") input.value = expression.mood;
      if (input.name === "glasses") input.value = false;
      if (input.name === "shirt") input.value = false;
      if (input.name === "headOnly") input.value = headOnly;
      if (input.name === "outline") input.value = isDark;
      // Green skin index 4 matches #2c9a66 body / #8bd6ad belly
      if (input.name === "color") input.value = 4;
    }

    if (reducedMotion) {
      rive.pause();
    } else {
      rive.play();
      if (expression.trigger) {
        const trig = inputs.find((i) => i.name === expression.trigger);
        window.setTimeout(() => trig?.fire(), 180);
      }
    }
  }, [rive, loaded, mode, headOnly, reducedMotion, resolvedTheme]);

  const showStatic = !rive || !loaded || failed || reducedMotion;
  const fallbackSrc = headOnly ? "/kabi-head.svg" : "/kabi-green.svg";

  return (
    <button
      type="button"
      className={cx(
        "relative shrink-0 select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kabaw-green)]",
        className ?? (headOnly ? "size-14" : "h-32 w-28"),
      )}
      aria-label={label}
      onClick={() => {
        if (!reducedMotion) {
          rive?.stateMachineInputs("Kabi")?.find((input) => input.name === "poke")?.fire();
        }
      }}
      data-kabi-mode={mode}
      data-kabi-ready={!showStatic}
    >
      {showStatic && (
        <Image src={fallbackSrc} alt="" fill priority className="object-contain p-1" />
      )}
      <div
        className={cx("absolute inset-0", showStatic && "invisible")}
        aria-hidden="true"
      >
        <RiveComponent className="pointer-events-none h-full w-full" />
      </div>
    </button>
  );
}
