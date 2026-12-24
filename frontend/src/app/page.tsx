"use client";

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import { SearchField } from "@/components/ui/boardui/dashboard";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { useTheme } from "next-themes";
import {
  RiAddLine,
  RiCrosshair2Line,
  RiHome7Fill,
  RiHome7Line,
  RiMapPin2Fill,
  RiMapPin2Line,
  RiMenuLine,
  RiMoonLine,
  RiPlantFill,
  RiPlantLine,
  RiSettings4Fill,
  RiSettings4Line,
  RiSunLine,
} from "@remixicon/react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { useAppStore } from "@/store";
import { useDebouncedCallback } from "use-debounce";

import DashboardTab from "@/components/DashboardTab";
import { FarmToday, MyFarmHome } from "@/components/FarmerWorkspace";
import OnboardingWelcome, { type OnboardingSeed } from "@/components/OnboardingWelcome";
import FieldPreferences, { FieldFeedback } from "@/components/FieldPreferences";
import { runAction, type KabawAction } from "@/lib/actions";
import { buildWorkspaceSnapshot, registerFarmerAccount, syncAccountWorkspace } from "@/lib/auth";
import KabawSidebar from "@/components/KabawSidebar";
import SetMainBaseModal from "@/components/SetMainBaseModal";
import SetPrimaryBaseModal from "@/components/SetPrimaryBaseModal";
import WaypointNameModal from "@/components/WaypointNameModal";

type SearchResult = { lat: string; lon: string; display_name: string };

const EMPTY_ONBOARDING_SEED: OnboardingSeed = {
  step: 1,
  farmerName: "",
  identifier: "",
  password: "",
  pin: "",
  fieldName: "",
  crop: undefined,
  stage: "growing",
  waterAccess: "unknown",
};

function useStoreHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) {
      const id = window.setTimeout(() => setHydrated(true), 0);
      return () => window.clearTimeout(id);
    }
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);
  return hydrated;
}

