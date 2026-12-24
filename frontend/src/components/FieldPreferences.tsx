"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import {
  RiBellLine,
  RiCloudy2Line,
  RiMoonLine,
  RiNotificationOffLine,
  RiPaletteLine,
  RiRadarLine,
  RiSmartphoneLine,
  RiSunLine,
  RiTimeLine,
  RiTranslate2,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { useAppStore } from "@/store";
import { KABAW_RELEASE } from "@/lib/version";

type Prefs = { haptics: boolean; rainAlerts: boolean; reminders: boolean; rainMm: number; time: string };
const defaults: Prefs = { haptics: true, rainAlerts: false, reminders: false, rainMm: 10, time: "08:00" };
function getPrefs(): Prefs {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem("kabaw:preferences") || "{}") };
  } catch {
    return defaults;
  }
}

export function FieldFeedback() {
  useEffect(() => {
    const vibrate = () => {
      try {
        if (getPrefs().haptics && "vibrate" in navigator) navigator.vibrate(8);
      } catch {}
    };
    const target = (e: Event) => e.target instanceof Element && e.target.closest("[data-haptic]");
    const onPointerDown = (e: PointerEvent) => {
      if (e.isPrimary && target(e)) vibrate();
    };
    const onKeyboardClick = (e: MouseEvent) => {
      if (e.detail === 0 && target(e)) vibrate();
    };
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("click", onKeyboardClick, { passive: true });
    const unsub = useAppStore.subscribe((next, prev) => {
      if (next.farmPin !== prev.farmPin || next.outlineClosed !== prev.outlineClosed || next.farmDraft?.boundary !== prev.farmDraft?.boundary) vibrate();
    });
    const notifyOnce = (key: string, title: string, message: string) => {
      try {
        if (localStorage.getItem(`kabaw:sent:${key}`)) return;
        localStorage.setItem(`kabaw:sent:${key}`, "true");
      } catch {}
      useAppStore.getState().addNotification({ type: "info", title, message });
      useAppStore.getState().setToastMessage({ type: "info", title, text: message });
      try {
        if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body: message, tag: `kabaw-${key}` });
      } catch {}
    };
    const checkRain = () => {
      const prefs = getPrefs();
      if (!prefs.rainAlerts) return;
      const state = useAppStore.getState();
      const field = state.monitoredBases.find((f) => f.id === state.primaryBaseId) ?? state.monitoredBases[0];
      if (!field) return;
      const ceb = state.farmerLanguage === "ceb";
      try {
        const key = `kabaw-weather-${field.lat.toFixed(4)}-${field.lng.toFixed(4)}`;
        const forecast = JSON.parse(localStorage.getItem(key) || "null");
        const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
        const first = forecast?.days?.[0];
        if (first?.date !== today || typeof first.rain !== "number" || first.rain < prefs.rainMm) return;
        const message = ceb
          ? `${first.rain} mm nga ulan ang gipaabot duol sa ${field.name} karon. Susiha ang uma ug mga pahibalo sa PAGASA.`
          : `${first.rain} mm forecast near ${field.name} today. Check your field and official advisories.`;
        notifyOnce(`rain-${field.id}-${today}`, ceb ? "Pahibalo sa ulan" : "Rain forecast", message);
      } catch {}
    };
    const checkReminder = () => {
      const prefs = getPrefs();
      if (!prefs.reminders) return;
      const ceb = useAppStore.getState().farmerLanguage === "ceb";
      const now = new Date();
      const today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
      const hm = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit" });
      if (hm !== prefs.time) return;
      notifyOnce(
        `field-check-${today}`,
        ceb ? "Oras na sa pagsusi sa uma" : "Time to check your field",
        ceb ? "Dugangi og mubo nga nota ang imong nakita sa uma karon." : "Add a short field note about what you see today.",
      );
    };
    const onForecast = (event: Event) => {
      const { name, rain } = ((event as CustomEvent).detail || {}) as { name?: string; rain?: number };
      const prefs = getPrefs();
      if (!prefs.rainAlerts || typeof rain !== "number" || rain < prefs.rainMm) return;
      const state = useAppStore.getState();
      const ceb = state.farmerLanguage === "ceb";
      const field = state.monitoredBases.find((f) => f.name === name);
      const id = field?.id ?? name ?? "field";
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
      notifyOnce(
        `rain-${id}-${today}`,
        ceb ? "Pahibalo sa ulan" : "Rain forecast",
        ceb
          ? `${rain} mm nga ulan ang gipaabot duol sa ${name || "imong uma"} karon. Susiha ang uma ug mga pahibalo sa PAGASA.`
          : `${rain} mm forecast near ${name || "your selected field"} today. Check your field and official advisories.`,
      );
    };
    window.addEventListener("kabaw:forecast", onForecast);
    const check = () => {
      checkRain();
      checkReminder();
    };
    const interval = window.setInterval(check, 30000);
    check();
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("click", onKeyboardClick);
      window.removeEventListener("kabaw:forecast", onForecast);
      window.clearInterval(interval);
      unsub();
    };
  }, []);
  return null;
}

