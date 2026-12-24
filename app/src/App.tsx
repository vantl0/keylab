// SPDX-FileCopyrightText: JR Lanteigne <root@dnim.dev>
// SPDX-FileCopyrightText: Shiroki Satsuki <me@shirok1.dev>
// SPDX-FileCopyrightText: 2026 iinze0
// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Brush,
  HeartHandshake,
  Keyboard,
  Lightbulb,
  ListMusic,
  Radio,
  Settings2,
  Usb,
  Magnet,
  Mouse,
  Gauge,
  Crosshair,
  LayoutGrid,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { t, LOCALES, locale, setLocale } from "@/lib/i18n";
import { deviceLabel } from "@/lib/brands";
import { loadOwner } from "@/lib/owner-record";
import { loadWizard, setupDone } from "@/lib/wizard";
import {
  applyOwnerRecord,
  scan,
  type ConnectedDevice,
  type DiscoveredUnknown,
  type InputMonitoringStatus,
} from "@/lib/backend";
import ColorwayPicker from "@/components/ColorwayPicker";
import SharkfinLogo from "@/components/SharkfinLogo";
import PermissionNotice from "@/components/PermissionNotice";
import ReadOnlyNotice from "@/components/ReadOnlyNotice";
import UnregisteredNotice from "@/components/UnregisteredNotice";
import LightingPage from "@/pages/Lighting";
import KeymapPage from "@/pages/Keymap";
import DevicePage from "@/pages/Device";
import PaintPage from "@/pages/Paint";
import MacrosPage from "@/pages/Macros";
import ContributePage from "@/pages/Contribute";
import CheckPage from "@/pages/Check";
import CheckIcon from "@/components/CheckIcon";
import MousePage, { type MouseTab } from "@/pages/Mouse";
import { useMouse } from "@/lib/mouse/session";
import { Segmented } from "@/components/Page";
import SwitchesPage, { hasSwitches } from "@/pages/Switches";

type Page =
  | "check"
  | "lighting"
  | "paint"
  | "keymap"
  | "switches"
  | "macros"
  | "settings"
  | "contribute";

const MOUSE_NAV: { id: MouseTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "sensitivity", label: "Sensitivity", icon: Crosshair },
  { id: "performance", label: "Performance", icon: Gauge },
];

const readOnly = (d: ConnectedDevice) => d.readOnly;

const NAV: {
  id: Page;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "check", label: "Setup", icon: CheckIcon },
  { id: "lighting", label: "Lighting", icon: Lightbulb },
  { id: "paint", label: "Paint", icon: Brush },
  { id: "keymap", label: "Keys", icon: Keyboard },
  { id: "switches", label: "Switches", icon: Magnet },
  { id: "macros", label: "Macros", icon: ListMusic },
  { id: "settings", label: "Device", icon: Settings2 },
  { id: "contribute", label: "Contribute", icon: HeartHandshake },
];

