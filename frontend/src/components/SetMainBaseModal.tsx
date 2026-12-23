"use client";

import { SetupProgress } from "./SetupProgress";
import { useState } from "react";
import { RiArrowRightLine, RiPlantLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { useAppStore, type MonitoredBase } from "@/store";
import { cx } from "@/utils/cx";
import { crops } from "./FarmerWorkspace";

export default function SetMainBaseModal() {
  const {
    showMainBaseModal,
    setShowMainBaseModal,
    setFarmDraft,
    setActiveTab,
    setProfileName,
    profileName,
    setIsPlottingMainLocation,
    farmerLanguage,
    monitoredBases,
  } = useAppStore();
  const [name, setName] = useState("");
  const [crop, setCrop] = useState<MonitoredBase["crop"]>();
  const [farmerName, setFarmerName] = useState(profileName);
  const bisaya = farmerLanguage === "ceb";

  const close = () => {
    setShowMainBaseModal(false);
    setFarmerName(profileName);
    setName("");
    setCrop(undefined);
  };

  const fieldClass =
    "h-11 w-full rounded-2lg border border-border-button-default bg-background-secondary-default px-3 text-body-regular text-text-primary outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-border-focus-ring";

  return (
    <Modal
      isOpen={showMainBaseModal}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      size="md"
      overlayClassName="z-[10060]"
    >
      <ModalHeader
        icon={RiPlantLine}
        title={
          !profileName
            ? bisaya
              ? "Maayong adlaw! Unsay imong ngalan?"
              : "Welcome to KABAW"
            : bisaya
              ? "Unsa imong gitanom?"
              : "What do you grow?"
        }
        description={
          bisaya
            ? "Pilia ang tanom ug opsyonal nga detalye sa dili pa markahan ang uma sa mapa."
            : "Choose a crop and optional details before marking your field on the map."
        }
        closeLabel={bisaya ? "Isira" : "Close"}
      >
        <div className="mt-2.5">
          <SetupProgress step={1} bisaya={bisaya} />
        </div>
      </ModalHeader>

      <ModalBody>
        <form
          id="farm-setup-form"
          className="flex flex-col gap-4 py-1"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            if (farmerName.trim()) setProfileName(farmerName);
            setFarmDraft({
              stage: data.get("stage") as MonitoredBase["stage"],
              waterAccess: data.get("water") as MonitoredBase["waterAccess"],
              plantingDate: String(data.get("date") || "") || undefined,
              variety: String(data.get("variety") || "").trim() || undefined,
              name: name.trim() || (bisaya ? `Uma ${monitoredBases.length + 1}` : `Field ${monitoredBases.length + 1}`),
              crop,
            });
            setActiveTab("map");
            setIsPlottingMainLocation(true);
            close();
            requestAnimationFrame(() => document.getElementById("field-map")?.scrollIntoView({ block: "start" }));
          }}
        >
          {!profileName && (
            <label className="flex flex-col gap-1.5 text-caption-1-medium text-text-secondary">
              {bisaya ? "Unsa among itawag nimo?" : "What should we call you?"}
              <input
                autoComplete="given-name"
                value={farmerName}
                maxLength={60}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={bisaya ? "Imong ngalan" : "Your name"}
                className={fieldClass}
              />
            </label>
          )}

          <fieldset aria-label={bisaya ? "Pilia ang tanom sa imong uma" : "Choose the crop for this field"}>
            <legend className="mb-1.5 text-caption-1-medium text-text-secondary">
              {bisaya ? "Tanom" : "Crop"}
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(crops).map(([value, label]) => {
                const selected = crop === value;
                return (
                  <label
                    key={value}
                    data-haptic
                    className={cx(
                      "flex min-h-[44px] cursor-pointer items-center rounded-2lg border px-3 py-2 text-body-medium transition-colors",
                      selected
                        ? "border-[var(--kabaw-green)] bg-status-lime-background text-[var(--kabaw-green)]"
                        : "border-border-button-default bg-background-inner-default text-text-primary hover:bg-background-secondary-hover",
                    )}
                  >
                    <input
                      type="radio"
                      name="crop"
                      value={value}
                      checked={selected}
                      onChange={() => setCrop(value as MonitoredBase["crop"])}
                      className="sr-only"
                    />
                    <span className="truncate">
                      {bisaya && value === "mixed" ? "Sagol nga tanom" : bisaya && value === "other" ? "Lain nga tanom" : label}
                    </span>
                  </label>
                );
              })}
              <label
                data-haptic
                className={cx(
                  "col-span-2 flex min-h-[44px] cursor-pointer items-center rounded-2lg border px-3 py-2 text-body-medium transition-colors",
                  !crop
                    ? "border-[var(--kabaw-green)] bg-status-lime-background text-[var(--kabaw-green)]"
                    : "border-border-button-default bg-background-inner-default text-text-primary hover:bg-background-secondary-hover",
                )}
              >
                <input
                  type="radio"
                  name="crop"
                  checked={!crop}
                  onChange={() => setCrop(undefined)}
                  className="sr-only"
                />
                <span>{bisaya ? "Wala pa makadesisyon" : "Undecided"}</span>
              </label>
            </div>
          </fieldset>

          <label className="flex flex-col gap-1.5 text-caption-1-medium text-text-secondary">
            {bisaya ? "Ngalan sa uma (opsyonal)" : "Field name (optional)"}
            <input
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
              placeholder={bisaya ? "Pananglitan, Uma sa Miarayon" : "For example, Miarayon field"}
              className={fieldClass}
            />
          </label>

          <details className="rounded-2xl bg-background-secondary-default p-1">
            <summary className="flex min-h-[44px] cursor-pointer items-center rounded-xl px-3 text-body-medium text-text-primary hover:bg-background-secondary-hover">
              {bisaya ? "Dugang detalye sa uma (opsyonal)" : "Add field details (optional)"}
            </summary>
            <div className="mt-1 grid grid-cols-1 gap-3 rounded-xl bg-background-inner-default p-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-caption-1-medium text-text-secondary">
                {bisaya ? "Kahimtang sa tanom" : "Growth stage"}
                <select name="stage" className={fieldClass}>
                  <option value="unknown">{bisaya ? "Dili sigurado" : "Not sure"}</option>
                  <option value="planning">{bisaya ? "Magtanom pa" : "Planning to plant"}</option>
                  <option value="growing">{bisaya ? "Nagtubo" : "Growing"}</option>
                  <option value="near-harvest">{bisaya ? "Hapit na anihon" : "Near harvest"}</option>
                  <option value="harvested">{bisaya ? "Naani na" : "Harvested"}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-caption-1-medium text-text-secondary">
                {bisaya ? "Tubig sa uma" : "Water supply"}
                <select name="water" className={fieldClass}>
                  <option value="unknown">{bisaya ? "Dili sigurado" : "Not sure"}</option>
                  <option value="rainfed">{bisaya ? "Ulan ra" : "Rainfed"}</option>
                  <option value="irrigated">{bisaya ? "May irigasyon" : "Irrigated"}</option>
                  <option value="limited">{bisaya ? "Kulang sa tubig" : "Limited water"}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-caption-1-medium text-text-secondary">
                {bisaya ? "Barayti" : "Variety"}
                <input name="variety" maxLength={100} className={fieldClass} />
              </label>
              <label className="flex flex-col gap-1 text-caption-1-medium text-text-secondary">
                {bisaya ? "Petsa sa pagtanom" : "Planting date"}
                <input
                  name="date"
                  type="date"
                  max={new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" })}
                  className={fieldClass}
                />
              </label>
            </div>
          </details>
        </form>
      </ModalBody>

      <ModalFooter>
        <Button type="button" variant="secondary" data-haptic onClick={close}>
          {bisaya ? "Kanselahon" : "Cancel"}
        </Button>
        <Button
          type="submit"
          form="farm-setup-form"
          variant="primary"
          trailingIcon={RiArrowRightLine}
          data-haptic
          className="rounded-full! px-5"
        >
          {bisaya ? "Padayon sa mapa" : "Continue to map"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
