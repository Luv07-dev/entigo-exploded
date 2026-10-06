import type { DeviceLibrary } from "@/lib/devices";

declare global {
  interface Window {
    navigateToAuth: (redirectUrl: string) => void;
    THREE?: typeof import("three");
    __ENTIGO_LIBRARY__: DeviceLibrary;
  }
}

export {};
