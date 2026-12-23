"use client";

import { SetupProgress } from "./SetupProgress";
import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import {
  RiAddLine,
  RiAlertLine,
  RiArrowRightLine,
  RiCheckLine,
  RiCloudy2Line,
  RiDeleteBinLine,
  RiDropFill,
  RiDropLine,
  RiLeafFill,
  RiMapPin2Line,
  RiMapPinLine,
  RiPlantFill,
  RiPlantLine,
  RiRefreshLine,
  RiSunLine,
} from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { StatusDot } from "@/components/base/badges/status-dot";
import { ProgressTrack } from "@/components/base/progress/progress";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { runAction } from "@/lib/actions";
import { useAppStore, type MonitoredBase, type ScanResult } from "@/store";
import { cx } from "@/utils/cx";

const Kabi = dynamic(() => import("./KabiMascot"), { ssr: false });

export const crops = {
  corn: "Corn / Mais",
  cabbage: "Cabbage / Repolyo",
  potato: "Potato / Patatas",
  carrot: "Carrot / Karot",
  mixed: "Mixed crops",
  other: "Other crop",
};

const stagesEn = {
  planning: "Planning to plant",
  growing: "Growing",
  "near-harvest": "Near harvest",
  harvested: "Harvested",
  unknown: "Not sure",
};

const stagesCeb = {
  planning: "Magtanom pa",
  growing: "Nagtubo",
  "near-harvest": "Hapit na anihon",
  harvested: "Naani na",
  unknown: "Dili sigurado",
};

const waterEn = {
  rainfed: "Rainfed",
  irrigated: "Irrigated",
  limited: "Limited water",
  unknown: "Not sure",
};

const waterCeb = {
  rainfed: "Ulan ra",
  irrigated: "May irigasyon",
  limited: "Kulang sa tubig",
  unknown: "Dili sigurado",
};

const guides: Record<string, { source: string; link: string; check: string; checkCeb: string }> = {
  potato: {
    source: "DA White Potato Production Guide",
    link: "https://cagayanvalley.da.gov.ph/?download_id=475&sdm_process_download=1",
    check: "Check maturity and foliage with your usual field inspection.",
    checkCeb: "Susiha ang pagkahamtong ug mga dahon pinaagi sa imong naandang pagtan-aw sa uma.",
  },
  cabbage: {
    source: "ATI Cabbage Production Guide",
    link: "https://ati2.da.gov.ph/ati-7/content/sites/default/files/users/user16/Cabbage%20Production%20Guide.pdf",
    check: "Check head firmness and maturity before deciding to harvest.",
    checkCeb: "Susiha ang kagahi ug pagkahamtong sa repolyo sa dili pa magdesisyon nga moani.",
  },
  corn: {
    source: "DA Yellow Corn Industry Roadmap",
    link: "https://www.da.gov.ph/wp-content/uploads/2023/05/Philippine-Yellow-Corn-Industry-Roadmap.pdf",
    check: "Check the variety and growth stage with your agricultural technician.",
    checkCeb: "Susiha ang barayti ug kahimtang sa pagtubo uban sa inyong agricultural technician.",
  },
  carrot: {
    source: "ATI High-Value Crop Guides",
    link: "https://sites.google.com/ati.da.gov.ph/knowledge-resource-center/techno-guides/high-value-crops",
    check: "Inspect root readiness and compare it with your planting date.",
    checkCeb: "Susiha ang kahimtang sa gamot ug itandi kini sa petsa sa pagtanom.",
  },
};

type ForecastDay = { date: string; max: number | null; min: number | null; rain: number | null; probability: number | null; wind: number | null };
type Forecast = { days: ForecastDay[]; fetchedAt: string; model: string; cached?: boolean };

function useForecast(lat?: number, lng?: number) {
  const requestKey = lat === undefined || lng === undefined ? "no-field" : `${lat.toFixed(4)}-${lng.toFixed(4)}`;
  const [state, setState] = useState<{ key: string; result: Forecast | null; status: "loading" | "ready" | "unavailable" }>({
    key: "",
    result: null,
    status: "loading",
  });

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    const controller = new AbortController();
    const key = `kabaw-weather-${lat.toFixed(4)}-${lng.toFixed(4)}`;
    const load = async () => {
      try {
        const params = new URLSearchParams({
          latitude: String(lat),
          longitude: String(lng),
          daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max",
          timezone: "Asia/Manila",
          forecast_days: "3",
        });
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Weather unavailable");
        const data = await response.json();
        if (!Array.isArray(data.daily?.time) || !data.daily.time.length) throw new Error("Missing forecast days");
        const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
        const days = data.daily.time.map((date: string, i: number) => ({
          date,
          max: num(data.daily.temperature_2m_max?.[i]),
          min: num(data.daily.temperature_2m_min?.[i]),
          rain: num(data.daily.precipitation_sum?.[i]),
          probability: num(data.daily.precipitation_probability_max?.[i]),
          wind: num(data.daily.wind_speed_10m_max?.[i]),
        }));
        const forecast = { days, fetchedAt: new Date().toISOString(), model: "Open-Meteo" };
        if (controller.signal.aborted) return;
        setState({ key: requestKey, result: forecast, status: "ready" });
        try {
          localStorage.setItem(key, JSON.stringify(forecast));
        } catch {}
      } catch {
        if (controller.signal.aborted) return;
        let cached: Forecast | null = null;
        try {
          const saved = localStorage.getItem(key);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (
              Array.isArray(parsed.days) &&
              parsed.days[0]?.date === new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" }) &&
              parsed.fetchedAt
            ) {
              cached = { ...parsed, cached: true };
            }
          }
        } catch {}
        setState({ key: requestKey, result: cached, status: "unavailable" });
      }
    };
    void load();
    return () => controller.abort();
  }, [lat, lng, requestKey]);

  const status: "loading" | "ready" | "unavailable" = lat === undefined || lng === undefined ? "unavailable" : "loading";
  return state.key === requestKey ? { result: state.result, status: state.status } : { result: null, status };
}

function getScanForField(
  field: MonitoredBase | undefined,
  scanResult: ScanResult | null,
  savedObservations: { lat: number; lng: number; result: ScanResult }[],
): ScanResult | null {
  if (!field) return null;
  if (scanResult && scanResult.lat === field.lat && scanResult.lng === field.lng) {
    return scanResult;
  }
  const saved = savedObservations.find((item) => item.lat === field.lat && item.lng === field.lng);
  return saved?.result ?? null;
}

