"use client";

import { useState } from "react";
import { RiArrowRightLine, RiMapPin2Line, RiPlantLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import { useAppStore, type MonitoredBase } from "@/store";
import { cx } from "@/utils/cx";
import { crops } from "./FarmerWorkspace";

export default function SetMainBaseModal() {
  const {
    showMainBaseModal,
    setShowMainBaseModal,
    setFarmDraft,
    setDrawBoundary,
    setActiveTab,
    setIsPlottingMainLocation,
    farmerLanguage,
    monitoredBases,
  } = useAppStore();

  const [name, setName] = useState("");
  const [crop, setCrop] = useState<MonitoredBase["crop"]>();
  const [stage, setStage] = useState<NonNullable<MonitoredBase["stage"]>>("growing");
  const [water, setWater] = useState<NonNullable<MonitoredBase["waterAccess"]>>("unknown");
  const [variety, setVariety] = useState("");
  const [plantingDate, setPlantingDate] = useState("");

  const bisaya = farmerLanguage === "ceb";

  const close = () => {
    setShowMainBaseModal(false);
    setName("");
    setCrop(undefined);
    setStage("growing");
    setWater("unknown");
    setVariety("");
    setPlantingDate("");
  };

  const fieldShellClass =
    "h-12 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5";
  const selectTriggerClass =
    "h-12 rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5 text-[15px] shadow-none hover:bg-background-secondary-hover";
  const selectPopoverClass =
    "z-[12050] rounded-2xl bg-background-primary-default/98 backdrop-blur-2xl shadow-[0_16px_44px_rgba(0,0,0,0.38)]";

  const stageItems: Record<NonNullable<MonitoredBase["stage"]>, string> = bisaya
    ? {
        growing: "Nagtubo",
        planning: "Magtanom pa",
        "near-harvest": "Hapit na anihon",
        harvested: "Naani na",
        unknown: "Dili sigurado",
      }
    : {
        growing: "Growing",
        planning: "Planning to plant",
        "near-harvest": "Near harvest",
        harvested: "Harvested",
        unknown: "Not sure",
      };

  const waterItems: Record<NonNullable<MonitoredBase["waterAccess"]>, string> = bisaya
    ? {
        unknown: "Dili sigurado",
        rainfed: "Ulan ra",
        irrigated: "May irigasyon",
        limited: "Kulang sa tubig",
      }
    : {
        unknown: "Not sure",
        rainfed: "Rainfed",
        irrigated: "Irrigated",
        limited: "Limited water",
      };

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
          monitoredBases.length > 0
            ? bisaya
              ? "Dugang og uma"
              : "Add a field"
            : bisaya
              ? "Ibutang ang imong uma"
              : "Set up your field"
        }
        description={
          bisaya
            ? "Pilia ang tanom ug detalye sa dili pa itudlo ang uma sa mapa."
            : "Choose a crop and field details before pinning your field on the map."
        }
        closeLabel={bisaya ? "Isira" : "Close"}
      />

      <ModalBody>
        <form
          id="farm-setup-form"
          className="flex flex-col gap-4 py-1"
          onSubmit={(event) => {
            event.preventDefault();
            setDrawBoundary(false);
            setFarmDraft({
              stage,
              waterAccess: water,
              plantingDate: plantingDate || undefined,
              variety: variety.trim() || undefined,
              name:
                name.trim() ||
                (bisaya ? `Uma ${monitoredBases.length + 1}` : `Field ${monitoredBases.length + 1}`),
              crop,
            });
            setActiveTab("map");
            setIsPlottingMainLocation(true);
            close();
            requestAnimationFrame(() =>
              document.getElementById("field-map")?.scrollIntoView({ block: "start" }),
            );
          }}
        >
          <Input
            label={bisaya ? "Ngalan sa uma" : "Field name"}
            value={name}
            maxLength={60}
            onChange={setName}
            leadingIcon={RiMapPin2Line}
            placeholder={bisaya ? "Pananglitan, Uma sa Miarayon" : "e.g. Miarayon Corn Field"}
            fieldClassName={fieldShellClass}
            inputClassName="text-[16px]"
          />

          <fieldset aria-label={bisaya ? "Pilia ang tanom sa imong uma" : "Choose the crop for this field"}>
            <legend className="mb-1.5 text-body-2-medium text-text-primary">
              {bisaya ? "Tanom" : "Primary crop"}
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(crops).map(([value, label]) => {
                const selected = crop === value;
                return (
                  <label
                    key={value}
                    data-haptic
                    className={cx(
                      "flex min-h-[44px] cursor-pointer items-center rounded-2xl border px-3 py-2 text-body-medium transition-colors",
                      selected
                        ? "border-[var(--kabaw-green)] bg-status-lime-background text-[var(--kabaw-green)]"
                        : "border-border-button-default bg-background-secondary-default text-text-primary hover:bg-background-secondary-hover",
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
                      {bisaya && value === "mixed"
                        ? "Sagol nga tanom"
                        : bisaya && value === "other"
                          ? "Lain nga tanom"
                          : label}
                    </span>
                  </label>
                );
              })}
              <label
                data-haptic
                className={cx(
                  "col-span-2 flex min-h-[44px] cursor-pointer items-center rounded-2xl border px-3 py-2 text-body-medium transition-colors",
                  !crop
                    ? "border-[var(--kabaw-green)] bg-status-lime-background text-[var(--kabaw-green)]"
                    : "border-border-button-default bg-background-secondary-default text-text-primary hover:bg-background-secondary-hover",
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label={bisaya ? "Kahimtang sa tanom" : "Growth stage"}
              selectedKey={stage}
              onSelectionChange={(key) => {
                if (key) setStage(String(key) as NonNullable<MonitoredBase["stage"]>);
              }}
              triggerClassName={selectTriggerClass}
              popoverClassName={selectPopoverClass}
            >
              {Object.entries(stageItems).map(([id, label]) => (
                <SelectItem key={id} id={id}>
                  {label}
                </SelectItem>
              ))}
            </Select>

            <Select
              label={bisaya ? "Tubig sa uma" : "Water supply"}
              selectedKey={water}
              onSelectionChange={(key) => {
                if (key) setWater(String(key) as NonNullable<MonitoredBase["waterAccess"]>);
              }}
              triggerClassName={selectTriggerClass}
              popoverClassName={selectPopoverClass}
            >
              {Object.entries(waterItems).map(([id, label]) => (
                <SelectItem key={id} id={id}>
                  {label}
                </SelectItem>
              ))}
            </Select>
          </div>

          <details className="rounded-2xl bg-background-secondary-default p-1">
            <summary className="flex min-h-[44px] cursor-pointer items-center rounded-xl px-3 text-body-medium text-text-primary hover:bg-background-secondary-hover">
              {bisaya ? "Dugang detalye sa uma (opsyonal)" : "More field details (optional)"}
            </summary>
            <div className="mt-1 grid grid-cols-1 gap-3 rounded-xl bg-background-inner-default p-3 sm:grid-cols-2">
              <Input
                label={bisaya ? "Barayti" : "Variety"}
                value={variety}
                maxLength={100}
                onChange={setVariety}
                placeholder={bisaya ? "Opsyonal" : "Optional variety"}
                fieldClassName={fieldShellClass}
                inputClassName="text-[15px]"
              />
              <label className="flex flex-col gap-1 text-body-2-medium text-text-primary">
                {bisaya ? "Petsa sa pagtanom" : "Planting date"}
                <input
                  type="date"
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  max={new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" })}
                  className="h-12 w-full rounded-2xl border border-border-button-default bg-background-secondary-default px-3.5 text-[15px] text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-[var(--kabaw-green)]"
                />
              </label>
            </div>
          </details>
        </form>
      </ModalBody>

      <ModalFooter>
        <Button type="button" variant="secondary" data-haptic onClick={close} className="rounded-full! px-4">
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
