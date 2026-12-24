"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from "react-aria-components";
import {
  RiAddFill,
  RiArrowDownSLine,
  RiCloudyLine,
  RiFolder3Line,
  RiFolderOpenLine,
  RiHome7Fill,
  RiKey2Line,
  RiLogoutBoxRLine,
  RiMapPin2Line,
  RiMapPinLine,
  RiMore2Fill,
  RiPlantLine,
} from "@remixicon/react";
import { DashboardSidebar, type DashboardNavTab } from "@/components/application/dashboard/dashboard-sidebar";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { InputOtp } from "@/components/base/input-otp/input-otp";
import { TreeView, TreeViewItem } from "@/components/base/tree-view/tree-view";
import { runAction } from "@/lib/actions";
import { updateRecoveryPin } from "@/lib/auth";
import { useAppStore } from "@/store";
import { cx } from "@/utils/cx";
import CloudAccount, { accountEnabled } from "./CloudAccount";

function AccountMenu({ collapsed }: { collapsed: boolean }) {
  const { profileName, setProfileName, farmerLanguage, authAccount, signOut, setToastMessage } =
    useAppStore();
  const [name, setName] = useState(profileName);
  const [open, setOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [pinMsg, setPinMsg] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const ceb = farmerLanguage === "ceb";

  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={(value) => {
        if (value) {
          setName(profileName);
          setPinOpen(false);
          setCurrentPassword("");
          setNewPin("");
          setPinMsg("");
        }
        setOpen(value);
      }}
    >
      <AriaButton
        aria-label={ceb ? "Account ug profile" : "Account profile"}
        className="flex min-w-0 w-full cursor-pointer items-center gap-2 rounded-lg p-1 text-left outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
      >
        <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border border-border-button-default bg-background-tertiary-default text-text-primary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kabi-head.svg" alt="" width={26} height={26} className="size-6.5 object-contain" />
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">
              {profileName || authAccount?.name || (ceb ? "Akong profile" : "My account")}
            </span>
            <RiArrowDownSLine className="size-4 shrink-0 text-text-secondary" />
          </>
        )}
      </AriaButton>
      <Popover
        placement="right top"
        offset={12}
        className="kabaw-sidebar-popover z-[11000] max-h-[calc(100dvh-40px)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-xl"
      >
        <Dialog className="outline-none" aria-label={ceb ? "Imong profile" : "Account profile"}>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-border-button-default bg-background-secondary-default">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/kabi-head.svg" alt="" width={30} height={30} className="size-7.5 object-contain" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-text-primary">
                {profileName || authAccount?.name || (ceb ? "Imong profile" : "Your profile")}
              </h2>
              {authAccount && (
                <p className="truncate text-xs text-text-secondary">{authAccount.identifier}</p>
              )}
            </div>
          </div>

          <form
            className="mt-4 flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setProfileName(name);
              setToastMessage({
                type: "success",
                title: ceb ? "Natipigan ang ngalan" : "Profile saved",
                text: name.trim(),
              });
              setOpen(false);
            }}
          >
            <label htmlFor="kabaw-profile-name" className="text-xs font-medium text-text-secondary">
              {ceb ? "Ngalan" : "Display name"}
            </label>
            <input
              id="kabaw-profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              placeholder={ceb ? "Imong ngalan" : "Your name"}
              className="h-10 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            />
            <Button type="submit" size="small" className="mt-1 w-full rounded-full!">
              {ceb ? "Tipigi ang profile" : "Save profile"}
            </Button>
          </form>

          {authAccount && (
            <div className="mt-3 border-t border-border-button-default pt-3">
              <button
                type="button"
                onClick={() => {
                  setPinOpen((prev) => !prev);
                  setPinMsg("");
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
              >
                <span className="inline-flex items-center gap-1.5">
                  <RiKey2Line className="size-3.5 text-[var(--kabaw-green)]" aria-hidden />
                  {ceb ? "Usba ang 4-digit PIN" : "Update 4-digit recovery PIN"}
                </span>
                <RiArrowDownSLine
                  className={cx("size-4 transition-transform", pinOpen && "rotate-180")}
                  aria-hidden
                />
              </button>

              {pinOpen && (
                <form
                  className="mt-2 flex flex-col gap-2.5 rounded-xl bg-background-secondary-default p-2.5"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (!currentPassword || !/^\d{4}$/.test(newPin) || pinBusy) return;
                    setPinBusy(true);
                    setPinMsg("");
                    try {
                      await updateRecoveryPin({ password: currentPassword, newPin });
                      setCurrentPassword("");
                      setNewPin("");
                      setPinMsg(ceb ? "Nausab na ang 4-digit PIN." : "4-digit recovery PIN updated.");
                    } catch (err) {
                      setPinMsg(err instanceof Error ? err.message : "Unable to update PIN.");
                    } finally {
                      setPinBusy(false);
                    }
                  }}
                >
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder={ceb ? "Kasamtangang password" : "Current password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-xs text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  />
                  <InputOtp
                    length={4}
                    value={newPin}
                    onChange={setNewPin}
                    aria-label="New 4-digit recovery PIN"
                    className="justify-center gap-1.5 [&_input]:size-10 [&_input]:rounded-xl [&_input]:text-sm"
                  />
                  <Button
                    type="submit"
                    size="small"
                    disabled={!currentPassword || !/^\d{4}$/.test(newPin) || pinBusy}
                    className="w-full rounded-full!"
                  >
                    {pinBusy ? "Saving…" : ceb ? "Tipigi ang PIN" : "Save new PIN"}
                  </Button>
                  {pinMsg && <p className="text-center text-[11px] text-text-secondary">{pinMsg}</p>}
                </form>
              )}
            </div>
          )}

          {accountEnabled && <CloudAccount />}

          <div className="mt-3 border-t border-border-button-default pt-3">
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiLogoutBoxRLine}
              onClick={() => {
                setOpen(false);
                signOut();
              }}
              className="w-full rounded-full!"
            >
              {ceb ? "Gawas sa account" : "Sign out"}
            </Button>
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function PlaceActionTrigger({ id, name, field }: { id: string; name: string; field?: boolean }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<"actions" | "rename" | "delete">("actions");
  const main = useAppStore((s) => s.primaryBaseId === id);
  const ceb = useAppStore((s) => s.farmerLanguage === "ceb");

  const open = () => {
    const panel = dialog.current;
    const anchor = triggerRef.current;
    if (!panel || !anchor || panel.open) return;
    setView("actions");
    if (window.innerWidth < 768) {
      panel.style.left = "";
      panel.style.top = "";
    } else {
      const rect = anchor.getBoundingClientRect();
      const menuWidth = Math.min(296, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.right + 8, window.innerWidth - menuWidth - 8));
      const top = Math.max(8, Math.min(rect.top, window.innerHeight - 280));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    }
    panel.showModal();
  };

  const close = () => dialog.current?.close();

  const remove = () => {
    dialog.current?.close();
    const state = useAppStore.getState();
    if (field) state.removeMonitoredBase(id);
    else state.removeWaypoint(id);
  };

  const rename = (newName: string) => {
    if (!newName) return;
    useAppStore.setState((state) => {
      const item = (field ? state.monitoredBases : state.waypoints).find((v) => v.id === id);
      if (!item) return {};
      return {
        ...(field
          ? { monitoredBases: state.monitoredBases.map((f) => (f.id === id ? { ...f, name: newName } : f)) }
          : { waypoints: state.waypoints.map((w) => (w.id === id ? { ...w, name: newName } : w)) }),
        ...(field && main && state.mainLocation ? { mainLocation: { ...state.mainLocation, name: newName } } : {}),
        ...(item.lat === state.selectedLocation?.lat && item.lng === state.selectedLocation.lng ? { locationName: newName } : {}),
      };
    });
    close();
  };

  const dialogNode = (
    <dialog
      ref={dialog}
      className="place-actions"
      onClose={() => setView("actions")}
      aria-label={name}
      onPointerDown={(e) => {
        if (e.target === dialog.current) {
          e.preventDefault();
          close();
        }
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div>
        <div className="place-sheet-grabber" aria-hidden />
        <h2>{view === "delete" ? (ceb ? `Tangtangon ang ${name}?` : `Delete ${name}?`) : name}</h2>
        {view === "actions" ? (
          <>
            <button type="button" onClick={() => setView("rename")}>{ceb ? "Usba ang ngalan" : "Rename"}</button>
            {field && !main && (
              <button
                type="button"
                onClick={() => {
                  useAppStore.getState().setPrimaryBaseId(id);
                  close();
                }}
              >
                {ceb ? "Himoong pangunang uma" : "Set as main"}
              </button>
            )}
            <button type="button" className="danger-text" onClick={() => setView("delete")}>
              {ceb ? "Tangtangon" : "Delete"}
            </button>
          </>
        ) : view === "rename" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(String(new FormData(e.currentTarget).get("name")).trim());
            }}
          >
            <input
              aria-label={ceb ? "Bag-ong ngalan" : "New name"}
              name="name"
              defaultValue={name}
              required
              pattern=".*[^ ].*"
              maxLength={60}
              ref={(node) => {
                node?.select();
              }}
            />
            <button type="submit" className="place-save-btn">{ceb ? "Tipigi" : "Save name"}</button>
          </form>
        ) : (
          <p>
            {field
              ? ceb
                ? "Mawala ang lokasyon ug mga nota sa uma niini nga device."
                : "This removes the field, its boundary or pin, and its notes from this device."
              : ceb
                ? "Mawala kini nga pin sa imong device."
                : "This removes the pin from this device."}
          </p>
        )}
        <footer>
          <button type="button" onClick={close}>{ceb ? "Kanselahon" : "Cancel"}</button>
          {view === "delete" && (
            <button type="button" className="confirm-delete" onClick={remove}>
              {ceb ? "Oo, tangtangon" : field ? "Delete field" : "Delete pin"}
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ceb ? `Mga aksyon para sa ${name}` : `Actions for ${name}`}
        aria-haspopup="dialog"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          open();
        }}
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-text-tertiary transition-colors hover:bg-background-secondary-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
      >
        <RiMore2Fill size={16} aria-hidden />
      </button>
      {typeof document !== "undefined" ? createPortal(dialogNode, document.body) : null}
    </>
  );
}