const weekdayCeb: Record<string, string> = {
  Sun: "Dom",
  Mon: "Lun",
  Tue: "Mar",
  Wed: "Miy",
  Thu: "Huw",
  Fri: "Biy",
  Sat: "Sab",
};

const formatShortWeekday = (date: string, ceb: boolean) => {
  const en = new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: "UTC" }).format(
    new Date(date + "T00:00:00Z"),
  );
  return ceb ? (weekdayCeb[en] ?? en) : en;
};

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(date + "T00:00:00Z"),
  );

const numeric = (n: number | null | undefined, unit: string) => (n == null ? "—" : `${Math.round(n)}${unit}`);

function ForecastStrip({ forecast }: { forecast: Forecast }) {
  const ceb = useAppStore((state) => state.farmerLanguage === "ceb");
  return (
    <div className="grid grid-cols-3 gap-2">
      {forecast.days.slice(0, 3).map((day) => (
        <div
          key={day.date}
          className="flex min-w-0 flex-col items-center gap-1.5 rounded-2lg bg-background-inner-default px-2 py-3 text-center shadow-card"
        >
          <span className="truncate text-caption-1-medium text-text-secondary">{formatDate(day.date)}</span>
          {day.rain == null ? (
            <RiCloudy2Line className="size-5 text-foreground-icon-secondary" aria-hidden />
          ) : day.rain > 0 ? (
            <RiDropLine className="size-5 text-[var(--kabaw-green)]" aria-hidden />
          ) : (
            <RiSunLine className="size-5 text-[var(--kabaw-green)]" aria-hidden />
          )}
          <strong className="text-title-2-medium text-text-primary tabular-nums">{numeric(day.max, "°C")}</strong>
          <small className="text-caption-1-regular text-text-secondary tabular-nums">{numeric(day.rain, " mm")}</small>
          <small className="text-caption-1-regular text-text-tertiary tabular-nums">
            {numeric(day.probability, ceb ? "% ulan" : "% rain")}
          </small>
        </div>
      ))}
    </div>
  );
}

function ForecastPanel({ result, status }: ReturnType<typeof useForecast>) {
  const ceb = useAppStore((state) => state.farmerLanguage === "ceb");
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl bg-background-secondary-default p-2.5">
      <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
        <div>
          <h2 className="text-headline-medium text-text-primary">{ceb ? "Panahon sa sunod 3 ka adlaw" : "Next 3 days"}</h2>
          <p className="text-caption-1-regular text-text-secondary">Open-Meteo</p>
        </div>
        <Chip variant="caption" color="soft">
          {result?.cached ? (ceb ? "Natipig" : "Cached") : "3-day"}
        </Chip>
      </div>
      {result ? (
        <>
          <ForecastStrip forecast={result} />
          <p className="px-1.5 text-caption-1-regular text-text-secondary">
            {result.cached ? (ceb ? "Natipig nga forecast · " : "Saved forecast · ") : ceb ? "Nakuha " : "Retrieved "}
            {new Date(result.fetchedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}
            {ceb ? ". Banabana kini sa panahon sa inyong lugar." : ". Forecast for the surrounding area."}
          </p>
        </>
      ) : (
        <div className="rounded-2lg bg-background-inner-default p-4 text-body-regular text-text-secondary shadow-card" role="status">
          {status === "loading"
            ? ceb
              ? "Gikuha ang forecast…"
              : "Getting the forecast…"
            : ceb
              ? "Walay forecast karon. Tan-awa ang pahibalo sa PAGASA."
              : "Forecast unavailable. Check PAGASA for updates."}
        </div>
      )}
      <div className="px-1">
        <ButtonLink
          variant="secondary"
          size="small"
          href="https://www.pagasa.dost.gov.ph/agri-weather"
          target="_blank"
          rel="noreferrer"
          trailingIcon={RiArrowRightLine}
        >
          {ceb ? "Mga pahibalo sa PAGASA" : "Official PAGASA advisories"}
        </ButtonLink>
      </div>
    </section>
  );
}