export default function FieldPreferences() {
  const [prefs, setPrefs] = useState<Prefs>(defaults);
  const [ready, setReady] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const { theme, setTheme } = useTheme();
  const farmerLanguage = useAppStore((s) => s.farmerLanguage);
  const scanRadius = useAppStore((s) => s.scanRadius);
  const ceb = farmerLanguage === "ceb";

  useEffect(() => {
    const id = window.setTimeout(() => {
      setPrefs(getPrefs());
      setPermission("Notification" in window ? Notification.permission : "unsupported");
      setReady(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const save = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const n = { ...p, ...patch };
      try {
        localStorage.setItem("kabaw:preferences", JSON.stringify(n));
      } catch {}
      return n;
    });

  const request = async () => {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      setPermission(Notification.permission);
    }
  };

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-[760px] py-6 text-body-regular text-text-secondary" aria-busy="true">
        {ceb ? "Giandam ang mga setting…" : "Loading settings…"}
      </div>
    );
  }

  const currentTheme = theme === "light" || theme === "dark" || theme === "system" ? theme : "dark";

  return (
    <section className="mx-auto flex w-full max-w-[760px] flex-col gap-5 pb-8">
      <header className="flex flex-col gap-1 px-1">
        <span className="text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary">KABAW</span>
        <h1 className="text-title-1-medium text-text-primary">{ceb ? "Mga Setting" : "Settings"}</h1>
        <p className="text-body-regular text-text-secondary">
          {ceb ? "Mga kontrol para sa imong pagsusi sa uma ug mga pahibalo." : "Controls for your field checks, alerts, and display."}
        </p>
      </header>

      {/* Appearance & Language — iOS 16 grouped inset list */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-tertiary">
            {ceb ? "Panagway ug Pinulongan" : "Appearance & Language"}
          </h2>
          <RiPaletteLine className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
        </div>
        <div className="rounded-[26px] bg-background-secondary-default p-1">
          <div className="flex flex-col divide-y divide-separator-border rounded-[22px] bg-background-inner-default shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  {currentTheme === "dark" ? <RiMoonLine className="size-5" aria-hidden /> : <RiSunLine className="size-5" aria-hidden />}
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Tema sa screen" : "Theme"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb ? "Pilia ang hayag, ngitngit, o awtomatiko sa device." : "Match your device or choose light or dark."}
                  </p>
                </div>
              </div>
              <SegmentedControl
                aria-label={ceb ? "Tema sa screen" : "Appearance"}
                selectedKeys={new Set([currentTheme])}
                onSelectionChange={(keys) => {
                  const next = [...keys][0];
                  if (next === "light" || next === "dark" || next === "system") setTheme(next);
                }}
              >
                <SegmentedControlItem id="light">{ceb ? "Hayag" : "Light"}</SegmentedControlItem>
                <SegmentedControlItem id="dark">{ceb ? "Ngitngit" : "Dark"}</SegmentedControlItem>
                <SegmentedControlItem id="system">Device</SegmentedControlItem>
              </SegmentedControl>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  <RiTranslate2 className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Pinulongan" : "Language"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb ? "Gamiton sa tanang panid sa KABAW." : "Applied across all KABAW views."}
                  </p>
                </div>
              </div>
              <SegmentedControl
                aria-label={ceb ? "Pinulongan" : "Language"}
                selectedKeys={new Set([farmerLanguage])}
                onSelectionChange={(keys) => {
                  const next = [...keys][0];
                  if (next === "ceb" || next === "en") useAppStore.getState().setFarmerLanguage(next);
                }}
              >
                <SegmentedControlItem id="en">English</SegmentedControlItem>
                <SegmentedControlItem id="ceb">Bisaya</SegmentedControlItem>
              </SegmentedControl>
            </div>
          </div>
        </div>
      </section>

      {/* Reminders & Alerts — iOS 16 grouped inset list with smooth row reveals & footer footnote */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-tertiary">
            {ceb ? "Mga Pahinumdom" : "Reminders & Alerts"}
          </h2>
          <Chip variant="caption" color={permission === "granted" ? "lime" : "neutral"}>
            {permission === "granted" ? (ceb ? "Aktibo" : "Enabled") : ceb ? "Browser" : "Local"}
          </Chip>
        </div>
        <div className="rounded-[26px] bg-background-secondary-default p-1">
          <div className="flex flex-col rounded-[22px] bg-background-inner-default shadow-card">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  <RiTimeLine className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Adlaw-adlaw nga pagsusi sa uma" : "Daily field check"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb ? "Pahinumdom aron magdugang og nota sa uma." : "Prompt to log a quick daily observation."}
                  </p>
                </div>
              </div>
              <Switch
                aria-label={ceb ? "Adlaw-adlaw nga pagsusi sa uma" : "Daily field check"}
                isSelected={prefs.reminders}
                onChange={(checked) => save({ reminders: checked })}
              />
            </div>

            <AnimatePresence initial={false}>
              {prefs.reminders && (
                <motion.div
                  key="reminder-time-row"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                  className="overflow-hidden"
                >
                  <label className="flex items-center justify-between gap-3 border-t border-separator-border px-4 py-3">
                    <span className="text-body-medium text-text-secondary">{ceb ? "Oras sa pahinumdom" : "Reminder time"}</span>
                    <input
                      data-haptic
                      type="time"
                      value={prefs.time}
                      onChange={(e) => save({ time: e.target.value })}
                      className="min-h-[36px] rounded-full border-0 bg-[rgb(120_120_128/0.12)] px-3.5 py-1.5 text-body-medium text-text-primary tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:bg-[rgb(120_120_128/0.24)]"
                    />
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-separator-border px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  <RiCloudy2Line className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Pahibalo kon kusog ang ulan" : "Rain forecast alert"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb ? "Magpahibalo kon molapas sa limit ang gipaabot nga ulan." : "Notify when forecast rainfall exceeds your threshold."}
                  </p>
                </div>
              </div>
              <Switch
                aria-label={ceb ? "Pahibalo kon kusog ang ulan" : "Rain forecast alert"}
                isSelected={prefs.rainAlerts}
                onChange={(checked) => save({ rainAlerts: checked })}
              />
            </div>

            <AnimatePresence initial={false}>
              {prefs.rainAlerts && (
                <motion.div
                  key="rain-threshold-row"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                  className="overflow-hidden"
                >
                  <label className="flex items-center justify-between gap-3 border-t border-separator-border px-4 py-3">
                    <span className="text-body-medium text-text-secondary">{ceb ? "Limit sa ulan (mm/adlaw)" : "Rain threshold (mm/day)"}</span>
                    <input
                      data-haptic
                      type="number"
                      min="1"
                      max="100"
                      value={prefs.rainMm}
                      onChange={(e) => save({ rainMm: Math.max(1, Number(e.target.value) || 1) })}
                      className="min-h-[36px] w-24 rounded-full border-0 bg-[rgb(120_120_128/0.12)] px-3.5 py-1.5 text-right text-body-medium text-text-primary tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:bg-[rgb(120_120_128/0.24)]"
                    />
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center border-t border-separator-border px-4 py-3.5">
              <Button
                type="button"
                variant="secondary"
                size="medium"
                leadingIcon={permission === "unsupported" ? RiNotificationOffLine : RiBellLine}
                onClick={request}
                disabled={permission === "granted" || permission === "unsupported"}
                className="rounded-full! px-4"
              >
                {permission === "granted"
                  ? ceb
                    ? "Gitugotan na ang mga pahibalo"
                    : "Notifications allowed"
                  : permission === "unsupported"
                    ? ceb
                      ? "Walay browser notification niini nga device"
                      : "Browser notifications unavailable"
                    : ceb
                      ? "Tugoti ang mga pahibalo sa browser"
                      : "Allow browser notifications"}
              </Button>
            </div>
          </div>
        </div>
        <p className="px-3.5 pt-0.5 text-caption-1-regular leading-relaxed text-text-tertiary">
          {ceb
            ? "Ang mga pahinumdom mogana samtang abli ang browser ug mahimong mohunong kon sirado ang KABAW."
            : "Reminders use the open browser and may pause in the background or when KABAW is closed. This app does not use a push service."}
        </p>
      </section>

      {/* Touch & Field Data — iOS 16 grouped inset list */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-tertiary">
            {ceb ? "Device ug Datos sa Uma" : "Device & Satellite Data"}
          </h2>
          <RiRadarLine className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
        </div>
        <div className="rounded-[26px] bg-background-secondary-default p-1">
          <div className="flex flex-col divide-y divide-separator-border rounded-[22px] bg-background-inner-default shadow-card">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  <RiSmartphoneLine className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Vibration kon suportado" : "Touch feedback"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb
                      ? "Mubo nga vibration sa pagpindot kon suportado sa device."
                      : "Subtle haptic vibration on supported devices (skipped on iOS browsers)."}
                  </p>
                </div>
              </div>
              <Switch
                aria-label={ceb ? "Vibration kon suportado" : "Vibration where supported"}
                isSelected={prefs.haptics}
                onChange={(checked) => save({ haptics: checked })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-foreground-icon-primary">
                  <RiRadarLine className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{ceb ? "Sukod sa satellite scan" : "Satellite scan radius"}</p>
                  <p className="text-caption-1-regular text-text-secondary">
                    {ceb ? "Gamiton kon pin lang (walay utlanan) ang uma." : "Used for single-pin fields without a drawn boundary."}
                  </p>
                </div>
              </div>
              <SegmentedControl
                aria-label={ceb ? "Sukod sa satellite scan" : "Satellite scan radius"}
                selectedKeys={new Set([String(scanRadius)])}
                onSelectionChange={(keys) => {
                  const next = Number([...keys][0]);
                  if (Number.isFinite(next)) useAppStore.getState().setScanRadius(next);
                }}
              >
                {[25, 50, 100, 150, 250].map((v) => (
                  <SegmentedControlItem key={v} id={String(v)}>
                    {v}m
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          </div>
        </div>
      </section>
      <p className="px-3.5 text-caption-1-regular text-text-tertiary">
        KABAW {KABAW_RELEASE.version} · Build {KABAW_RELEASE.build}
      </p>
    </section>
  );
}