export default function App() {
  const [page, setPage] = useState<Page>("lighting");
  const [mode, setMode] = useState<"keyboard" | "mouse">("keyboard");
  const [device, setDevice] = useState<ConnectedDevice | null>(null);
  const [unknown, setUnknown] = useState<DiscoveredUnknown | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const [inputMonitoring, setInputMonitoring] = useState<InputMonitoringStatus | null>(null);
  const [stalled, setStalled] = useState(false);
  const [asleep, setAsleep] = useState(false);
  const [scanning, setScanning] = useState(true);
  const guided = useRef<number | null>(null);
  const guidedUnknown = useRef<string | null>(null);
  const [mouseTab, setMouseTab] = useState<MouseTab>("overview");
  const mouse = useMouse(mode === "mouse");
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("keylab:mode", { detail: mode }));
  }, [mode]);

  useEffect(() => {
    if (device && readOnly(device) && guided.current !== device.deviceId) {
      guided.current = device.deviceId;
      setPage("contribute");
    }
  }, [device]);

  useEffect(() => {
    if (!device && unknown && guidedUnknown.current !== unknown.path) {
      guidedUnknown.current = unknown.path;
      setPage("contribute");
    }
  }, [device, unknown]);

  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (!device) {
      applied.current = null;
      return;
    }
    const key = `${device.spec.id}:${device.path}`;
    if (applied.current === key) return;
    applied.current = key;
    const record = loadOwner(device.spec.id);
    if (!record) return;
    applyOwnerRecord(record)
      .then(() => doScan())
      .catch(() => {
        applied.current = null;
      });
  }, [device?.spec.id, device?.path]);

  const needsCheck =
    !!device &&
    (device.spec.unregistered || device.readOnly) &&
    !setupDone(loadWizard(device.spec.id));

  const doScan = useCallback(async () => {
    try {
      const r = await scan();
      setDevice(r.connected);
      setUnknown(r.unknown[0] ?? null);
      setOpenFailed(r.openFailed);
      setInputMonitoring(r.inputMonitoring);
      setStalled(r.stalled);
      setAsleep(r.keyboardOffline);
    } catch {
      setDevice(null);
      setUnknown(null);
      setOpenFailed(false);
      setAsleep(false);
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    doScan();
    const t = setInterval(doScan, 3000);
    window.addEventListener("focus", doScan);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", doScan);
    };
  }, [doScan]);

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b bg-sidebar px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-primary">
            <SharkfinLogo size={24} />
          </span>
          <span className="font-mono text-lg font-bold tracking-tighter">keylab</span>
        </div>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            ["keyboard", "Keyboard"],
            ["mouse", "Mouse"],
          ]}
        />
      </header>

      <div className="flex flex-1 overflow-hidden">
          <aside className="flex w-52 shrink-0 flex-col border-r bg-sidebar max-sm:w-40">
            <nav className="flex flex-col gap-1 p-2">
              {mode === "keyboard" && NAV.filter(
                ({ id }) =>
                  (id !== "switches" || hasSwitches(device)) && (id !== "check" || needsCheck),
              ).map(
                ({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setPage(id)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                      page === id
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {t(label)}
                  </button>
                ),
              )}
              {mode === "mouse" &&
                MOUSE_NAV.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setMouseTab(id)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                      mouseTab === id
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
            </nav>
            <div className="mt-auto space-y-2 p-3">
              {mode === "mouse" ? (
                <div className="flex items-center gap-2 rounded-xl bg-sidebar-accent/60 p-3">
                  <Mouse className={cn("h-4 w-4 shrink-0", mouse.status ? "text-(--key-accent)" : "text-muted-foreground")} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{mouse.status?.name ?? "No device"}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {mouse.status
                        ? mouse.status.batteryPercent === null
                          ? "Connected"
                          : `Battery ${mouse.status.batteryPercent}%`
                        : "Connect by cable or receiver"}
                    </div>
                  </div>
                </div>
              ) : (
              <div className="rounded-xl bg-sidebar-accent/60 p-3">
                <div className="flex items-center gap-2">
                  {device?.link === "receiver" ? (
                    <Radio className="h-4 w-4 text-(--key-accent)" />
                  ) : (
                    <Usb className={cn("h-4 w-4", device ? "text-(--key-accent)" : "text-muted-foreground")} />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">
                      {device
                        ? deviceLabel(device.spec)
                        : stalled
                          ? "Needs a replug"
                          : asleep
                            ? t("Keyboard asleep")
                            : unknown
                              ? unknown.product || "Unrecognized keyboard"
                              : scanning
                                ? "Scanning…"
                                : "No device"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {device ? (
                        <span className={cn("mt-1 block truncate", !readOnly(device) && "text-(--key-accent)")}>
                          {device.spec.unregistered
                            ? t("not in the registry · {family}", { family: device.spec.family ?? "" })
                            : readOnly(device)
                              ? t("read-only")
                              : device.link === "receiver"
                                ? t("2.4 GHz · id {id}", { id: device.deviceId }) +
                                  (device.battery === null ? "" : ` · ${device.battery}%`)
                                : t("USB · id {id}", { id: device.deviceId })}
                        </span>
                      ) : stalled ? (
                        t("Unplug, wait 10s, plug back in")
                      ) : asleep ? (
                        t("Press a key, or connect by cable")
                      ) : unknown ? (
                        <span className="mt-1 block">
                          {unknown.deviceId === null ? t("no answer") : t("not in the registry")}
                        </span>
                      ) : (
                        t("Connect by cable")
                      )}
                    </div>
                  </div>
                </div>
              </div>
              )}
              <ColorwayPicker />
              <Select value={locale} onValueChange={setLocale}>
                <SelectTrigger aria-label={t("Language")} className="h-8 w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LOCALES.map(([value, label]) => (
                    <SelectItem key={value} value={value} className="text-xs">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </aside>

          <main className="flex flex-1 flex-col overflow-hidden">
            {mode === "mouse" ? (
              <div className="flex-1 overflow-auto">
                <MousePage mouse={mouse} tab={mouseTab} />
              </div>
            ) : (
            <>
            {device && device.spec.unregistered ? (
              <UnregisteredNotice
                device={device}
                onAllowed={doScan}
                onCheck={() => setPage("check")}
                onContribute={() => setPage("contribute")}
              />
            ) : (
              device && readOnly(device) && <ReadOnlyNotice onContribute={() => setPage("contribute")} />
            )}
            <div className="flex-1 overflow-auto">
              {page === "check" && (
                <CheckPage device={device} onContribute={() => setPage("contribute")} onRescan={doScan} />
              )}
              {page === "lighting" && <LightingPage device={device} />}
              {page === "paint" && <PaintPage device={device} />}
              {page === "keymap" && <KeymapPage device={device} onContribute={() => setPage("contribute")} />}
              {page === "switches" && <SwitchesPage device={device} />}
              {page === "macros" && <MacrosPage device={device} />}
              {page === "settings" && <DevicePage device={device} />}
              {page === "contribute" && (
                <ContributePage device={device} unknown={unknown} onCheck={() => setPage("check")} />
              )}
            </div>
            </>
            )}
          </main>
      </div>

      {!device && openFailed && mode === "keyboard" && (
        <PermissionNotice inputMonitoring={inputMonitoring} onRefresh={doScan} />
      )}
      <Toaster position="bottom-right" />
    </div>
  );
}
