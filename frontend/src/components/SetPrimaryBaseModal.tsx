"use client";

import { RiPushpinLine } from "@remixicon/react";
import { AlertDialog } from "@/components/base/modal/modal";
import { useAppStore } from "@/store";

export default function SetPrimaryBaseModal() {
  const {
    newlyAddedBaseId,
    setNewlyAddedBaseId,
    setPrimaryBaseId,
    monitoredBases,
    farmerLanguage,
  } = useAppStore();
  const ceb = farmerLanguage === "ceb";
  const newlyAddedBase = monitoredBases.find((b) => b.id === newlyAddedBaseId);

  return (
    <AlertDialog
      isOpen={!!newlyAddedBaseId && !!newlyAddedBase}
      onOpenChange={(open) => {
        if (!open) setNewlyAddedBaseId(null);
      }}
      variant="default"
      icon={RiPushpinLine}
      overlayClassName="z-[10060]"
      title={ceb ? "Himoong pangunang uma?" : "Set as main field?"}
      description={
        newlyAddedBase
          ? ceb
            ? `Natipigan na ang "${newlyAddedBase.name}". Gusto ba nimo kini himoong pangunang uma sa Karon?`
            : `You saved "${newlyAddedBase.name}". Do you want to make it your main field on Today?`
          : undefined
      }
      cancelLabel={ceb ? "Dili karon" : "Keep current main"}
      confirmLabel={ceb ? "Oo, himoong pangunahin" : "Set as main"}
      onCancel={() => setNewlyAddedBaseId(null)}
      onConfirm={() => {
        if (newlyAddedBaseId) setPrimaryBaseId(newlyAddedBaseId);
        setNewlyAddedBaseId(null);
      }}
    />
  );
}
