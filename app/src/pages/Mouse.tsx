// SPDX-FileCopyrightText: 2026 iinze0
// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState } from "react";
import { RefreshCw, Usb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Banner, Chip, PageHeader, Section, Strip } from "@/components/Page";
import type { Mouse } from "@/lib/mouse/session";

export type MouseTab = "overview" | "sensitivity" | "performance";

function NumberSetting({ value, label, disabled, onSave }: {
  value: number;
  label: string;
  disabled: boolean;
  onSave: (v: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const next = Number(draft);
  return (
    <div className="flex items-center gap-2">
      <Input aria-label={label} type="number" className="w-28" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <Button size="sm" disabled={disabled || !draft || next < 0 || next === value} onClick={() => onSave(next)}>
        Apply
      </Button>
    </div>
  );
}

export default function MousePage({ mouse, tab }: { mouse: Mouse; tab: MouseTab }) {
  const { status: s, busy, can, apply } = mouse;
  const title = tab === "overview" ? "Mouse" : tab === "sensitivity" ? "Sensitivity" : "Performance";

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <PageHeader title={title} hint={s ? s.name : "Plug in your mouse or its receiver."}>
        {s && (
          <Button variant="outline" size="sm" disabled={busy} onClick={mouse.refresh}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
          </Button>
        )}
        <Button size="sm" disabled={busy || !mouse.supported} onClick={mouse.connect}>
          <Usb className="mr-1 h-3.5 w-3.5" /> {s ? "Switch mouse" : "Connect mouse"}
        </Button>
      </PageHeader>

      {!mouse.supported && <Banner>Mouse settings need WebHID. Open Keylab in Chrome or Edge.</Banner>}
      {mouse.error && <Banner role="alert">{mouse.error}</Banner>}
      {s?.ui?.statusNote && <Banner>{s.ui.statusNote}</Banner>}

      {s && tab === "overview" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["DPI", s.ui?.settingsReady === false && !s.ui.valuesVerified ? "—" : s.dpi.toLocaleString()],
            ["Polling rate", s.ui?.settingsReady === false && !s.ui.valuesVerified ? "—" : `${s.pollingRateHz} Hz`],
            ["Battery", s.batteryPercent === null ? "—" : `${s.batteryPercent}%`],
            ["Connection", s.connectionType ?? "USB"],
          ].map(([label, value]) => (
            <Strip key={label}>
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="font-mono text-2xl font-semibold">{value}</div>
            </Strip>
          ))}
        </div>
      )}

      {s && tab === "sensitivity" && (
        <>
          <Section title="DPI">
            {can("setDpi") ? (
              <NumberSetting label="DPI" value={s.dpi} disabled={busy} onSave={(v) => apply("setDpi", v)} />
            ) : (
              <p className="text-sm text-muted-foreground">{s.dpi.toLocaleString()} (read only)</p>
            )}
          </Section>
          {!!s.dpiStages?.length && (
            <Section title="Stages" hint="Pick the stage the mouse is using, or edit its value.">
              {s.dpiStages.map((dpi, i) => (
                <Strip key={i} className="flex flex-wrap items-center gap-3">
                  <Chip on={s.activeDpiStage === i} disabled={busy || !can("setActiveDpiStage")} onClick={() => apply("setActiveDpiStage", i)}>
                    Stage {i + 1}
                  </Chip>
                  {can("setDpiStageValue") ? (
                    <NumberSetting label={`Stage ${i + 1} DPI`} value={dpi} disabled={busy} onSave={(v) => apply("setDpiStageValue", i, v)} />
                  ) : (
                    <span className="font-mono">{dpi.toLocaleString()}</span>
                  )}
                </Strip>
              ))}
            </Section>
          )}
          {s.liftOffDistance && (
            <Section title="Lift-off distance">
              <div className="flex flex-wrap gap-1">
                {(s.supportedLiftOffDistances ?? (["Low", "Medium", "High"] as const))
                  .filter((v) => !(s.ui?.hideLodLow && v === "Low"))
                  .map((v) => (
                    <Chip key={v} on={s.liftOffDistance === v} disabled={busy || !can("setLiftOffDistance")} onClick={() => apply("setLiftOffDistance", v)}>
                      {v}
                    </Chip>
                  ))}
              </div>
            </Section>
          )}
        </>
      )}

      {s && tab === "performance" && (
        <>
          <Section title="Polling rate" hint={s.ui?.pollingNote}>
            <div className="flex flex-wrap gap-1">
              {(s.supportedPollingRates ?? [125, 250, 500, 1000]).map((hz) => (
                <Chip
                  key={hz}
                  on={s.pollingRateHz === hz}
                  disabled={busy || s.ui?.pollingReadOnly || !can("setPollingRate")}
                  onClick={() => apply("setPollingRate", hz)}
                >
                  {hz} Hz
                </Chip>
              ))}
            </div>
          </Section>
          {(
            [
              ["Motion sync", s.motionSync, "setMotionSync", s.ui?.hideMotionSync],
              ["Angle snapping", s.angleSnapping, "setAngleSnapping", s.ui?.hideAngleSnapping],
              ["Ripple control", s.rippleControl, "setRippleControl", s.ui?.hideRippleControl],
            ] as const
          )
            .filter(([, value, , hidden]) => typeof value === "boolean" && !hidden && !s.ui?.hideProcessingCard)
            .map(([label, value, setter]) => (
              <Strip key={label} className="flex items-center justify-between">
                <span className="text-sm">{label}</span>
                <Switch aria-label={label} checked={!!value} disabled={busy || !can(setter)} onCheckedChange={(v) => apply(setter, v)} />
              </Strip>
            ))}
          {typeof s.debounceMs === "number" && can("setDebounceTime") && (
            <Section title="Debounce (ms)">
              <NumberSetting label="Debounce in milliseconds" value={s.debounceMs} disabled={busy} onSave={(v) => apply("setDebounceTime", v)} />
            </Section>
          )}
          {typeof s.sleepTimeout === "number" && can("setSleepTimeout") && !s.ui?.hideSleepCard && (
            <Section title="Sleep after (seconds)">
              <NumberSetting label="Sleep timeout in seconds" value={s.sleepTimeout} disabled={busy} onSave={(v) => apply("setSleepTimeout", v)} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