export default function Home() {
  const hydrated = useStoreHydrated();

  const {
    activeTab,
    setActiveTab,
    setMapCenter,
    setSelectedLocation,
    setScanResult,
    setLocationName,
    farmerLanguage,
    authAccount,
    setAuthAccount,
    hasCompletedOnboarding,
    setProfileName,
    setFarmDraft,
    setDrawBoundary,
    setShowMainBaseModal,
    isPlottingMainLocation,
    setIsPlottingMainLocation,
    addMonitoredBase,
    selectField,
    farmDraft,
    monitoredBases,
    primaryBaseId,
    selectedLocation,
    scanRadius,
    toastMessage,
    setToastMessage,
  } = useAppStore();

  const ceb = farmerLanguage === "ceb";
  const { resolvedTheme, setTheme } = useTheme();
  const themeReady = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const [onboardingSeed, setOnboardingSeed] = useState<OnboardingSeed>(EMPTY_ONBOARDING_SEED);

  // Clear any cached onboarding draft/credentials whenever the user signs out
  useEffect(
    () =>
      useAppStore.subscribe((next, prev) => {
        if (prev.authAccount && !next.authAccount) {
          setOnboardingSeed(EMPTY_ONBOARDING_SEED);
        }
      }),
    [],
  );

  // Automatically sync workspace edits whenever an authenticated farmer updates farm data
  const debouncedAccountSync = useDebouncedCallback(() => {
    void syncAccountWorkspace();
  }, 900);

  useEffect(
    () =>
      useAppStore.subscribe((next, prev) => {
        if (!next.authAccount) return;
        if (
          next.monitoredBases !== prev.monitoredBases ||
          next.primaryBaseId !== prev.primaryBaseId ||
          next.waypoints !== prev.waypoints ||
          next.profileName !== prev.profileName ||
          next.farmerLanguage !== prev.farmerLanguage ||
          next.savedObservations !== prev.savedObservations
        ) {
          debouncedAccountSync();
        }
      }),
    [debouncedAccountSync],
  );

  const tabTitle =
    activeTab === "today"
      ? ceb
        ? "Karon"
        : "Today"
      : activeTab === "dashboard"
        ? ceb
          ? "Akong Uma"
          : "My Farm"
        : activeTab === "map"
          ? ceb
            ? "Mapa"
            : "Map"
          : ceb
            ? "Mga Setting"
            : "Settings";

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage, setToastMessage]);

  const [loading, setLoading] = useState(false);
  const scanController = useRef<AbortController | null>(null);
  const [error, setError] = useState("");

  useEffect(
    () =>
      useAppStore.subscribe((next, prev) => {
        if (next.selectedLocation === prev.selectedLocation) return;
        scanController.current?.abort();
        setLoading(false);
        setError("");
        const url = new URL(window.location.href);
        for (const key of ["lat", "lng"] as const) {
          if (next.selectedLocation) url.searchParams.set(key, String(next.selectedLocation[key]));
          else url.searchParams.delete(key);
        }
        window.history.replaceState(null, "", url);
      }),
    [],
  );

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const debouncedSearch = useDebouncedCallback(async (query: string) => {
    if (query.length < 3) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`,
      );
      const data: unknown = await res.json();
      setSearchResults(Array.isArray(data) ? (data as SearchResult[]) : []);
      setShowSearchResults(true);
    } catch (err) {
      console.error(err);
    }
  }, 500);

  const handleSearchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    debouncedSearch(query);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.length >= 3) {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=5`,
        );
        const data: unknown = await res.json();
        setSearchResults(Array.isArray(data) ? (data as SearchResult[]) : []);
        setShowSearchResults(true);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleLocationSelect = useCallback(
    async (lat: number, lng: number) => {
      scanController.current?.abort();
      const controller = new AbortController();

      const field = useAppStore
        .getState()
        .monitoredBases.find((base) => base.lat === lat && base.lng === lng);
      setSelectedLocation({ lat, lng });
      scanController.current = controller;
      setLocationName(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      setLoading(true);
      setError("");
      setScanResult(null);

      if (typeof window !== "undefined") {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set("lat", lat.toString());
        newUrl.searchParams.set("lng", lng.toString());
        window.history.replaceState(null, "", newUrl.toString());
      }

      if (field) setLocationName(field.name);
      else
        void (async () => {
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
              { signal: controller.signal },
            );
            const data = await res.json();
            if (controller.signal.aborted) return;
            if (data && data.display_name) {
              const nameParts = data.display_name.split(",");
              const name = nameParts.slice(0, 2).join(",").trim();
              setLocationName(name);
            } else {
              setLocationName(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
            }
          } catch (err) {
            if (controller.signal.aborted) return;
            console.error("Reverse geocoding failed", err);
            setLocationName(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          }
        })();

      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
        const response = await fetch(`${apiUrl}/api/analyze`, {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat,
            lng,
            radius: useAppStore.getState().scanRadius,
            boundary: field?.boundary,
            timeframe: useAppStore.getState().timeframe,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          throw new Error(
            typeof errorData?.detail === "string"
              ? errorData.detail
              : "Unable to analyze this area. Check the field boundary or try again.",
          );
        }
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (typeof data.message === "string" && /simulated satellite data/i.test(data.message)) {
          throw new Error("Satellite readings are unavailable. The server returned simulated data.");
        }
        setScanResult(data);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "";
        if (message.includes("Failed to fetch") || err instanceof TypeError) {
          setError("Satellite service unavailable. Check your connection and retry.");
        } else {
          setError(message || "Satellite telemetry unavailable.");
        }
      } finally {
        if (scanController.current === controller) setLoading(false);
      }
    },
    [setLocationName, setScanResult, setSelectedLocation],
  );

  useEffect(() => {
    if (!hydrated || !hasCompletedOnboarding) return;
    const id = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const lat = params.get("lat"),
        lng = params.get("lng");
      if (!lat || !lng) {
        const state = useAppStore.getState();
        const main = state.monitoredBases.find((f) => f.id === state.primaryBaseId) ?? state.monitoredBases[0];
        if (main) state.setPrimaryBaseId(main.id);
        return;
      }
      const parsedLat = Number.parseFloat(lat),
        parsedLng = Number.parseFloat(lng);
      if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
        setMapCenter({ lat: parsedLat, lng: parsedLng });
        handleLocationSelect(parsedLat, parsedLng);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [hydrated, hasCompletedOnboarding, handleLocationSelect, setMapCenter]);

  useEffect(() => {
    if (!hydrated || !hasCompletedOnboarding) return;
    const act = (event: Event) => {
      const action = (event as CustomEvent<KabawAction>).detail;
      if (action === "add") {
        setActiveTab("map");
        setShowMainBaseModal(true);
        return;
      }
      if (action === "weather") {
        setActiveTab("today");
        window.setTimeout(() => document.getElementById("weather")?.scrollIntoView({ behavior: "smooth" }), 80);
        return;
      }
      if (action === "note") {
        setActiveTab("dashboard");
        window.setTimeout(() => {
          const input = document.querySelector<HTMLTextAreaElement>("[data-myfarm-note-input]");
          input?.scrollIntoView({ behavior: "smooth", block: "center" });
          input?.focus();
        }, 140);
        return;
      }
      const state = useAppStore.getState();
      const field =
        action === "main"
          ? state.monitoredBases.find((f) => f.id === state.primaryBaseId)
          : state.monitoredBases.find(
              (f) => f.lat === state.selectedLocation?.lat && f.lng === state.selectedLocation?.lng,
            );
      const place = field ?? state.selectedLocation;
      setActiveTab("map");
      if (place) handleLocationSelect(place.lat, place.lng);
    };
    window.addEventListener("kabaw:action", act);
    const url = new URL(window.location.href),
      shortcut = url.searchParams.get("action");
    if (shortcut && ["add", "scan", "weather", "main", "note"].includes(shortcut)) {
      window.setTimeout(() => runAction(shortcut as KabawAction), 350);
      url.searchParams.delete("action");
      window.history.replaceState(null, "", url);
    }
    return () => window.removeEventListener("kabaw:action", act);
  }, [hydrated, hasCompletedOnboarding, handleLocationSelect, setActiveTab, setShowMainBaseModal]);

  const selectSearchResult = (result: SearchResult) => {
    const lat = Number.parseFloat(result.lat);
    const lng = Number.parseFloat(result.lon);
    const name = result.display_name.split(",")[0];
    setMapCenter({ lat, lng });
    setSearchQuery(name);
    setLocationName(name);
    setShowSearchResults(false);
    setActiveTab("map");
    handleLocationSelect(lat, lng);
  };

  const headerDate = (() => {
    const now = new Date();
    if (!ceb) {
      return new Intl.DateTimeFormat("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        timeZone: "Asia/Manila",
      }).format(now);
    }
    const parts = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "numeric",
      day: "numeric",
      timeZone: "Asia/Manila",
    }).formatToParts(now);
    const wdMap: Record<string, string> = {
      Sun: "Domingo",
      Mon: "Lunes",
      Tue: "Martes",
      Wed: "Miyerkules",
      Thu: "Huwebes",
      Fri: "Biyernes",
      Sat: "Sabado",
    };
    const moNames = [
      "Enero",
      "Pebrero",
      "Marso",
      "Abril",
      "Mayo",
      "Hunyo",
      "Hulyo",
      "Agosto",
      "Septyembre",
      "Oktubre",
      "Nobyembre",
      "Disyembre",
    ];
    const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
    const mo = Number(parts.find((p) => p.type === "month")?.value ?? 1) - 1;
    const dy = parts.find((p) => p.type === "day")?.value ?? "";
    return `${wdMap[wd] ?? wd}, ${moNames[mo] ?? ""} ${dy}`;
  })();

  const activeField =
    monitoredBases.find((f) =>
      selectedLocation ? f.lat === selectedLocation.lat && f.lng === selectedLocation.lng : f.id === primaryBaseId,
    ) ?? monitoredBases.find((f) => f.id === primaryBaseId);

  const headerSubtitle =
    activeTab === "today"
      ? headerDate
      : activeTab === "dashboard"
        ? activeField
          ? `${activeField.name} · ${monitoredBases.length} ${ceb ? "uma" : monitoredBases.length === 1 ? "saved field" : "saved fields"}`
          : ceb
            ? "Wala pay natipigang uma"
            : "No saved fields yet"
        : activeTab === "map"
          ? activeField
            ? `${activeField.name} · ${activeField.boundary ? (ceb ? "Utlanan" : "Mapped boundary") : `${scanRadius} m ${ceb ? "sukod" : "radius"}`}`
            : ceb
              ? "Pindota ang mapa aron mag-scan"
              : "Tap the map to scan"
          : ceb
            ? "Mga gusto ug pahibalo"
            : "Preferences & alerts";

  if (!hydrated) {
    return <div className="min-h-dvh w-full bg-background-full" />;
  }

  // Mandatory onboarding whenever no account is signed in or first field has not been completed
  const isOnboarding = !authAccount || !hasCompletedOnboarding || monitoredBases.length === 0;

  if (isOnboarding) {
    // Edge case: user signed into an existing account that had 0 saved fields -> resume at Step 3
    const effectiveSeed: OnboardingSeed =
      authAccount && !onboardingSeed.identifier
        ? {
            ...onboardingSeed,
            step: 3,
            farmerName: authAccount.name,
            identifier: authAccount.identifier,
          }
        : onboardingSeed;

    return (
      <MotionConfig reducedMotion="user">
        <FieldFeedback />
        {!isPlottingMainLocation || !farmDraft ? (
          <OnboardingWelcome
            initialSeed={effectiveSeed}
            onSeedChange={setOnboardingSeed}
            onContinueToMap={(seed) => {
              setOnboardingSeed({ ...seed, step: 3 });
              if (seed.farmerName) setProfileName(seed.farmerName);
              const resolvedFieldName =
                seed.fieldName ||
                (seed.farmerName ? `${seed.farmerName}'s Field` : "Main Field");
              setDrawBoundary(false);
              setFarmDraft({
                name: resolvedFieldName,
                crop: seed.crop,
                stage: seed.stage,
                waterAccess: seed.waterAccess,
              });
              setIsPlottingMainLocation(true);
              setActiveTab("map");
            }}
          />
        ) : (
          <div className="min-h-dvh w-full bg-background-full text-text-primary">
            <DashboardTab
              loading={loading}
              error={error}
              handleLocationSelect={handleLocationSelect}
              onboarding
              onBack={() => {
                setOnboardingSeed((prev) => ({ ...prev, step: 3 }));
                setIsPlottingMainLocation(false);
              }}
              onOnboardingConfirm={async (fieldInput) => {
                if (!authAccount) {
                  const tempId = Math.random().toString(36).slice(2, 11);
                  const initialBase = {
                    ...fieldInput,
                    id: tempId,
                    dateAdded: new Date().toISOString(),
                    radius: fieldInput.radius ?? useAppStore.getState().scanRadius,
                  };
                  const initialSnapshot = {
                    ...buildWorkspaceSnapshot(),
                    profileName: onboardingSeed.farmerName.trim(),
                    monitoredBases: [initialBase],
                    primaryBaseId: tempId,
                  };
                  const registered = await registerFarmerAccount({
                    identifier: onboardingSeed.identifier,
                    name: onboardingSeed.farmerName,
                    password: onboardingSeed.password,
                    pin: onboardingSeed.pin,
                    workspace: initialSnapshot,
                  });
                  addMonitoredBase(fieldInput);
                  const saved = useAppStore.getState().monitoredBases.at(-1);
                  if (saved) selectField(saved.id);
                  setAuthAccount(registered);
                  await syncAccountWorkspace();
                  setOnboardingSeed(EMPTY_ONBOARDING_SEED);
                  setIsPlottingMainLocation(false);
                  if (saved) {
                    handleLocationSelect(saved.lat, saved.lng);
                    setToastMessage({
                      type: "success",
                      title: "Account & field ready",
                      text: `${saved.name} is saved and tracking local weather & Sentinel-2 passes.`,
                    });
                  }
                  useAppStore.setState({ activeTab: "today", hasCompletedOnboarding: true });
                  return;
                }

                addMonitoredBase(fieldInput);
                const saved = useAppStore.getState().monitoredBases.at(-1);
                if (saved) selectField(saved.id);
                await syncAccountWorkspace();
                setOnboardingSeed(EMPTY_ONBOARDING_SEED);
                setIsPlottingMainLocation(false);
                if (saved) {
                  handleLocationSelect(saved.lat, saved.lng);
                  setToastMessage({
                    type: "success",
                    title: "Field ready",
                    text: `${saved.name} is saved and tracking local weather & Sentinel-2 passes.`,
                  });
                }
                useAppStore.setState({ activeTab: "today", hasCompletedOnboarding: true });
              }}
            />
          </div>
        )}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="workspace-shell">
        <KabawSidebar
          onLocationSelect={handleLocationSelect}
          onOpenSettings={() => setActiveTab("settings")}
          className="hidden lg:flex"
        />

        {/* Below lg the BoardUI sidebar rides in as an overlay drawer */}
        <AnimatePresence>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-[10050] flex lg:hidden">
              <motion.button
                type="button"
                aria-label={ceb ? "Isira ang menu" : "Close navigation"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setMobileNavOpen(false)}
                className="absolute inset-0 cursor-pointer bg-black/45 backdrop-blur-[2px]"
              />
              <motion.div
                initial={{ x: -280, opacity: 0.9 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -280, opacity: 0.9 }}
                transition={{ type: "spring", bounce: 0, duration: 0.36 }}
                drag="x"
                dragConstraints={{ left: -280, right: 0 }}
                dragElastic={{ left: 0.08, right: 0.12 }}
                dragMomentum={false}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -75 || info.velocity.x < -350) setMobileNavOpen(false);
                }}
                className="relative flex h-full p-3"
              >
                <KabawSidebar
                  mobile
                  onClose={() => setMobileNavOpen(false)}
                  onLocationSelect={handleLocationSelect}
                  onOpenSettings={() => setActiveTab("settings")}
                  className="flex"
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <main className="workspace-main">
          <FieldFeedback />
          <SetMainBaseModal />
          <SetPrimaryBaseModal />
          <WaypointNameModal />

          {/* Header (z-[9999] to stay above Leaflet map) */}
          <header className="workspace-header relative z-[9999] flex shrink-0 flex-col items-center justify-between gap-3 px-4 py-3 backdrop-blur-xl transition-colors duration-300 md:flex-row md:gap-6 md:px-8 md:py-4">
            {/* LEFT: Menu & Title (<lg drawer trigger) */}
            <div className="flex w-full flex-shrink-0 items-center justify-between gap-2 md:w-auto md:justify-start md:gap-4 lg:hidden">
              <div className="mobile-header-brand flex items-center gap-2 md:gap-3 lg:hidden">
                <Button
                  type="button"
                  variant="secondary"
                  size="medium"
                  iconOnly
                  leadingIcon={RiMenuLine}
                  aria-label={ceb ? "Ablihi ang menu" : "Open navigation"}
                  aria-expanded={mobileNavOpen}
                  onClick={() => setMobileNavOpen(true)}
                  className="ios26-glass-circle min-h-[44px] min-w-[44px] rounded-full!"
                />
                <div className="mobile-page-title">
                  <h2>{tabTitle}</h2>
                  {activeTab === "today" ? (
                    <time suppressHydrationWarning>{headerSubtitle}</time>
                  ) : (
                    <p className="header-subtitle truncate">{headerSubtitle}</p>
                  )}
                </div>
              </div>

              {/* RIGHT CONTROLS ON MOBILE */}
              {activeTab !== "settings" && !isPlottingMainLocation && (
                <div className="mobile-header-actions flex flex-shrink-0 items-center gap-2 md:hidden">
                  <Button
                    type="button"
                    variant="primary"
                    size="medium"
                    iconOnly
                    leadingIcon={RiAddLine}
                    aria-label={ceb ? "Dugang uma" : "Add field"}
                    data-haptic
                    onClick={() => runAction("add")}
                    className="min-h-[44px] min-w-[44px] rounded-full! shadow-[0_8px_28px_rgba(36,92,64,0.28)]"
                  />
                </div>
              )}
            </div>

            <div className="desktop-page-title hidden lg:flex">
              <p className="desktop-page-heading">{tabTitle}</p>
              {activeTab === "today" ? (
                <time suppressHydrationWarning>{headerSubtitle}</time>
              ) : (
                <p className="header-subtitle truncate">{headerSubtitle}</p>
              )}
            </div>

            {/* CENTER: Global Map Search */}
            <div
              className={`${activeTab === "map" && !farmDraft ? "" : "hidden!"} group relative z-[100] order-last mx-auto mt-2 w-full max-w-xl md:order-none md:mt-0 md:flex-1`}
            >
              <form onSubmit={handleSearchSubmit}>
                <SearchField
                  id="location-search"
                  name="location-search"
                  placeholder={ceb ? "Pangita og uma o barangay" : "Search for a field or barangay"}
                  value={searchQuery}
                  onChange={handleSearchInput}
                  onFocus={() => {
                    if (searchResults.length > 0) setShowSearchResults(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setShowSearchResults(false);
                  }}
                  onClear={() => {
                    debouncedSearch.cancel();
                    setSearchQuery("");
                    setSearchResults([]);
                    setShowSearchResults(false);
                    document.getElementById("location-search")?.focus();
                  }}
                  aria-label={ceb ? "Pangita og lokasyon" : "Search for a location"}
                />
              </form>

              <AnimatePresence>
                {showSearchResults && searchQuery.trim().length >= 3 && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ type: "spring", bounce: 0, duration: 0.25 }}
                    className="absolute top-full left-0 mt-2 w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default/90 p-1.5 shadow-xl backdrop-blur-xl"
                  >
                    {searchResults.length === 0 ? (
                      <div className="p-3 text-center text-body-regular text-text-tertiary">
                        {ceb ? "Walay nakit-an" : "No results found"}
                      </div>
                    ) : (
                      searchResults.map((res, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => selectSearchResult(res)}
                          className="flex min-h-[44px] w-full cursor-pointer items-center truncate rounded-xl px-3 py-2 text-left text-body-medium text-text-primary transition-colors hover:bg-background-secondary-hover"
                        >
                          <span className="truncate">{res.display_name}</span>
                        </button>
                      ))
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* RIGHT: Controls (Desktop Only) */}
            <div className="ml-auto hidden flex-shrink-0 items-center gap-2.5 md:flex">
              {activeTab !== "settings" && !isPlottingMainLocation && (
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  leadingIcon={RiAddLine}
                  data-haptic
                  onClick={() => runAction("add")}
                  className="rounded-full! px-3.5"
                >
                  {ceb ? "Dugang uma" : "Add field"}
                </Button>
              )}
              {themeReady && (
                <SegmentedControl
                  aria-label={ceb ? "Tema sa screen" : "Theme"}
                  selectedKeys={new Set([resolvedTheme === "dark" ? "dark" : "light"])}
                  onSelectionChange={(keys) => {
                    const next = [...keys][0];
                    if (next === "light" || next === "dark") setTheme(next);
                  }}
                >
                  <SegmentedControlItem id="light" aria-label={ceb ? "Hayag nga tema" : "Light mode"} className="px-2">
                    <RiSunLine className="size-4" aria-hidden />
                  </SegmentedControlItem>
                  <SegmentedControlItem id="dark" aria-label={ceb ? "Ngitngit nga tema" : "Dark mode"} className="px-2">
                    <RiMoonLine className="size-4" aria-hidden />
                  </SegmentedControlItem>
                </SegmentedControl>
              )}
            </div>
          </header>

          <div className="workspace-scroll" key={activeTab}>
            {activeTab === "today" ? (
              <section className="workspace-page">
                <FarmToday onScan={handleLocationSelect} />
              </section>
            ) : activeTab === "dashboard" ? (
              <section className="workspace-page">
                <MyFarmHome />
              </section>
            ) : activeTab === "settings" ? (
              <section className="workspace-page">
                <FieldPreferences />
              </section>
            ) : (
              <section id="dashboard" className="workspace-page">
                <DashboardTab loading={loading} error={error} handleLocationSelect={handleLocationSelect} />
              </section>
            )}
          </div>

          <nav className="mobile-tabbar" aria-label={ceb ? "Pangunang menu" : "Main navigation"}>
            {(
              [
                { key: "today", label: ceb ? "Karon" : "Today", Icon: RiHome7Line, ActiveIcon: RiHome7Fill },
                { key: "dashboard", label: ceb ? "Akong Uma" : "My Farm", Icon: RiPlantLine, ActiveIcon: RiPlantFill },
                { key: "map", label: ceb ? "Mapa" : "Map", Icon: RiMapPin2Line, ActiveIcon: RiMapPin2Fill },
                { key: "settings", label: ceb ? "Setting" : "Settings", Icon: RiSettings4Line, ActiveIcon: RiSettings4Fill },
              ] as const
            ).map(({ key, label, Icon, ActiveIcon }) => {
              const active = activeTab === key;
              const Glyph = active ? ActiveIcon : Icon;
              return (
                <button
                  data-haptic
                  key={key}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setActiveTab(key)}
                  className="relative"
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-tabbar-pill"
                      aria-hidden
                      transition={{ type: "spring", bounce: 0, duration: 0.32 }}
                      className="mobile-tabbar-pill"
                    />
                  )}
                  <Glyph className="relative z-10 size-5" aria-hidden />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Plot Secondary Base Toast */}
          <AnimatePresence>
            {isPlottingMainLocation && !farmDraft && monitoredBases.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.96 }}
                transition={{ type: "spring", bounce: 0, duration: 0.32 }}
                className="fixed top-24 left-1/2 z-[9999] flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--kabaw-green)]/40 bg-[#1c1c1e]/95 px-6 py-3 text-sm font-semibold text-[#f5f5f7] shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl"
              >
                <RiCrosshair2Line className="h-5 w-5 animate-pulse text-[var(--kabaw-green)] motion-reduce:animate-none" aria-hidden />
                {ceb ? "Pindota bisan asa sa mapa aron ibutang ang uma" : "Plot another field: tap anywhere on the map"}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Real-time Toast Notifications */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                initial={{ opacity: 0, y: 36, scale: 0.94, x: "-50%" }}
                animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                exit={{ opacity: 0, y: 18, scale: 0.95, x: "-50%" }}
                transition={{ type: "spring", bounce: 0.12, duration: 0.36 }}
                className="ios26-glass-banner fixed bottom-24 left-1/2 z-[100000] flex items-center gap-3 rounded-[24px] px-4 py-3 text-text-primary"
              >
                <StatusDot color="green" />
                <div className="flex flex-col text-left">
                  <span className="text-[14px] leading-[17px] font-semibold tracking-[-0.23px] text-text-primary">
                    {toastMessage.title}
                  </span>
                  <span className="text-[13px] leading-[17px] font-normal text-text-secondary">
                    {toastMessage.text}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
