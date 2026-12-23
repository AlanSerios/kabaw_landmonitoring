"use client";

import { RiMapPin2Line } from "@remixicon/react";
import { AlertDialog } from "@/components/base/modal/modal";
import { useAppStore } from "@/store";

export default function ConfirmAddBaseModal() {
  const {
    showConfirmAddBaseModal,
    setShowConfirmAddBaseModal,
    setIsPlottingMainLocation,
    setActiveTab,
    farmerLanguage,
  } = useAppStore();
  const ceb = farmerLanguage === "ceb";

  return (
    <AlertDialog
      isOpen={showConfirmAddBaseModal}
      onOpenChange={setShowConfirmAddBaseModal}
      variant="default"
      icon={RiMapPin2Line}
      overlayClassName="z-[10060]"
      title={ceb ? "Magdugang og laing uma?" : "Add another field?"}
      description={
        ceb
          ? "Gusto ba nimong markahan ang laing uma sa mapa aron masubay ang panahon ug satellite readings niini?"
          : "Plot another monitored field on the map to track its local forecast and satellite readings."
      }
      cancelLabel={ceb ? "Kanselahon" : "Cancel"}
      confirmLabel={ceb ? "Markahi sa mapa" : "Plot on map"}
      onConfirm={() => {
        setActiveTab("map");
        setIsPlottingMainLocation(true);
        setShowConfirmAddBaseModal(false);
      }}
    />
  );
}
