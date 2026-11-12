/**
 * The icons the app uses, imported one file at a time.
 *
 * `lucide-react`'s main entry re-exports all 1,651 icons, so a single named
 * import from it makes the bundler read every icon module — 1,600 extra files
 * in the build graph, which is what exhausted the deploy sandbox's memory.
 * These deep imports pull in only the icons named below; every one still comes
 * from lucide itself, with the same art and props.
 */
export { default as ArrowLeft } from "lucide-react/dist/esm/icons/arrow-left.js";
export { default as ArrowRight } from "lucide-react/dist/esm/icons/arrow-right.js";
export { default as ArrowUp } from "lucide-react/dist/esm/icons/arrow-up.js";
export { default as AlertTriangle } from "lucide-react/dist/esm/icons/triangle-alert.js";
export { default as CheckIcon } from "lucide-react/dist/esm/icons/check.js";
export { default as ChevronDown } from "lucide-react/dist/esm/icons/chevron-down.js";
export { default as ChevronDownIcon } from "lucide-react/dist/esm/icons/chevron-down.js";
export { default as ChevronLeftIcon } from "lucide-react/dist/esm/icons/chevron-left.js";
export { default as ChevronRight } from "lucide-react/dist/esm/icons/chevron-right.js";
export { default as ChevronRightIcon } from "lucide-react/dist/esm/icons/chevron-right.js";
export { default as ChevronUpIcon } from "lucide-react/dist/esm/icons/chevron-up.js";
export { default as CircleCheckIcon } from "lucide-react/dist/esm/icons/circle-check.js";
export { default as CircleIcon } from "lucide-react/dist/esm/icons/circle.js";
export { default as ExternalLink } from "lucide-react/dist/esm/icons/external-link.js";
export { default as Eye } from "lucide-react/dist/esm/icons/eye.js";
export { default as EyeOff } from "lucide-react/dist/esm/icons/eye-off.js";
export { default as GripVerticalIcon } from "lucide-react/dist/esm/icons/grip-vertical.js";
export { default as Home } from "lucide-react/dist/esm/icons/house.js";
export { default as InfoIcon } from "lucide-react/dist/esm/icons/info.js";
export { default as LayoutDashboard } from "lucide-react/dist/esm/icons/layout-dashboard.js";
export { default as Loader2 } from "lucide-react/dist/esm/icons/loader-circle.js";
export { default as Loader2Icon } from "lucide-react/dist/esm/icons/loader-circle.js";
export { default as Lock } from "lucide-react/dist/esm/icons/lock.js";
export { default as LogOut } from "lucide-react/dist/esm/icons/log-out.js";
export { default as Mail } from "lucide-react/dist/esm/icons/mail.js";
export { default as Menu } from "lucide-react/dist/esm/icons/menu.js";
export { default as MinusIcon } from "lucide-react/dist/esm/icons/minus.js";
export { default as MoreHorizontal } from "lucide-react/dist/esm/icons/ellipsis.js";
export { default as MoreHorizontalIcon } from "lucide-react/dist/esm/icons/ellipsis.js";
export { default as MousePointer } from "lucide-react/dist/esm/icons/mouse-pointer.js";
export { default as OctagonXIcon } from "lucide-react/dist/esm/icons/octagon-x.js";
export { default as PanelLeftIcon } from "lucide-react/dist/esm/icons/panel-left.js";
export { default as SearchIcon } from "lucide-react/dist/esm/icons/search.js";
export { default as TriangleAlertIcon } from "lucide-react/dist/esm/icons/triangle-alert.js";
export { default as UserX } from "lucide-react/dist/esm/icons/user-x.js";
export { default as X } from "lucide-react/dist/esm/icons/x.js";
export { default as XIcon } from "lucide-react/dist/esm/icons/x.js";
