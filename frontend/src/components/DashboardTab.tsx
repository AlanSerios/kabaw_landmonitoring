"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useDebouncedCallback } from "use-debounce";
import {
  RiArrowLeftLine,
  RiCheckLine,
  RiDropFill,
  RiLeafFill,
  RiLoader4Line,
  RiMap2Line,
  RiMapPin2Fill,
  RiRefreshLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { StatusDot } from "@/components/base/badges/status-dot";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { SearchField } from "./ui/boardui/dashboard";
import { Skeleton } from "./ui/boardui/skeleton";
import { OnboardingProgressHeader } from "./OnboardingWelcome";
import { useAppStore, type FieldPoint, type MonitoredBase } from "@/store";
import { crops } from "./FarmerWorkspace";

const Map = dynamic(() => import("@/components/Map"), { ssr: false });

type PinSearchResult = { lat: string; lon: string; display_name: string };

function estimateAreaSqm(points: FieldPoint[]): number {
  if (points.length < 3) return 0;
  const meanLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const latM = 111320;
  const lngM = 111320 * Math.cos((meanLat * Math.PI) / 180);
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.lng * lngM * (b.lat * latM) - b.lng * lngM * (a.lat * latM);
  }
  return Math.abs(sum) / 2;
}

function formatArea(sqm: number): string {
  if (sqm >= 10000) return `≈ ${(sqm / 10000).toFixed(2)} ha`;
  return `≈ ${Math.round(sqm).toLocaleString("en-PH")} m²`;
}

