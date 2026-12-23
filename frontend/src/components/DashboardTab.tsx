import { SetupProgress } from "./SetupProgress";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { StatusDot } from "@/components/base/badges/status-dot";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Skeleton } from "./ui/boardui/skeleton";
import { RiDropFill, RiLeafFill, RiLoader4Line, RiMap2Line, RiMapPin2Fill, RiRefreshLine } from "@remixicon/react";
import { useAppStore, type FieldPoint } from "@/store";
import dynamic from "next/dynamic";

const Map = dynamic(() => import("@/components/Map"), { ssr: false });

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
}: {
  loading: boolean;
  error: string;
  handleLocationSelect: (lat: number, lng: number) => void;
}) {
  const {
    scanResult,
    mapCenter,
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
  } = useAppStore();

  const ceb = farmerLanguage === "ceb";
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
      return cross(start, end, other) * cross(start, end, next) < 0 && cross(other, next, start) * cross(other, next, end) < 0;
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
        return area + (point.lng - origin.lng) * (next.lat - origin.lat) - (next.lng - origin.lng) * (point.lat - origin.lat);
      }, 0),
    ) > 1e-12;

  const estimatedArea = validBoundary ? formatArea(estimateAreaSqm(boundary)) : null;

  const saveFarm = () => {
    if (!farmDraft || (drawBoundary ? !validBoundary : !farmPin)) return;
    const center = drawBoundary
      ? {
          lat: boundary.reduce((sum, point) => sum + point.lat, 0) / boundary.length,
          lng: boundary.reduce((sum, point) => sum + point.lng, 0) / boundary.length,
        }
      : farmPin!;
    addMonitoredBase({ ...farmDraft, ...center, boundary: drawBoundary ? boundary : undefined });
    const saved = useAppStore.getState().monitoredBases.at(-1);
    if (saved) selectField(saved.id);
    setIsPlottingMainLocation(false);
    if (saved) handleLocationSelect(saved.lat, saved.lng);
    if (saved) useAppStore.setState({ activeTab: "today", completedField: saved.id });
  };

  const selectedField = useAppStore((state) =>
    state.monitoredBases.find((field) => field.lat === selectedLocation?.lat && field.lng === selectedLocation?.lng),
  );

  const ndviReady = typeof scanResult?.ndvi_score === "number" && Number.isFinite(scanResult.ndvi_score);
  const ndwiReady = typeof scanResult?.ndwi_score === "number" && Number.isFinite(scanResult.ndwi_score);

  return (
    <div className={farmDraft ? "monitor-board monitor-board-setup" : "monitor-board"}>
      {!farmDraft && (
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
      )}

      {/* BoardUI Nested Map Surface */}
      <section id="field-map" className="monitor-grid flex flex-col gap-2! rounded-2xl bg-background-secondary-default p-2">
        {isPlottingMainLocation && !farmDraft && (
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

        {farmDraft && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2lg bg-background-inner-default px-3.5 py-2.5 shadow-card">
            <div className="min-w-0">
              <SetupProgress step={2} bisaya={ceb} />
              <strong className="mt-1 block text-headline-medium text-text-primary [overflow-wrap:anywhere]">{farmDraft.name}</strong>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                aria-label={ceb ? "Paagi sa pagpili sa uma" : "Mapping method"}
                selectedKeys={new Set([drawBoundary ? "boundary" : "pin"])}
                onSelectionChange={(keys) => {
                  const next = [...keys][0];
                  if (next === "boundary" || next === "pin") setDrawBoundary(next === "boundary");
                }}
              >
                <SegmentedControlItem id="boundary">{ceb ? "Utlanan" : "Boundary"}</SegmentedControlItem>
                <SegmentedControlItem id="pin">{ceb ? "Pin" : "Drop pin"}</SegmentedControlItem>
              </SegmentedControl>
              <Button type="button" variant="ghost" size="small" onClick={() => setIsPlottingMainLocation(false)}>
                {ceb ? "Kanselahon" : "Cancel"}
              </Button>
            </div>
          </div>
        )}

        <div className="field-map-frame overflow-hidden rounded-2lg shadow-card">
          <Map onLocationSelect={handleLocationSelect} radius={scanRadius} mapCenter={mapCenter} selectedLocation={selectedLocation} />
        </div>

        {farmDraft && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2lg bg-background-inner-default px-3.5 py-2.5 shadow-card">
            <p role="status" className="min-w-0 flex-1 text-body-regular text-text-secondary">
              {drawBoundary ? (
                <>
                  <b className="font-semibold text-text-primary tabular-nums">
                    {boundary.length} {ceb ? "ka kanto" : boundary.length === 1 ? "corner" : "corners"}
                    {estimatedArea ? ` · ${estimatedArea}` : ""}
                  </b>{" "}
                  ·{" "}
                  {boundary.length < 3
                    ? ceb
                      ? "Pindota ang matag kanto sa uma. Kinahanglan labing menos tulo."
                      : "Tap at least three corners around the field."
                    : !validBoundary
                      ? ceb
                        ? "Susiha ang sukod ug ayaw ipagkrus ang mga linya."
                        : "Check the field size and avoid crossing edges."
                      : outlineClosed
                        ? ceb
                          ? "Sirado na ang utlanan. Susiha una ang porma."
                          : "Outline closed. Check it before saving."
                        : boundary.length >= 50
                          ? ceb
                            ? "Kutob sa 50 ka kanto. Isira ang utlanan."
                            : "50-corner limit. Close the outline."
                          : ceb
                            ? "Pindota ang unang kanto aron masira ang utlanan."
                            : "Tap the first corner to close, or add another."}
                </>
              ) : farmPin ? (
                ceb ? (
                  "Nabutang na ang pin. Pindota ang mapa aron ibalhin."
                ) : (
                  "Pin placed. Tap again to move it."
                )
              ) : ceb ? (
                "Pindota ang tunga sa imong uma."
              ) : (
                "Tap the center of your field."
              )}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {drawBoundary && (
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  data-haptic
                  disabled={!boundary.length}
                  onClick={() => (outlineClosed ? setOutlineClosed(false) : setFarmBoundary(boundary.slice(0, -1)))}
                >
                  {ceb ? "Ibalik" : "Undo"}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="small"
                data-haptic
                disabled={drawBoundary ? !boundary.length : !farmPin}
                onClick={() => (drawBoundary ? setFarmBoundary([]) : setFarmPin(null))}
              >
                {ceb ? "Sugdi usab" : "Reset"}
              </Button>
              {drawBoundary && validBoundary && !outlineClosed ? (
                <Button type="button" variant="primary" size="small" data-haptic onClick={() => setOutlineClosed(true)}>
                  {ceb ? "Isira ang utlanan" : "Close outline"}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  data-haptic
                  disabled={drawBoundary ? !validBoundary : !farmPin}
                  onClick={saveFarm}
                >
                  {ceb ? "I-save ang uma" : "Save field"}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Sentinel-2 Telemetry Strip (BoardUI Inner Band) */}
        {!farmDraft && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-3.5 py-2.5 shadow-card">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption-1-medium text-text-secondary">
                <strong className="text-body-medium text-text-primary">Sentinel-2</strong>
                <span>{selectedField?.boundary ? (ceb ? "Utlanan sa uma" : "Field boundary") : `${scanRadius} m ${ceb ? "sukod" : "radius"}`}</span>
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
              <p role="alert" className="rounded-2lg border border-border-button-default bg-background-inner-default px-3.5 py-2.5 text-body-regular text-text-primary shadow-card">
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
                      <p className="truncate text-body-medium text-text-primary">{ceb ? "Pagkalunhaw sa tanom" : "Vegetation greenness"}</p>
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
                      <p className="truncate text-body-medium text-text-primary">{ceb ? "Tubig sa ibabaw" : "Surface water indicator"}</p>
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
        )}
      </section>
    </div>
  );
}