function FarmWelcome({ bisaya, onStart, onSkip }: { bisaya: boolean; onStart: () => void; onSkip: () => void }) {
  const setFarmerLanguage = useAppStore((state) => state.setFarmerLanguage);
  const steps = [
    { Icon: RiPlantLine, label: bisaya ? "Pilia ang tanom" : "Choose your crop" },
    { Icon: RiMapPinLine, label: bisaya ? "Itudlo ang uma" : "Pin your farm" },
    { Icon: RiCloudy2Line, label: bisaya ? "Tan-awa ang panahon" : "Check the weather" },
  ];
  return (
    <section className="farm-welcome" aria-labelledby="farm-welcome-title">
      <div className="mb-3">
        <SegmentedControl
          aria-label={bisaya ? "Pinulongan" : "Language"}
          selectedKeys={new Set([bisaya ? "ceb" : "en"])}
          onSelectionChange={(keys) => {
            const next = [...keys][0];
            if (next === "ceb" || next === "en") setFarmerLanguage(next);
          }}
        >
          <SegmentedControlItem id="ceb">Bisaya</SegmentedControlItem>
          <SegmentedControlItem id="en">English</SegmentedControlItem>
        </SegmentedControl>
      </div>
      <div className="welcome-meadow">
        <svg viewBox="0 0 200 160" aria-hidden="true">
          <defs>
            <clipPath id="meadow">
              <circle cx="100" cy="82" r="75" />
            </clipPath>
          </defs>
          <g clipPath="url(#meadow)">
            <rect width="200" height="160" fill="#d9eadb" />
            <circle cx="141" cy="45" r="18" fill="#ffdc87" />
            <path d="M0 93 Q45 40 105 86 T200 67 V160 H0" fill="#afcfaa" />
            <path d="M0 120 Q92 90 124 85 T200 57 V160 H0" fill="#85b38a" />
            <path d="M0 84 Q96 87 200 149 V160 H0" fill="#c3d997" />
            <path d="M0 160 Q89 95 200 98 V160" fill="#78a872" />
            <path
              d="M22 106 Q64 104 101 118 M36 125 Q65 115 89 122 M75 158 Q115 113 188 107 M115 162 Q134 126 185 119"
              fill="none"
              stroke="#f9f5c8"
              strokeWidth="2"
              opacity=".7"
            />
          </g>
          <ellipse cx="100" cy="141" rx="39" ry="5" fill="#15381f" opacity=".22" />
        </svg>
        <Kabi mode="welcome" label="Kabi" />
      </div>
      <h1 id="farm-welcome-title">{bisaya ? "Maayong adlaw! Ako si Kabi." : "Welcome to KABAW. I’m Kabi."}</h1>
      <p>
        {bisaya
          ? "Ibutang ang imong uma sa mapa aron makita ang lokal nga panahon ug masubay ang imong mga tanom."
          : "Add your field to see local weather and track changes in your crops."}
      </p>
      <ol className="welcome-steps" role="list">
        {steps.map(({ Icon, label }, index) => (
          <li key={label}>
            <span>
              <Icon size={24} aria-hidden />
              <b aria-hidden="true">{index + 1}</b>
            </span>
            {label}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <Button type="button" data-haptic variant="primary" size="medium" trailingIcon={RiArrowRightLine} onClick={onStart} className="min-h-[44px] px-5">
          {bisaya ? "I-set up ang uma" : "Set up my farm"}
        </Button>
        <Button type="button" data-haptic variant="secondary" size="medium" onClick={onSkip} className="min-h-[44px] px-4">
          {bisaya ? "Unya na" : "Maybe later"}
        </Button>
      </div>
    </section>
  );
}

export function FarmToday({ onScan }: { onScan: (lat: number, lng: number) => void }) {
  const state = useAppStore();
  const {
    monitoredBases,
    primaryBaseId,
    selectedLocation,
    scanResult,
    savedObservations,
    profileName,
    farmerLanguage,
    completedField,
    setActiveTab,
  } = state;
  const farm =
    monitoredBases.find((f) =>
      selectedLocation ? f.lat === selectedLocation.lat && f.lng === selectedLocation.lng : f.id === primaryBaseId,
    ) ?? monitoredBases.find((f) => f.id === primaryBaseId);
  const matchedScan = getScanForField(farm, scanResult, savedObservations);
  const forecast = useForecast(farm?.lat, farm?.lng);
  const ceb = farmerLanguage === "ceb";
  const firstRain = forecast.result?.days[0]?.rain;
  const forecastCached = forecast.result?.cached;
  const forecastFetchedAt = forecast.result?.fetchedAt;
  const farmName = farm?.name;
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean | null>(null);
  const lastScan = useRef("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        setWelcomeDismissed(localStorage.getItem("kabaw-welcome-dismissed") === "true");
      } catch {
        setWelcomeDismissed(false);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!farm || (scanResult?.lat === farm.lat && scanResult?.lng === farm.lng)) return;
    const key = farm.id + "/" + farm.lat + "/" + farm.lng;
    if (lastScan.current === key || savedObservations.some((o) => o.lat === farm.lat && o.lng === farm.lng)) return;
    lastScan.current = key;
    onScan(farm.lat, farm.lng);
  }, [farm, scanResult?.lat, scanResult?.lng, savedObservations, onScan]);

  useEffect(() => {
    if (firstRain != null && !forecastCached) {
      window.dispatchEvent(new CustomEvent("kabaw:forecast", { detail: { name: farmName, rain: firstRain } }));
    }
  }, [forecastFetchedAt, forecastCached, firstRain, farmName]);

  const live = forecast.result && !forecast.result.cached ? forecast.result : null;
  const wet = live?.days.slice(0, 3).some((d) => d.rain !== null && d.rain >= 10);
  const dry = live?.days.slice(0, 3).length === 3 && live.days.slice(0, 3).every((d) => d.rain !== null && d.rain < 1);
  const msg = !live
    ? [
        "Check your local weather",
        "Tan-awa ang panahon",
        "Live weather is unavailable. Compare your field observations with PAGASA.",
        "Walay bag-ong forecast. Tan-awa ang PAGASA ug obserbahi ang uma.",
      ]
    : wet
      ? [
          "Prepare for possible rain",
          "Pag-andam sa posibleng ulan",
          "The forecast shows wetter days ahead. Check drainage and crop readiness before planning field work.",
          "Posibleng moulan sa sunod mga adlaw. Susiha ang agianan sa tubig ug kahimtang sa tanom.",
        ]
      : dry
        ? [
            "Check water availability",
            "Susiha ang tubig sa uma",
            "Little rain is forecast over the next three days. Check available water and actual soil conditions.",
            "Gamay ra ang gipaabot nga ulan. Susiha ang tubig ug ang tinuod nga kahimtang sa yuta.",
          ]
        : [
            "Plan your field work",
            "Planoha ang trabaho sa uma",
            "Compare the coming weather with what you see in your field before deciding when to work.",
            "Itandi ang forecast sa imong nakita sa uma sa dili pa magdesisyon.",
          ];

  const guide = farm?.crop ? guides[farm.crop] : undefined;
  if (!monitoredBases.length && welcomeDismissed === null) return null;
  if (!farm && welcomeDismissed === false) {
    return (
      <FarmWelcome
        bisaya={ceb}
        onStart={() => useAppStore.getState().setShowMainBaseModal(true)}
        onSkip={() => {
          localStorage.setItem("kabaw-welcome-dismissed", "true");
          setWelcomeDismissed(true);
        }}
      />
    );
  }
  if (farm && completedField === farm.id) {
    return (
      <section className="mx-auto flex w-full max-w-[720px] flex-col gap-3 py-2">
        <SetupProgress step={3} bisaya={ceb} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-title-1-medium text-text-primary [overflow-wrap:anywhere]">{farm.name}</h1>
          <Chip variant="bold" color="lime" className="gap-1.5" role="status">
            <StatusDot color="green" halo={false} />
            {ceb ? "Natipigan na ang uma" : "Field saved"}
          </Chip>
        </div>
        <ForecastPanel {...forecast} />
        <div className="rounded-2xl bg-background-secondary-default p-4">
          <h2 className="text-headline-medium text-text-primary">{msg[ceb ? 1 : 0]}</h2>
          <p className="mt-1 text-body-regular text-text-secondary">{msg[ceb ? 3 : 2]}</p>
        </div>
        <div>
          <Button type="button" variant="primary" size="medium" trailingIcon={RiArrowRightLine} onClick={() => setActiveTab("map")} className="min-h-[44px]">
            {ceb ? "Ablihi ang mapa" : "Open field map"}
          </Button>
        </div>
      </section>
    );
  }
  if (!farm) {
    return (
      <section className="mx-auto flex min-h-[min(64dvh,620px)] max-w-[460px] flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="flex size-[56px] items-center justify-center rounded-full bg-[rgb(36_92_64/0.12)] text-[var(--kabaw-green)] dark:bg-[rgb(137_213_164/0.14)]">
          <RiPlantFill className="size-6" aria-hidden />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[22px] leading-snug font-semibold tracking-[-0.02em] text-text-primary">
            {profileName ? (ceb ? "Maayong adlaw, " : "Hi, ") + profileName + "." : ceb ? "Maayong adlaw." : "Welcome."}
          </h1>
          <p className="max-w-sm text-body-regular text-text-secondary">
            {ceb
              ? "Ibutang ang imong uma sa mapa aron makita ang panahon ug datos sa imong lugar."
              : "Add your field to see the local forecast and dated satellite observations."}
          </p>
        </div>
        <Button type="button" variant="primary" size="medium" leadingIcon={RiAddLine} data-haptic onClick={() => runAction("add")} className="min-h-[48px] rounded-full! px-6 shadow-[0_8px_30px_rgba(36,92,64,0.22)]">
          {ceb ? "Ibutang ang akong uma" : "Add my field"}
        </Button>
      </section>
    );
  }
  return (
    <TodayDashboard
      farm={farm}
      forecast={forecast.result}
      weatherStatus={forecast.status}
      scan={matchedScan}
      guide={guide}
      ceb={ceb}
      message={msg}
    />
  );
}

function TodayDashboard({
  farm,
  forecast,
  weatherStatus,
  scan,
  guide,
  ceb,
  message,
}: {
  farm: MonitoredBase;
  forecast: Forecast | null;
  weatherStatus: "loading" | "ready" | "unavailable";
  scan: ScanResult | null;
  guide?: { source: string; link: string; check: string; checkCeb: string };
  ceb: boolean;
  message: string[];
}) {
  const update = useAppStore((s) => s.updateMonitoredBase);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setToastMessage = useAppStore((s) => s.setToastMessage);
  const profileName = useAppStore((s) => s.profileName);
  const [note, setNote] = useState("");
  const [lastLogged, setLastLogged] = useState<string | null>(null);
  const days = forecast?.days.slice(0, 3) || [];
  const today = days[0];
  const recentNotes = (farm.fieldNotes || []).slice(0, 2);

  const logEntry = (text: string) => {
    update(farm.id, {
      fieldNotes: [{ id: crypto.randomUUID(), text, date: new Date().toISOString() }, ...(farm.fieldNotes || [])],
    });
    setLastLogged(text);
    setToastMessage({
      type: "success",
      title: ceb ? "Natipigan ang nota" : "Field note saved",
      text,
    });
    window.setTimeout(() => setLastLogged((current) => (current === text ? null : current)), 2200);
  };

  const addNote = () => {
    if (!note.trim()) return;
    logEntry(note.trim());
    setNote("");
  };

  const stage =
    farm.stage === "growing"
      ? ceb
        ? "Nagtubo"
        : "Growing"
      : farm.stage === "near-harvest"
        ? ceb
          ? "Hapit na anihon"
          : "Near harvest"
        : farm.stage === "planning"
          ? ceb
            ? "Magtanom pa"
            : "Planning"
          : farm.stage === "harvested"
            ? ceb
              ? "Naani na"
              : "Harvested"
            : ceb
              ? "Dili sigurado"
              : "Not set";

  const waterLabel =
    farm.waterAccess === "limited"
      ? ceb
        ? "Kulang sa tubig"
        : "Limited water"
      : farm.waterAccess === "irrigated"
        ? ceb
          ? "May irigasyon"
          : "Irrigated"
        : farm.waterAccess === "rainfed"
          ? ceb
            ? "Ulan ra"
            : "Rainfed"
          : ceb
            ? "Tubig wala matino"
            : "Water not set";

  const quick = ceb
    ? ["Maayo ang tanom karon", "Kinahanglan og tubig", "Naay amag o kadaot"]
    : ["Crop looks good today", "Needs water", "Mold or damage noticed"];

  const ndviReady = typeof scan?.ndvi_score === "number" && Number.isFinite(scan.ndvi_score);
  const ndwiReady = typeof scan?.ndwi_score === "number" && Number.isFinite(scan.ndwi_score);

  return (
    <section className="mx-auto flex w-full max-w-[1160px] flex-col gap-4 pb-6">
      {/* Greeting & Field Context */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <p className="text-caption-1-semibold uppercase tracking-[0.1em] text-text-tertiary">
            {farm.name} · {farm.crop ? crops[farm.crop] : ceb ? "Wala pay tanom" : "Crop not set"}
          </p>
          <h1 className="mt-1 text-title-1-medium text-text-primary [overflow-wrap:anywhere]">
            {ceb ? "Maayong adlaw" : "Today"}, {profileName || farm.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Chip variant="caption" color="soft">
              {stage}
            </Chip>
            <Chip variant="caption" color="soft">
              {waterLabel}
            </Chip>
          </div>
        </div>
        <Button type="button" variant="secondary" size="small" leadingIcon={RiRefreshLine} data-haptic onClick={() => runAction("scan")}>
          {ceb ? "Susiha pag-usab" : "Refresh scan"}
        </Button>
      </header>

      {/* Advisory Banner — BoardUI outer surface */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5 py-3">
        <RiAlertLine className="mt-0.5 size-4 shrink-0 text-[var(--kabaw-green)]" aria-hidden />
        <p className="text-body-regular text-text-secondary">
          <strong className="font-medium text-text-primary">{message[ceb ? 1 : 0]}</strong> — {message[ceb ? 3 : 2]}
        </p>
      </div>

      {/* BoardUI 12-col Bento Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-12">
        {/* Today's Weather (6 cols) */}
        <article id="weather" className="flex min-w-0 flex-col rounded-2xl bg-background-secondary-default p-2 sm:col-span-2 md:col-span-6">
          <div className="flex items-start justify-between gap-2 p-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-[var(--kabaw-green)] shadow-card">
                <RiCloudy2Line className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-body-medium text-text-primary">{ceb ? "Panahon Karon" : "Today’s Weather"}</p>
                <p className="text-caption-1-regular text-text-secondary">Open-Meteo</p>
              </div>
            </div>
            {today && (
              <Chip variant="caption" color={today.rain && today.rain >= 10 ? "lime" : "soft"}>
                {numeric(today.probability, ceb ? "% ulan" : "% rain")}
              </Chip>
            )}
          </div>

          {today ? (
            <>
              <div className="flex flex-col gap-2 px-2 pt-1 pb-3">
                <div className="flex items-baseline gap-3">
                  <strong className="text-display-3-medium text-text-primary tabular-nums">{numeric(today.max, "°C")}</strong>
                  <span className="text-body-regular text-text-secondary tabular-nums">
                    {ceb ? "Ubos" : "Low"} {numeric(today.min, "°")}
                  </span>
                </div>
                <ProgressTrack percentage={Math.max(4, Math.min(100, today.probability ?? 0))} size="md" className="dark:text-[var(--kabaw-green)]" />
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-3 py-2 shadow-card">
                <span className="text-caption-1-medium text-text-secondary">
                  {ceb ? "Gipaabot nga ulan" : "Expected rainfall"}
                </span>
                <span className="text-body-medium text-text-primary tabular-nums">{numeric(today.rain, " mm")}</span>
              </div>
            </>
          ) : (
            <div className="mt-auto rounded-2lg bg-background-inner-default p-3 text-body-regular text-text-secondary shadow-card">
              {weatherStatus === "loading"
                ? ceb
                  ? "Gikuha ang forecast…"
                  : "Getting forecast…"
                : ceb
                  ? "Walay forecast karon"
                  : "Forecast unavailable"}
            </div>
          )}
        </article>

        {/* Rain 3 Days (6 cols) */}
        <article className="flex min-w-0 flex-col rounded-2xl bg-background-secondary-default p-2 sm:col-span-2 md:col-span-6">
          <div className="flex items-start justify-between gap-2 p-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-[var(--kabaw-green)] shadow-card">
                <RiDropFill className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-body-medium text-text-primary">{ceb ? "Ulan · 3 ka Adlaw" : "3-Day Rainfall"}</p>
                <p className="text-caption-1-regular text-text-secondary">{ceb ? "Lokal nga banabana" : "Local precipitation outlook"}</p>
              </div>
            </div>
            <ButtonLink variant="ghost" size="xs" href="https://www.pagasa.dost.gov.ph/agri-weather" target="_blank" rel="noreferrer">
              PAGASA ↗
            </ButtonLink>
          </div>
          <div className="mt-auto grid grid-cols-3 gap-2">
            {days.length > 0 ? (
              days.map((d) => (
                <div
                  key={d.date}
                  className="flex min-w-0 flex-col gap-2 rounded-2lg bg-background-inner-default p-2.5 shadow-card"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-caption-1-medium text-text-secondary">{formatShortWeekday(d.date, ceb)}</span>
                    <span className="shrink-0 text-caption-1-semibold text-text-primary tabular-nums">{numeric(d.rain, " mm")}</span>
                  </div>
                  <div className="flex h-10 items-end overflow-hidden rounded-md bg-background-secondary-default p-0.5">
                    <span
                      className="block w-full rounded-sm bg-[var(--kabaw-green)]/80 transition-all duration-300"
                      style={{ height: `${Math.max(12, Math.min(100, d.probability ?? 0))}%` }}
                    />
                  </div>
                  <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                    {numeric(d.probability, "%")} · {numeric(d.max, "°")}
                  </span>
                </div>
              ))
            ) : (
              <div className="col-span-3 rounded-2lg bg-background-inner-default p-3 text-body-regular text-text-secondary shadow-card">
                {weatherStatus === "loading" ? (ceb ? "Gikuha…" : "Loading…") : ceb ? "Walay datos" : "Unavailable"}
              </div>
            )}
          </div>
        </article>

        {/* NDVI Footer Stat Card (3 cols) */}
        <article className="flex min-w-0 flex-col rounded-2xl bg-background-secondary-default p-2 sm:col-span-1 md:col-span-3">
          <div className="flex items-start justify-between gap-2 p-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-[var(--kabaw-green)] shadow-card">
              <RiLeafFill className="size-5" aria-hidden />
            </span>
            <Chip variant="caption" color="soft">
              NDVI
            </Chip>
          </div>
          <div className="flex flex-col gap-0.5 px-2 pt-1.5 pb-3">
            <p className="truncate text-body-medium text-text-secondary">{ceb ? "Pagkalunhaw sa tanom" : "Vegetation greenness"}</p>
            <p className="text-display-4-medium text-text-primary tabular-nums">{ndviReady ? scan!.ndvi_score.toFixed(2) : "—"}</p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-2.5 py-2 shadow-card">
            <span className="truncate text-caption-1-regular text-text-secondary">
              {scan?.observation_date ? scan.observation_date : ceb ? "Wala pay scan" : "No scan yet"}
            </span>
            {ndviReady ? (
              <StatusDot color="green" />
            ) : (
              <span className="inline-block size-2 shrink-0 rounded-full bg-text-tertiary/45" aria-hidden />
            )}
          </div>
        </article>

        {/* NDWI Footer Stat Card (3 cols) */}
        <article className="flex min-w-0 flex-col rounded-2xl bg-background-secondary-default p-2 sm:col-span-1 md:col-span-3">
          <div className="flex items-start justify-between gap-2 p-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-[var(--kabaw-green)] shadow-card">
              <RiDropFill className="size-5" aria-hidden />
            </span>
            <Chip variant="caption" color="soft">
              NDWI
            </Chip>
          </div>
          <div className="flex flex-col gap-0.5 px-2 pt-1.5 pb-3">
            <p className="truncate text-body-medium text-text-secondary">{ceb ? "Tubig sa ibabaw" : "Surface water indicator"}</p>
            <p className="text-display-4-medium text-text-primary tabular-nums">{ndwiReady ? scan!.ndwi_score.toFixed(2) : "—"}</p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-2.5 py-2 shadow-card">
            <span className="truncate text-caption-1-regular text-text-secondary">
              {scan?.observation_date ? scan.observation_date : ceb ? "Wala pay scan" : "No scan yet"}
            </span>
            {ndwiReady ? (
              <StatusDot color="green" />
            ) : (
              <span className="inline-block size-2 shrink-0 rounded-full bg-text-tertiary/45" aria-hidden />
            )}
          </div>
        </article>

        {/* Field Summary Card (3 cols) */}
        <article className="flex min-w-0 flex-col rounded-2xl bg-background-secondary-default p-2 sm:col-span-1 md:col-span-3">
          <div className="flex items-start justify-between gap-2 p-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-text-secondary shadow-card">
              <RiMapPin2Line className="size-5" aria-hidden />
            </span>
            <Chip variant="caption" color="soft">
              {farm.boundary ? (ceb ? "Utlanan" : "Boundary") : ceb ? "Pin" : "Pin"}
            </Chip>
          </div>
          <div className="flex flex-col gap-1 px-2 pt-1 pb-3">
            <p className="text-headline-medium text-text-primary [overflow-wrap:anywhere]">{farm.name}</p>
            <p className="text-caption-1-regular text-text-secondary">
              {farm.crop ? crops[farm.crop] : ceb ? "Wala pay tanom" : "Crop not set"} · {waterLabel}
            </p>
          </div>
          <div className="mt-auto">
            <Button
              type="button"
              variant="secondary"
              size="small"
              trailingIcon={RiArrowRightLine}
              data-haptic
              onClick={() => setActiveTab("map")}
              className="w-full justify-between"
            >
              {ceb ? "Ablihi ang mapa" : "Open field map"}
            </Button>
          </div>
        </article>

        {/* Quick Field Check Card (3 cols) */}
        <article className="flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 sm:col-span-1 md:col-span-3">
          <div className="flex items-center justify-between gap-2 px-2 pt-1.5">
            <span className="text-body-medium text-text-primary">{ceb ? "Susiha ang Uma" : "Quick Check"}</span>
            <RiPlantLine className="size-4 text-[var(--kabaw-green)]" aria-hidden />
          </div>
          <div className="flex flex-col gap-1.5 rounded-2lg bg-background-inner-default p-2 shadow-card">
            {quick.map((q) => {
              const saved = lastLogged === q;
              return (
                <button
                  key={q}
                  type="button"
                  data-haptic
                  onClick={() => logEntry(q)}
                  className={cx(
                    "flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-caption-1-medium transition-colors",
                    saved
                      ? "bg-status-lime-background text-status-lime-text"
                      : "bg-background-secondary-default text-text-primary hover:bg-background-secondary-hover",
                  )}
                >
                  <span className="min-w-0 leading-snug">{q}</span>
                  {saved && <RiCheckLine className="size-4 shrink-0" aria-hidden />}
                </button>
              );
            })}
            {recentNotes.length > 0 && (
              <div className="mt-1 flex flex-col gap-1 border-t border-separator-border pt-1.5" aria-live="polite">
                {recentNotes.map((entry) => {
                  const time = entry.date
                    ? new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).format(new Date(entry.date))
                    : "";
                  return (
                    <p key={entry.id} title={entry.text} className="truncate text-caption-1-regular text-text-secondary">
                      {time ? `${time} · ${entry.text}` : entry.text}
                    </p>
                  );
                })}
              </div>
            )}
            <details className="mt-0.5 border-t border-separator-border pt-1.5">
              <summary className="cursor-pointer py-1 text-caption-1-semibold text-[var(--kabaw-green)]">
                {ceb ? "Dugang og nota" : "Add a field note"}
              </summary>
              <div className="mt-1.5 flex flex-col gap-1.5">
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={ceb ? "Unsa imong nakita?" : "What did you notice?"}
                  className="w-full rounded-lg border border-border-button-default bg-background-secondary-default p-2 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                />
                <Button type="button" variant="primary" size="small" disabled={!note.trim()} data-haptic onClick={addNote}>
                  {ceb ? "Tipigi" : "Save note"}
                </Button>
              </div>
            </details>
          </div>
        </article>
      </div>

      {guide && (
        <p className="px-1 text-caption-1-regular text-text-secondary">
          {ceb ? guide.checkCeb : guide.check}{" "}
          <a href={guide.link} target="_blank" rel="noreferrer" className="font-medium text-[var(--kabaw-green)] underline underline-offset-2">
            {guide.source}
          </a>
        </p>
      )}
      <p className="px-1 text-caption-1-regular text-text-tertiary">
        {ceb
          ? "Itandi ang forecast ug satellite readings sa imong kaugalingong obserbasyon sa uma."
          : "Compare forecasts and satellite readings with what you observe on the field."}
      </p>
    </section>
  );
}

function CropProfileCard({ farm, ceb }: { farm: MonitoredBase; ceb: boolean }) {
  const { updateMonitoredBase, setScanRadius } = useAppStore();
  const stageLabels = ceb ? stagesCeb : stagesEn;
  const waterLabels = ceb ? waterCeb : waterEn;
  const guide = farm.crop ? guides[farm.crop] : undefined;
  const fieldClass =
    "h-11 w-full rounded-2lg border border-border-button-default bg-background-secondary-default px-3 text-body-regular text-text-primary outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-border-focus-ring";
  const selectTriggerClass = "h-11 bg-background-secondary-default px-3 text-body-regular shadow-none hover:bg-background-secondary-hover";
  const selectPopoverClass = "bg-background-primary-default/96 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.24)]";

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 lg:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1.5">
        <div className="flex items-center gap-2">
          <RiPlantLine className="size-4 text-[var(--kabaw-green)]" aria-hidden />
          <h2 className="text-body-medium text-text-primary">{ceb ? "Detalye sa tanom" : "Crop profile"}</h2>
        </div>
        <span className="text-caption-1-regular text-text-tertiary">
          {ceb ? "Awtomatikong matipigan" : "Saves automatically"}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 rounded-2lg bg-background-inner-default p-4 shadow-card">
        <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Select
              label={
                <span className="text-caption-1-medium text-text-secondary">
                  {ceb ? "Tanom" : "Crop"}
                </span>
              }
              selectedKey={farm.crop || null}
              placeholder={ceb ? "Pilia ang tanom" : "Choose crop"}
              onSelectionChange={(key) => {
                if (key) updateMonitoredBase(farm.id, { crop: String(key) as MonitoredBase["crop"] });
              }}
              triggerClassName={selectTriggerClass}
              popoverClassName={selectPopoverClass}
              className="gap-1.5"
            >
              {Object.entries(crops).map(([id, label]) => (
                <SelectItem key={id} id={id}>
                  {label}
                </SelectItem>
              ))}
            </Select>
          </div>

          <label className="flex flex-col gap-1.5 text-caption-1-medium text-text-secondary">
            {farm.crop === "mixed"
              ? ceb
                ? "Mga tanom (opsyonal)"
                : "Crops in this field (optional)"
              : ceb
                ? "Barayti (opsyonal)"
                : "Crop variety (optional)"}
            <input
              value={farm.variety || ""}
              placeholder={ceb ? "Opsyonal nga barayti" : "Optional crop variety"}
              maxLength={100}
              onChange={(e) => updateMonitoredBase(farm.id, { variety: e.target.value })}
              className={fieldClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-caption-1-medium text-text-secondary">
            {ceb ? "Petsa sa pagtanom" : "Planting date"}
            <input
              type="date"
              value={farm.plantingDate || ""}
              max={new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" })}
              onChange={(e) => updateMonitoredBase(farm.id, { plantingDate: e.target.value })}
              className={fieldClass}
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <Select
              label={
                <span className="text-caption-1-medium text-text-secondary">
                  {ceb ? "Kahimtang sa tanom" : "Growth stage"}
                </span>
              }
              selectedKey={farm.stage || "unknown"}
              onSelectionChange={(key) => {
                if (key) updateMonitoredBase(farm.id, { stage: String(key) as MonitoredBase["stage"] });
              }}
              triggerClassName={selectTriggerClass}
              popoverClassName={selectPopoverClass}
              className="gap-1.5"
            >
              {Object.entries(stageLabels).map(([id, label]) => (
                <SelectItem key={id} id={id}>
                  {label}
                </SelectItem>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Select
              label={
                <span className="text-caption-1-medium text-text-secondary">
                  {ceb ? "Tubig sa uma" : "Water access"}
                </span>
              }
              selectedKey={farm.waterAccess || "unknown"}
              onSelectionChange={(key) => {
                if (key) updateMonitoredBase(farm.id, { waterAccess: String(key) as MonitoredBase["waterAccess"] });
              }}
              triggerClassName={selectTriggerClass}
              popoverClassName={selectPopoverClass}
              className="gap-1.5"
            >
              {Object.entries(waterLabels).map(([id, label]) => (
                <SelectItem key={id} id={id}>
                  {label}
                </SelectItem>
              ))}
            </Select>
          </div>

          {!farm.boundary && (
            <label className="flex flex-col gap-1.5 text-caption-1-medium text-text-secondary">
              {ceb ? "Sukod sa scan (metros)" : "Scan radius (meters)"}
              <input
                type="number"
                min={10}
                max={250}
                step={5}
                value={farm.radius ?? 25}
                onChange={(e) => {
                  const radius = Number(e.target.value);
                  if (Number.isFinite(radius) && radius >= 10 && radius <= 250) {
                    updateMonitoredBase(farm.id, { radius });
                    setScanRadius(radius);
                  }
                }}
                className={cx(fieldClass, "tabular-nums")}
              />
              <span className="text-caption-1-regular text-text-tertiary">
                {ceb ? "Lingin nga sukod palibot sa pin sa mapa." : "Approximate circular area around the map pin."}
              </span>
            </label>
          )}
        </div>

        {guide && (
          <div className="mt-auto border-t border-separator-border pt-3.5">
            <p className="text-caption-1-semibold uppercase tracking-[0.06em] text-text-tertiary">
              {ceb ? "Giya sa pag-atiman" : "Crop care note"}
            </p>
            <p className="mt-1 text-body-regular text-text-secondary">
              {ceb ? guide.checkCeb : guide.check}{" "}
              <a
                href={guide.link}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--kabaw-green)] underline underline-offset-2"
              >
                {guide.source}
              </a>
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

function FieldJournalCard({ farm, ceb }: { farm: MonitoredBase; ceb: boolean }) {
  const { updateMonitoredBase, setToastMessage } = useAppStore();
  const [note, setNote] = useState("");
  const notes = farm.fieldNotes ?? [];

  const addNoteText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    updateMonitoredBase(farm.id, {
      fieldNotes: [{ id: crypto.randomUUID(), text: trimmed, date: new Date().toISOString() }, ...notes],
    });
    setToastMessage({
      type: "success",
      title: ceb ? "Natipigan ang nota" : "Field note saved",
      text: trimmed,
    });
  };

  const saveNote = () => {
    if (!note.trim()) return;
    addNoteText(note);
    setNote("");
  };

  const deleteNote = (noteId: string) => {
    updateMonitoredBase(farm.id, {
      fieldNotes: notes.filter((n) => n.id !== noteId),
    });
  };

  const quickPrompts = ceb
    ? ["Maayo ang tanom karon", "Nag-abono", "Nakita ang ulan"]
    : ["Crop looks healthy", "Applied fertilizer", "Soil feels dry"];

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 lg:col-span-5">
      <div className="flex items-center justify-between gap-2 px-2 pt-1.5">
        <h2 className="text-body-medium text-text-primary">{ceb ? "Mga nota sa uma" : "Field journal"}</h2>
        <Counter color="neutral">{notes.length}</Counter>
      </div>

      <div className="flex flex-1 flex-col gap-3 rounded-2lg bg-background-inner-default p-4 shadow-card">
        <div className="flex flex-col gap-2">
          <label htmlFor="myfarm-note-composer" className="text-caption-1-medium text-text-secondary">
            {ceb ? "Bag-ong obserbasyon" : "New observation"}
          </label>
          <textarea
            id="myfarm-note-composer"
            data-myfarm-note-input
            rows={3}
            value={note}
            maxLength={1000}
            placeholder={ceb ? "Unsa imong nakita sa uma karon?" : "What did you notice in your field today?"}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-2lg border border-border-button-default bg-background-secondary-default p-3 text-body-regular text-text-primary outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-caption-1-regular text-text-tertiary tabular-nums">{note.length}/1000</span>
            <Button type="button" variant="primary" size="small" disabled={!note.trim()} data-haptic onClick={saveNote}>
              {ceb ? "Tipigi ang nota" : "Save note"}
            </Button>
          </div>
        </div>

        {notes.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                data-haptic
                onClick={() => addNoteText(prompt)}
                className="min-h-[34px] cursor-pointer rounded-full border border-border-button-default bg-background-secondary-default px-3 py-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
              >
                + {prompt}
              </button>
            ))}
          </div>
        )}

        {farm.notes && (
          <p className="rounded-2lg bg-background-secondary-default px-3 py-2 text-caption-1-regular text-text-secondary">
            <span className="font-medium text-text-primary">{ceb ? "Kaanhi nga nota: " : "Previous note: "}</span>
            {farm.notes}
          </p>
        )}

        <div className="flex flex-col gap-2 border-t border-separator-border pt-3">
          {notes.length === 0 ? (
            <p className="py-3 text-center text-body-regular text-text-tertiary">
              {ceb
                ? "Wala pay nota. Isulat ang imong makita human mosusi sa uma."
                : "No field notes yet. Log what you see after checking your crop."}
            </p>
          ) : (
            notes.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-2 rounded-2lg bg-background-secondary-default px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <time className="text-caption-1-regular text-text-tertiary tabular-nums" dateTime={entry.date}>
                    {new Date(entry.date).toLocaleString("en-PH", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "Asia/Manila",
                    })}
                  </time>
                  <p className="mt-0.5 whitespace-pre-wrap text-body-regular text-text-primary [overflow-wrap:anywhere]">
                    {entry.text}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={ceb ? "Tangtangon ang nota" : "Delete note"}
                  onClick={() => deleteNote(entry.id)}
                  className="grid min-h-[36px] min-w-[36px] shrink-0 cursor-pointer place-items-center rounded-lg text-text-tertiary transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
                >
                  <RiDeleteBinLine className="size-4" aria-hidden />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </article>
  );
}

export function MyFarmHome() {
  const {
    monitoredBases,
    primaryBaseId,
    setPrimaryBaseId,
    selectedLocation,
    scanResult,
    savedObservations,
    farmerLanguage,
  } = useAppStore();
  const field =
    monitoredBases.find((f) =>
      selectedLocation ? f.lat === selectedLocation.lat && f.lng === selectedLocation.lng : f.id === primaryBaseId,
    ) ?? monitoredBases.find((f) => f.id === primaryBaseId);
  const matchedScan = getScanForField(field, scanResult, savedObservations);
  const ceb = farmerLanguage === "ceb";
  const isMain = !!field && field.id === primaryBaseId;

  const ndviReady = Number.isFinite(matchedScan?.ndvi_score);
  const ndwiReady = Number.isFinite(matchedScan?.ndwi_score);

  return (
    <section className="mx-auto flex w-full max-w-[1160px] flex-col gap-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip variant="caption" color={isMain ? "lime" : "soft"}>
              {isMain ? (ceb ? "Pangunang Uma" : "Main Field") : ceb ? "Napiling Uma" : "Selected Field"}
            </Chip>
            {field && (
              <Chip variant="caption" color="soft">
                {field.boundary ? (ceb ? "Utlanan" : "Mapped boundary") : ceb ? "Pin" : "Map pin"}
              </Chip>
            )}
          </div>
          <h1 className="mt-1.5 text-title-1-medium text-text-primary [overflow-wrap:anywhere]">
            {field?.name || (ceb ? "Akong uma" : "My field")}
          </h1>
          {field && (
            <p className="mt-0.5 text-body-regular text-text-secondary">
              {field.crop ? crops[field.crop] : ceb ? "Wala pay tanom" : "Crop not set"}
            </p>
          )}
        </div>
        {field && (
          <div className="flex flex-wrap items-center gap-2">
            {!isMain && (
              <Button
                type="button"
                variant="secondary"
                size="small"
                data-haptic
                onClick={() => setPrimaryBaseId(field.id)}
                className="min-h-[40px]"
              >
                {ceb ? "Himoong pangunahin" : "Set as main"}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="small"
              trailingIcon={RiArrowRightLine}
              data-haptic
              onClick={() => runAction("scan")}
              className="min-h-[40px]"
            >
              {ceb ? "Ablihi sa mapa" : "Open on map"}
            </Button>
          </div>
        )}
      </header>

      {!field ? (
        <div className="flex flex-col items-center gap-3.5 rounded-[26px] bg-background-secondary-default px-6 py-14 text-center">
          <span className="flex size-[56px] items-center justify-center rounded-full bg-[rgb(36_92_64/0.12)] text-[var(--kabaw-green)] dark:bg-[rgb(137_213_164/0.14)]">
            <RiPlantFill className="size-6" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] leading-snug font-semibold tracking-[-0.02em] text-text-primary">{ceb ? "Ibutang ang imong uma" : "Set up your first field"}</h2>
            <p className="max-w-sm text-body-regular text-text-secondary">
              {ceb ? "Pilia ang tanom ug markahi ang utlanan sa mapa." : "Choose a crop, then mark the field on the map."}
            </p>
          </div>
          <Button type="button" variant="primary" size="medium" trailingIcon={RiArrowRightLine} data-haptic onClick={() => runAction("add")} className="mt-1 min-h-[48px] rounded-full! px-6 shadow-[0_8px_30px_rgba(36,92,64,0.22)]">
            {ceb ? "Sugdi" : "Get started"}
          </Button>
        </div>
      ) : (
        <>
          {/* Compact Satellite Snapshot Bar (distinct from Map's large KPI cards) */}
          <div className="rounded-2xl bg-background-secondary-default p-2">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2lg bg-background-inner-default px-4 py-3 shadow-card">
              <div className="min-w-0">
                <p className="text-body-medium text-text-primary">
                  {ceb ? "Pinakabag-ong satellite reading" : "Latest satellite reading"}
                </p>
                <p className="text-caption-1-regular text-text-secondary tabular-nums">
                  {matchedScan?.observation_date
                    ? `${ceb ? "Naobserbahan" : "Observed"} · ${matchedScan.observation_date}`
                    : ceb
                      ? "Wala pay satellite scan"
                      : "No satellite scan yet"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  {ndviReady ? (
                    <StatusDot color="green" halo={false} />
                  ) : (
                    <span className="inline-block size-1.5 shrink-0 rounded-full bg-text-tertiary/45" aria-hidden />
                  )}
                  <span className="text-caption-1-medium text-text-secondary">NDVI</span>
                  <strong className="text-body-medium text-text-primary tabular-nums">
                    {ndviReady ? matchedScan!.ndvi_score.toFixed(2) : "—"}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  {ndwiReady ? (
                    <StatusDot color="green" halo={false} />
                  ) : (
                    <span className="inline-block size-1.5 shrink-0 rounded-full bg-text-tertiary/45" aria-hidden />
                  )}
                  <span className="text-caption-1-medium text-text-secondary">NDWI</span>
                  <strong className="text-body-medium text-text-primary tabular-nums">
                    {ndwiReady ? matchedScan!.ndwi_score.toFixed(2) : "—"}
                  </strong>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  leadingIcon={RiRefreshLine}
                  data-haptic
                  onClick={() => runAction("scan")}
                >
                  {ceb ? "Scan sa mapa" : "Scan on map"}
                </Button>
              </div>
            </div>
          </div>

          {/* Always-visible 2-Column BoardUI Workspace */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <CropProfileCard farm={field} ceb={ceb} />
            <FieldJournalCard key={field.id} farm={field} ceb={ceb} />
          </div>
        </>
      )}
    </section>
  );
}

export function FarmProfile() {
  const { monitoredBases, primaryBaseId, selectedLocation, farmerLanguage } = useAppStore();
  const farm =
    monitoredBases.find((f) =>
      selectedLocation ? f.lat === selectedLocation.lat && f.lng === selectedLocation.lng : f.id === primaryBaseId,
    ) ?? monitoredBases.find((f) => f.id === primaryBaseId);
  if (!farm) return null;
  const ceb = farmerLanguage === "ceb";
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <CropProfileCard farm={farm} ceb={ceb} />
      <FieldJournalCard key={farm.id} farm={farm} ceb={ceb} />
    </div>
  );
}