export default function KabawSidebar({
  mobile = false,
  onClose,
  onLocationSelect,
  onOpenSettings,
  className,
}: {
  mobile?: boolean;
  onClose?: () => void;
  onLocationSelect: (lat: number, lng: number) => void;
  onOpenSettings: () => void;
  className?: string;
}) {
  const {
    activeTab,
    setActiveTab,
    farmerLanguage,
    monitoredBases,
    waypoints,
    primaryBaseId,
    selectField,
    selectedLocation,
    setMapCenter,
  } = useAppStore();
  const ceb = farmerLanguage === "ceb";
  const selected = activeTab;

  const tabs = useMemo<DashboardNavTab[]>(() => {
    const selectLocation = (rawKey: string | number) => {
      const key = String(rawKey);
      const base = monitoredBases.find((item) => key === `base:${item.id}`);
      const point = base ?? waypoints.find((item) => key === `waypoint:${item.id}`);
      if (!point) return;
      if (base) selectField(base.id);
      setMapCenter({ lat: point.lat, lng: point.lng });
      setActiveTab("dashboard");
      onLocationSelect(point.lat, point.lng);
      onClose?.();
    };

    const currentBase = monitoredBases.find(
      (b) => b.lat === selectedLocation?.lat && b.lng === selectedLocation?.lng,
    );
    const currentWaypoint = !currentBase
      ? waypoints.find((w) => w.lat === selectedLocation?.lat && w.lng === selectedLocation?.lng)
      : undefined;
    const selectedTreeKeys = currentBase
      ? new Set([`base:${currentBase.id}`])
      : currentWaypoint
        ? new Set([`waypoint:${currentWaypoint.id}`])
        : new Set<string>();

    const placesTree =
      monitoredBases.length > 0 || waypoints.length > 0 ? (
        <TreeView
          aria-label={ceb ? "Mga natipigang lugar" : "Saved places"}
          size="sm"
          showGuides
          selectionMode="single"
          selectedKeys={selectedTreeKeys}
          defaultExpandedKeys={
            new Set([
              ...(monitoredBases.length > 0 ? ["root:fields"] : []),
              ...(waypoints.length > 0 ? ["root:waypoints"] : []),
            ])
          }
          onAction={selectLocation}
          onSelectionChange={(keys) => {
            if (keys === "all") return;
            const next = [...keys][0];
            if (next != null) selectLocation(next);
          }}
          className="rounded-none border-0 bg-transparent p-0"
        >
          {monitoredBases.length > 0 && (
            <TreeViewItem
              id="root:fields"
              label={ceb ? "Mga uma" : "Saved fields"}
              icon={RiFolder3Line}
              expandedIcon={RiFolderOpenLine}
              trailingContent={<Counter color="neutral">{monitoredBases.length}</Counter>}
            >
              {monitoredBases.map((base) => (
                <TreeViewItem
                  key={base.id}
                  id={`base:${base.id}`}
                  label={base.name}
                  icon={RiPlantLine}
                  iconClassName="text-[var(--kabaw-green)] opacity-100"
                  trailingContent={
                    <span className="flex items-center gap-1">
                      {base.id === primaryBaseId && (
                        <Chip variant="caption" color="lime" className="px-1.5 py-0.5 text-[10px]">
                          {ceb ? "Pangunahin" : "Main"}
                        </Chip>
                      )}
                      <PlaceActionTrigger id={base.id} name={base.name} field />
                    </span>
                  }
                />
              ))}
            </TreeViewItem>
          )}
          {waypoints.length > 0 && (
            <TreeViewItem
              id="root:waypoints"
              label={ceb ? "Mga pin" : "Waypoints"}
              icon={RiMapPin2Line}
              trailingContent={<Counter color="neutral">{waypoints.length}</Counter>}
            >
              {waypoints.map((point) => (
                <TreeViewItem
                  key={point.id}
                  id={`waypoint:${point.id}`}
                  label={point.name}
                  icon={RiMapPinLine}
                  trailingContent={<PlaceActionTrigger id={point.id} name={point.name} />}
                />
              ))}
            </TreeViewItem>
          )}
        </TreeView>
      ) : null;

    return [
      {
        key: "home",
        label: ceb ? "Karon" : "Home",
        icon: RiHome7Fill,
        header: "user",
        items: [
          { key: "today", label: ceb ? "Karon" : "Today", icon: RiHome7Fill },
          { key: "dashboard", label: ceb ? "Akong Uma" : "My Farm", icon: RiPlantLine },
          { key: "map", label: ceb ? "Mapa" : "Map", icon: RiMapPin2Line },
        ],
        sections: [
          {
            key: "places",
            title: ceb ? "Mga natipigang lugar" : "Saved places",
            content: placesTree,
            items: [
              {
                key: "add-field-action",
                label: monitoredBases.length
                  ? ceb
                    ? "Dugang uma"
                    : "Add field"
                  : ceb
                    ? "Dugang og unang uma"
                    : "Add your first field",
                icon: RiAddFill,
              },
            ],
          },
        ],
      },
    ];
  }, [ceb, monitoredBases, onClose, onLocationSelect, primaryBaseId, selectField, selectedLocation, setActiveTab, setMapCenter, waypoints]);

  const openSettings = () => {
    onOpenSettings();
    onClose?.();
  };

  return (
    <DashboardSidebar
      mobile={mobile}
      onClose={onClose}
      tabs={tabs}
      selected={selected}
      supportLabel="PAGASA"
      supportIcon={RiCloudyLine}
      supportHref="https://www.pagasa.dost.gov.ph/"
      supportExternal
      settingsLabel={ceb ? "Mga Setting" : "Settings"}
      onSettingsClick={openSettings}
      showSearch={false}
      onItemSelect={(key) => {
        if (key === "add-field-action") {
          onClose?.();
          runAction("add");
          return;
        }
        if (key === "today" || key === "dashboard" || key === "map" || key === "settings") {
          setActiveTab(key);
          onClose?.();
        }
      }}
      userMenu={({ collapsed }) => <AccountMenu collapsed={collapsed} />}
      teamMenu={({ collapsed }) => (
        <div className={cx("farm-signature", collapsed && "justify-center")}>{!collapsed && <span>KABAW</span>}</div>
      )}
      className={cx("kabaw-sidebar", className)}
    />
  );
}