export default function DashboardTab({
  loading,
  error,
  handleLocationSelect,
  onboarding = false,
  onBack,
  onOnboardingConfirm,
}: {
  loading: boolean;
  error: string;
  handleLocationSelect: (lat: number, lng: number) => void;
  onboarding?: boolean;
  onBack?: () => void;
  onOnboardingConfirm?: (fieldInput: Omit<MonitoredBase, "id" | "dateAdded">) => Promise<void>;
}) {
  const {
    scanResult,
    mapCenter,
    setMapCenter,
    scanRadius,
    selectedLocation,
    locationName,
    isPlottingMainLocation,
    setIsPlottingMainLocation,
    farmDraft,
    farmPin,
    drawBoundary,
    setDrawBoundary,
    setFarmBoundary,
    addMonitoredBase,
    selectField,
    farmerLanguage,
    outlineClosed,
    setOutlineClosed,
    setFarmPin,
    setToastMessage,
  } = useAppStore();

  const [pinQuery, setPinQuery] = useState("");
  const [pinResults, setPinResults] = useState<PinSearchResult[]>([]);
  const [showPinResults, setShowPinResults] = useState(false);
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [saveError, setSaveError] = useState("");

  const searchPlaces = useDebouncedCallback(async (query: string) => {
    if (query.trim().length < 3) {
      setPinResults([]);
      setShowPinResults(false);
      return;
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`,
      );
      const data: unknown = await res.json();
      setPinResults(Array.isArray(data) ? (data as PinSearchResult[]) : []);
      setShowPinResults(true);
    } catch {
      setPinResults([]);
    }
  }, 450);

  const ceb = !onboarding && farmerLanguage === "ceb";
  const status = loading
    ? ceb
      ? "Gisusi ang lugar"
      : "Checking area"
    : error
      ? ceb
        ? "Walay datos"
        : "Unavailable"
      : scanResult
        ? ceb
          ? "Andam na ang datos"
          : "Readings ready"
        : selectedLocation
          ? ceb
            ? "Andam na susihon"
            : "Ready to scan"
          : ceb
            ? "Pindota ang mapa aron susihon"
            : "Tap the map to scan";

  const location = selectedLocation
    ? locationName || selectedLocation.lat.toFixed(4) + ", " + selectedLocation.lng.toFixed(4)
    : "Talakag, Bukidnon";

  const boundary = farmDraft?.boundary ?? [];
  const cross = (a: (typeof boundary)[number], b: (typeof boundary)[number], c: (typeof boundary)[number]) =>
    (b.lng - a.lng) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lng - a.lng);
  const edgesCross = boundary.some((start, index) => {
    const end = boundary[(index + 1) % boundary.length];
    return boundary.some((other, j) => {
      if (j <= index + 1 || (index === 0 && j === boundary.length - 1)) return false;
      const next = boundary[(j + 1) % boundary.length];
      return (
        cross(start, end, other) * cross(start, end, next) < 0 &&
        cross(other, next, start) * cross(other, next, end) < 0
      );
    });
  });
  const span = (key: "lat" | "lng") =>
    Math.max(...boundary.map((point) => point[key])) - Math.min(...boundary.map((point) => point[key]));
  const validBoundary =
    boundary.length >= 3 &&
    !edgesCross &&
    span("lat") <= 0.05 &&
    span("lng") <= 0.05 &&
    Math.abs(
      boundary.reduce((area, point, index) => {
        const next = boundary[(index + 1) % boundary.length];
        const origin = boundary[0];
        return (
          area +
          (point.lng - origin.lng) * (next.lat - origin.lat) -
          (next.lng - origin.lng) * (point.lat - origin.lat)
        );
      }, 0),
    ) > 1e-12;

  const estimatedArea = validBoundary ? formatArea(estimateAreaSqm(boundary)) : null;

  const saveFarm = async () => {
    if (!farmDraft || (drawBoundary ? !validBoundary : !farmPin) || savingOnboarding) return;
    const center = drawBoundary
      ? {
          lat: boundary.reduce((sum, point) => sum + point.lat, 0) / boundary.length,
          lng: boundary.reduce((sum, point) => sum + point.lng, 0) / boundary.length,
        }
      : farmPin!;
    const fieldPayload: Omit<MonitoredBase, "id" | "dateAdded"> = {
      ...farmDraft,
      ...center,
      boundary: drawBoundary ? boundary : undefined,
    };

    if (onboarding && onOnboardingConfirm) {
      setSavingOnboarding(true);
      setSaveError("");
      try {
        await onOnboardingConfirm(fieldPayload);
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Unable to finish account setup.");
      } finally {
        setSavingOnboarding(false);
      }
      return;
    }

    addMonitoredBase(fieldPayload);
    const saved = useAppStore.getState().monitoredBases.at(-1);
    if (saved) selectField(saved.id);
    setIsPlottingMainLocation(false);
    if (saved) {
      handleLocationSelect(saved.lat, saved.lng);
      setToastMessage({
        type: "success",
        title: ceb ? "Andam na ang uma" : "Field ready",
        text: ceb
          ? `Natipigan na ang ${saved.name}. Gikuha ang panahon ug satellite readings.`
          : `${saved.name} is saved and tracking local weather & Sentinel-2 passes.`,
      });
    }
    useAppStore.setState({ activeTab: "today", hasCompletedOnboarding: true });
  };

  const selectedField = useAppStore((state) =>
    state.monitoredBases.find((field) => field.lat === selectedLocation?.lat && field.lng === selectedLocation?.lng),
  );

  const ndviReady = typeof scanResult?.ndvi_score === "number" && Number.isFinite(scanResult.ndvi_score);
  const ndwiReady = typeof scanResult?.ndwi_score === "number" && Number.isFinite(scanResult.ndwi_score);

  const selectPinSearchResult = (item: PinSearchResult) => {
    const lat = Number.parseFloat(item.lat);
    const lng = Number.parseFloat(item.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setMapCenter({ lat, lng });
      setPinQuery(item.display_name.split(",")[0] ?? "");
      setShowPinResults(false);
    }
  };

  // Step 4 (Mandatory Onboarding Pinning) & Post-Onboarding New Field Pinning
  if (farmDraft) {
    const cropLabel = farmDraft.crop ? crops[farmDraft.crop] : null;
    return (
      <div
        className={
          onboarding
            ? "mx-auto flex min-h-dvh w-full max-w-[1120px] flex-col gap-3 pb-[max(16px,env(safe-area-inset-bottom))]"
            : "mx-auto flex w-full max-w-[1120px] flex-col gap-3"
        }
      >
        {onboarding && (
          <OnboardingProgressHeader
            step={4}
            totalSteps={4}
            onBack={onBack}
            backLabel="Back to field details"
          />
        )}

        <div className={onboarding ? "flex flex-1 flex-col gap-3 px-3 sm:px-6" : "flex flex-col gap-3"}>
          {/* Top HIG Pinning Header (no Skip button) */}
          <header className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-border-button-default bg-background-inner-default px-4 py-3 shadow-card">
            <div className="flex min-w-0 items-center gap-2.5">
              {!onboarding && (
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  leadingIcon={RiArrowLeftLine}
                  data-haptic
                  onClick={() => setIsPlottingMainLocation(false)}
                  className="min-h-[40px] shrink-0 rounded-full! px-3.5"
                >
                  {ceb ? "Kanselahon" : "Cancel"}
                </Button>
              )}
              <div className="min-w-0">
                <h1 className="truncate text-[18px] leading-tight font-semibold tracking-[-0.02em] text-text-primary">
                  {drawBoundary
                    ? ceb
                      ? "Markahi ang utlanan"
                      : "Draw field boundary"
                    : ceb
                      ? "Itudlo ang imong uma"
                      : "Pin your farm"}
                </h1>
                <p className="truncate text-caption-1-regular text-text-secondary">
                  {farmDraft.name}
                  {cropLabel ? ` · ${cropLabel}` : ""}
                </p>
              </div>
            </div>

            <SegmentedControl
              aria-label={ceb ? "Paagi sa pagpili sa uma" : "Mapping method"}
              selectedKeys={new Set([drawBoundary ? "boundary" : "pin"])}
              onSelectionChange={(keys) => {
                const next = [...keys][0];
                if (next === "boundary" || next === "pin") setDrawBoundary(next === "boundary");
              }}
            >
              <SegmentedControlItem id="pin">{ceb ? "Pin" : "Drop pin"}</SegmentedControlItem>
              <SegmentedControlItem id="boundary">{ceb ? "Utlanan" : "Boundary"}</SegmentedControlItem>
            </SegmentedControl>
          </header>

          {/* Barangay / Town Quick Search */}
          <div className="relative z-[500]">
            <SearchField
              id="pin-location-search"
              name="pin-location-search"
              value={pinQuery}
              placeholder={
                ceb
                  ? "Pangita og lungsod o barangay (pananglitan, Talakag)"
                  : "Search town or barangay (e.g. Talakag, Bukidnon)"
              }
              onChange={(event) => {
                const val = event.target.value;
                setPinQuery(val);
                searchPlaces(val);
              }}
              onFocus={() => {
                if (pinResults.length > 0) setShowPinResults(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setShowPinResults(false);
              }}
              onClear={() => {
                searchPlaces.cancel();
                setPinQuery("");
                setPinResults([]);
                setShowPinResults(false);
              }}
              aria-label={ceb ? "Pangita og lungsod o barangay" : "Search town or barangay"}
            />
            {showPinResults && pinResults.length > 0 && (
              <div className="absolute top-full left-0 mt-1.5 w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default/95 p-1.5 shadow-xl backdrop-blur-xl">
                {pinResults.map((item, idx) => (
                  <button
                    key={`${item.lat}-${item.lon}-${idx}`}
                    type="button"
                    onClick={() => selectPinSearchResult(item)}
                    className="flex min-h-[44px] w-full cursor-pointer items-center truncate rounded-xl px-3 py-2 text-left text-body-medium text-text-primary transition-colors hover:bg-background-secondary-hover"
                  >
                    <span className="truncate">{item.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Edge-to-Edge Satellite Map Surface */}
          <section
            id="field-map"
            className={
              onboarding
                ? "relative min-h-[380px] flex-1 overflow-hidden rounded-[24px] border border-border-button-default bg-background-secondary-default shadow-card sm:min-h-[460px]"
                : "rounded-[24px] border border-border-button-default bg-background-secondary-default p-1.5 shadow-card"
            }
          >
            <div
              className={
                onboarding
                  ? "absolute inset-1.5 overflow-hidden rounded-[18px]"
                  : "field-map-frame overflow-hidden rounded-[18px]"
              }
            >
              <Map
                onLocationSelect={handleLocationSelect}
                radius={scanRadius}
                mapCenter={mapCenter}
                selectedLocation={selectedLocation}
              />
            </div>
          </section>

          {saveError && (
            <p
              role="alert"
              className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[13px] font-medium text-red-400"
            >
              {saveError}
            </p>
          )}

          {/* Bottom HIG Confirmation Dock */}
          <footer className="flex flex-col gap-3 rounded-[24px] border border-border-button-default bg-background-inner-default p-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p role="status" className="min-w-0 flex-1 text-[14px] leading-snug text-text-secondary">
              {drawBoundary ? (
                <>
                  <b className="font-semibold text-text-primary tabular-nums">
                    {boundary.length} {ceb ? "ka kanto" : boundary.length === 1 ? "corner" : "corners"}
                    {estimatedArea ? ` · ${estimatedArea}` : ""}
                  </b>{" "}
                  ·{" "}
                  {boundary.length < 3
                    ? ceb
                      ? "Pindota ang labing menos tulo ka kanto palibot sa uma."
                      : "Tap at least three corners around your field."
                    : !validBoundary
                      ? ceb
                        ? "Susiha ang sukod ug ayaw ipagkrus ang mga linya."
                        : "Check the field size and avoid crossing edges."
                      : outlineClosed
                        ? ceb
                          ? "Sirado na ang utlanan. Andam na i-confirm."
                          : "Outline closed and ready to confirm."
                        : boundary.length >= 50
                          ? ceb
                            ? "Kutob sa 50 ka kanto. Isira ang utlanan."
                            : "50-corner limit reached. Close the outline."
                          : ceb
                            ? "Pindota ang unang kanto o 'Isira ang utlanan'."
                            : "Tap the first corner or Close outline to finish."}
                </>
              ) : farmPin ? (
                <>
                  <b className="font-semibold text-text-primary tabular-nums">
                    {farmPin.lat.toFixed(4)}° N, {farmPin.lng.toFixed(4)}° E
                  </b>{" "}
                  ·{" "}
                  {ceb
                    ? "Nabutang na ang pin. Pindota o guyora aron i-adjust."
                    : "Pin placed. Tap elsewhere or drag to fine-tune."}
                </>
              ) : ceb ? (
                "Pindota bisan asa sa mapa aron ibutang ang pin sa imong uma."
              ) : (
                "Tap anywhere on the satellite map to drop your farm pin."
              )}
            </p>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              {drawBoundary ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="medium"
                    data-haptic
                    disabled={!boundary.length || savingOnboarding}
                    onClick={() => (outlineClosed ? setOutlineClosed(false) : setFarmBoundary(boundary.slice(0, -1)))}
                    className="min-h-[44px] rounded-full! px-4"
                  >
                    {ceb ? "Ibalik" : "Undo"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="medium"
                    data-haptic
                    disabled={!boundary.length || savingOnboarding}
                    onClick={() => setFarmBoundary([])}
                    className="min-h-[44px] rounded-full! px-4"
                  >
                    {ceb ? "Sugdi usab" : "Clear"}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="medium"
                  data-haptic
                  disabled={!farmPin || savingOnboarding}
                  onClick={() => setFarmPin(null)}
                  className="min-h-[44px] rounded-full! px-4"
                >
                  {ceb ? "Tangtangon ang pin" : "Clear pin"}
                </Button>
              )}

              {drawBoundary && validBoundary && !outlineClosed ? (
                <Button
                  type="button"
                  variant="primary"
                  size="medium"
                  data-haptic
                  onClick={() => setOutlineClosed(true)}
                  className="min-h-[48px] flex-1 rounded-full! px-6 font-semibold sm:flex-none"
                >
                  {ceb ? "Isira ang utlanan" : "Close outline"}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="medium"
                  leadingIcon={RiCheckLine}
                  data-haptic
                  disabled={(drawBoundary ? !validBoundary : !farmPin) || savingOnboarding}
                  onClick={() => void saveFarm()}
                  className="min-h-[48px] flex-1 rounded-full! px-6 font-semibold sm:flex-none"
                >
                  {savingOnboarding
                    ? "Finishing setup…"
                    : onboarding
                      ? "Confirm & Finish"
                      : ceb
                        ? "Kumpirmaha ang uma"
                        : "Confirm field"}
                </Button>
              )}
            </div>
          </footer>
        </div>
      </div>
    );
  }

  // Standard Map Monitoring Tab
  return (
    <div className="monitor-board">
      <header className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h1 className="text-title-1-medium text-text-primary">{ceb ? "Pagbantay sa uma" : "Field monitoring"}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-body-regular text-text-secondary">
            <RiMapPin2Fill className="size-4 shrink-0 text-[var(--kabaw-green)]" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
        </div>
        {selectedLocation && !loading && !isPlottingMainLocation && (
          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={RiRefreshLine}
            onClick={() => handleLocationSelect(selectedLocation.lat, selectedLocation.lng)}
          >
            {error
              ? ceb
                ? "Sulayi pag-usab"
                : "Retry scan"
              : scanResult
                ? ceb
                  ? "Susiha pag-usab"
                  : "Refresh scan"
                : ceb
                  ? "Susiha ang uma"
                  : "Scan field"}
          </Button>
        )}
      </header>

      <section id="field-map" className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
        {isPlottingMainLocation && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-inner-default text-[var(--kabaw-green)] shadow-card">
                <RiMap2Line className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-body-medium text-text-primary">{ceb ? "Mapa sa uma" : "Field map"}</h2>
                <p className="text-caption-1-regular text-text-secondary">
                  {ceb ? "Pindota ang imong uma sa mapa." : "Choose your field on the map."}
                </p>
              </div>
            </div>
            <Button type="button" variant="ghost" size="small" onClick={() => setIsPlottingMainLocation(false)}>
              {ceb ? "Kanselahon" : "Cancel"}
            </Button>
          </div>
        )}

        <div className="field-map-frame overflow-hidden rounded-2lg shadow-card">
          <Map
            onLocationSelect={handleLocationSelect}
            radius={scanRadius}
            mapCenter={mapCenter}
            selectedLocation={selectedLocation}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-3.5 py-2.5 shadow-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption-1-medium text-text-secondary">
              <strong className="text-body-medium text-text-primary">Sentinel-2</strong>
              <span>
                {selectedField?.boundary
                  ? ceb
                    ? "Utlanan sa uma"
                    : "Field boundary"
                  : `${scanRadius} m ${ceb ? "sukod" : "radius"}`}
              </span>
              {scanResult && (
                <span className="tabular-nums">
                  {ceb ? "Naobserbahan · " : "Observed · "}
                  {scanResult.observation_date || (ceb ? "Walay petsa" : "Date unavailable")}
                </span>
              )}
            </div>
            <Chip variant="caption" color={loading || scanResult ? "lime" : "soft"} className="gap-1.5" role="status">
              {loading ? (
                <RiLoader4Line className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
              ) : scanResult ? (
                <StatusDot color="green" halo={false} />
              ) : (
                <span className="inline-block size-1.5 shrink-0 rounded-full bg-text-tertiary/60" aria-hidden />
              )}
              {status}
            </Chip>
          </div>

          {error && !loading && (
            <p
              role="alert"
              className="rounded-2lg border border-border-button-default bg-background-inner-default px-3.5 py-2.5 text-body-regular text-text-primary shadow-card"
            >
              {error}
            </p>
          )}

          {(loading || scanResult) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-busy={loading}>
              <div className="flex items-center justify-between gap-3 rounded-2lg bg-background-inner-default px-3.5 py-3 shadow-card">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-[var(--kabaw-green)]">
                    <RiLeafFill className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body-medium text-text-primary">
                      {ceb ? "Pagkalunhaw sa tanom" : "Vegetation greenness"}
                    </p>
                    <p className="text-caption-1-regular text-text-secondary">NDVI</p>
                  </div>
                </div>
                <strong className="shrink-0 text-title-1-medium text-text-primary tabular-nums">
                  {loading ? <Skeleton shape="text" className="h-7 w-14" /> : ndviReady ? scanResult!.ndvi_score.toFixed(2) : "—"}
                </strong>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2lg bg-background-inner-default px-3.5 py-3 shadow-card">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-background-secondary-default text-[var(--kabaw-green)]">
                    <RiDropFill className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body-medium text-text-primary">
                      {ceb ? "Tubig sa ibabaw" : "Surface water indicator"}
                    </p>
                    <p className="text-caption-1-regular text-text-secondary">NDWI</p>
                  </div>
                </div>
                <strong className="shrink-0 text-title-1-medium text-text-primary tabular-nums">
                  {loading ? <Skeleton shape="text" className="h-7 w-14" /> : ndwiReady ? scanResult!.ndwi_score.toFixed(2) : "—"}
                </strong>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
