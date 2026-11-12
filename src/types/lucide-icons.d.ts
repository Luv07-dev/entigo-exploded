/*
 * `lucide-react`'s per-icon ESM files ship without declarations. src/lib/icons.ts
 * imports them directly so the bundler never reads the package's full 1,651-icon
 * barrel; this declares each of those modules as a single icon component.
 */
declare module "lucide-react/dist/esm/icons/*" {
  import type { LucideIcon } from "lucide-react";

  const Icon: LucideIcon;
  export default Icon;
}
