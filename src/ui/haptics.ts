// Haptics for the native iPhone app. A no-op in the browser: the plugin is imported only when
// the Capacitor native runtime is present, so the web build never loads it.

export type HapticKind = "hold" | "deal" | "win";

export interface HapticsPref {
  on: boolean;
}

export const DEFAULT_HAPTICS: HapticsPref = { on: true };

export function normalizeHapticsPref(value: unknown): HapticsPref {
  if (!value || typeof value !== "object") return { ...DEFAULT_HAPTICS };
  const v = value as Partial<HapticsPref>;
  return { on: typeof v.on === "boolean" ? v.on : DEFAULT_HAPTICS.on };
}

/** Light impact on HOLD, medium on DEAL/DRAW, success notification on a win. */
export type HapticCall = { type: "impact"; style: "LIGHT" | "MEDIUM" } | { type: "notification"; kind: "SUCCESS" };

export function hapticCallFor(kind: HapticKind): HapticCall {
  switch (kind) {
    case "hold":
      return { type: "impact", style: "LIGHT" };
    case "deal":
      return { type: "impact", style: "MEDIUM" };
    case "win":
      return { type: "notification", kind: "SUCCESS" };
  }
}

/** True inside the Capacitor iOS/Android shell, false in a normal browser. */
export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

type HapticsPlugin = typeof import("@capacitor/haptics");

export class Haptics {
  private pref: HapticsPref;
  private plugin: Promise<HapticsPlugin> | null = null;

  constructor(pref: HapticsPref = DEFAULT_HAPTICS) {
    this.pref = { ...pref };
  }

  get on(): boolean {
    return this.pref.on;
  }

  setPref(pref: HapticsPref): void {
    this.pref = { ...pref };
  }

  fire(kind: HapticKind): void {
    if (!this.pref.on || !isNativeApp()) return;
    const call = hapticCallFor(kind);
    this.plugin ??= import("@capacitor/haptics");
    void this.plugin
      .then(({ Haptics: H, ImpactStyle, NotificationType }) =>
        call.type === "impact"
          ? H.impact({ style: ImpactStyle[call.style === "LIGHT" ? "Light" : "Medium"] })
          : H.notification({ type: NotificationType.Success }),
      )
      .catch(() => {
        // A missing or failing haptic engine must never affect play.
      });
  }
}
