// SPDX-FileCopyrightText: 2026 iinze0
// SPDX-License-Identifier: GPL-3.0-or-later
// Keylab's mouse connection. The drivers come from @openmouse/protocol
// (AGPL-3.0-or-later); everything that uses them here is Keylab's own.
import { useCallback, useEffect, useRef, useState } from "react";
import { clientSupportScore, createSupportedClient } from "@openmouse/protocol/drivers/registry";
import { SUPPORTED_HID_FILTERS } from "@openmouse/protocol/drivers/vendors";
import type { MouseStatus } from "@openmouse/protocol/drivers/mouse-types";

type Fn = (...args: unknown[]) => unknown;
type Client = Record<string, unknown> & { device: HIDDevice };

export type Setter =
  | "setDpi"
  | "setPollingRate"
  | "setLiftOffDistance"
  | "setActiveDpiStage"
  | "setDpiStageValue"
  | "setMotionSync"
  | "setAngleSnapping"
  | "setRippleControl"
  | "setDebounceTime"
  | "setSleepTimeout";

export interface Mouse {
  supported: boolean;
  status: MouseStatus | null;
  dpiOptions: number[];
  busy: boolean;
  error: string | null;
  can: (setter: Setter) => boolean;
  connect: () => Promise<void>;
  refresh: () => Promise<void>;
  apply: (setter: Setter, ...args: unknown[]) => Promise<void>;
}

const call = async (client: Client, name: string, ...args: unknown[]) =>
  await (client[name] as Fn).apply(client, args);

const has = (client: Client | null, name: string) => !!client && typeof client[name] === "function";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function best(devices: HIDDevice[]): Client | null {
  const ranked = [...devices].sort((a, b) => clientSupportScore(b) - clientSupportScore(a));
  for (const device of ranked) {
    const client = createSupportedClient(device);
    if (client) return client as unknown as Client;
  }
  return null;
}

export function useMouse(active: boolean): Mouse {
  const supported = typeof navigator !== "undefined" && "hid" in navigator;
  const client = useRef<Client | null>(null);
  const lock = useRef(false);
  const [status, setStatus] = useState<MouseStatus | null>(null);
  const [dpiOptions, setDpiOptions] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One command at a time: the mouse answers on a single report pipe.
  const exclusive = useCallback(async (job: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  const read = async (c: Client) => {
    if (!has(c, "readStatus")) throw new Error("This mouse is recognised but Keylab can't read it yet.");
    setStatus((await call(c, "readStatus")) as MouseStatus);
  };

  const attach = async (c: Client) => {
    if (!c.device.opened && has(c, "open")) await call(c, "open");
    await read(c);
    client.current = c;
    setDpiOptions(has(c, "getDpiOptions") ? ((await call(c, "getDpiOptions")) as number[]) : []);
  };

  const connect = useCallback(
    () =>
      exclusive(async () => {
        const devices = await navigator.hid.requestDevice({ filters: SUPPORTED_HID_FILTERS });
        if (!devices.length) return;
        const c = best(devices);
        if (!c) throw new Error("That device is not a supported mouse.");
        await attach(c);
      }),
    [exclusive],
  );

  const refresh = useCallback(
    () =>
      exclusive(async () => {
        if (client.current) return read(client.current);
        const c = best(await navigator.hid.getDevices());
        if (c) await attach(c);
      }),
    [exclusive],
  );

  const apply = useCallback(
    (setter: Setter, ...args: unknown[]) =>
      exclusive(async () => {
        const c = client.current;
        if (!c) return;
        try {
          await call(c, setter, ...args);
        } finally {
          // Show what the mouse holds now, not what was asked for.
          await read(c);
        }
      }),
    [exclusive],
  );

  useEffect(() => {
    if (!supported || !active) return;
    refresh();
    const gone = (e: Event) => {
      if ((e as Event & { device: HIDDevice }).device !== client.current?.device) return;
      client.current = null;
      setStatus(null);
    };
    navigator.hid.addEventListener("disconnect", gone);
    return () => navigator.hid.removeEventListener("disconnect", gone);
  }, [supported, active, refresh]);

  const can = (setter: Setter) => status?.ui?.settingsReady !== false && has(client.current, setter);

  return { supported, status, dpiOptions, busy, error, can, connect, refresh, apply };
}
