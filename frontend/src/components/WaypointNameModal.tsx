"use client";

import { useState } from "react";
import { RiCheckLine, RiMapPinAddLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { useAppStore } from "@/store";

export default function WaypointNameModal() {
  const {
    isNamingWaypoint,
    setIsNamingWaypoint,
    pendingWaypointCoords,
    setPendingWaypointCoords,
    addWaypoint,
    farmerLanguage,
  } = useAppStore();
  const [name, setName] = useState("");
  const ceb = farmerLanguage === "ceb";

  const handleCancel = () => {
    setIsNamingWaypoint(false);
    setPendingWaypointCoords(null);
    setName("");
  };

  const handleSave = () => {
    if (!pendingWaypointCoords || !name.trim()) return;
    addWaypoint({ name: name.trim(), lat: pendingWaypointCoords.lat, lng: pendingWaypointCoords.lng });
    setIsNamingWaypoint(false);
    setPendingWaypointCoords(null);
    setName("");
  };

  return (
    <Modal
      isOpen={isNamingWaypoint && !!pendingWaypointCoords}
      onOpenChange={(open) => {
        if (!open) handleCancel();
      }}
      size="sm"
      overlayClassName="z-[10060]"
    >
      <ModalHeader
        icon={RiMapPinAddLine}
        title={ceb ? "Nganli kini nga pin" : "Name this pin"}
        description={
          ceb
            ? "Isulat ang ngalan sa lugar aron dali nimo kini makit-an sa mapa."
            : "Enter a short name so you can find this spot on the map later."
        }
        closeLabel={ceb ? "Isira" : "Close"}
      />
      <ModalBody>
        <form
          id="waypoint-name-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          <input
            type="text"
            aria-label={ceb ? "Ngalan sa pin" : "Pin name"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={ceb ? "Pananglitan, Tuboran, Ibaw nga bahin" : "e.g. Water source, Upper plot"}
            maxLength={60}
            className="h-11 w-full rounded-2lg border border-border-button-default bg-background-secondary-default px-3.5 text-body-regular text-text-primary outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            autoFocus
          />
        </form>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="secondary" data-haptic onClick={handleCancel}>
          {ceb ? "Kanselahon" : "Cancel"}
        </Button>
        <Button
          type="submit"
          form="waypoint-name-form"
          variant="primary"
          leadingIcon={RiCheckLine}
          disabled={!name.trim()}
          data-haptic
          className="rounded-full! px-5"
        >
          {ceb ? "Tipigi" : "Save"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
