// =====================================================
// HELLSHOCK - Auto-cannon assist preference resolution
// -----------------------------------------------------
// The settings toggle is the master switch: an explicit ON or OFF chosen
// by the player always wins, on every device. Only when the player has
// never chosen (preference === null) does the device decide the default:
// touch-first devices (mobile/tablet with a coarse primary pointer) get
// assist ON, because twin-stick touch play needs it; desktop (including
// touch-screen laptops and narrow desktop windows with a fine pointer)
// gets it OFF, so mouse aim is never overridden by default.
// =====================================================

import type { DeviceClass } from './ui-layout';

/** Stored preference: true/false = player explicitly chose; null = never chosen. */
export type AutoAssistPreference = boolean | null;

/** Default when the player has never touched the toggle. */
export function defaultAutoAssist(deviceClass: DeviceClass, coarsePointer: boolean): boolean {
  return deviceClass !== 'desktop' && coarsePointer;
}

/** Effective assist state: explicit choice wins, otherwise device default. */
export function resolveAutoAssist(
  preference: AutoAssistPreference | undefined,
  deviceClass: DeviceClass,
  coarsePointer: boolean,
): boolean {
  if (typeof preference === 'boolean') return preference;
  return defaultAutoAssist(deviceClass, coarsePointer);
}

/** Flipping the toggle flips the EFFECTIVE state and stores it as explicit. */
export function toggleAutoAssist(
  preference: AutoAssistPreference | undefined,
  deviceClass: DeviceClass,
  coarsePointer: boolean,
): boolean {
  return !resolveAutoAssist(preference, deviceClass, coarsePointer);
}
