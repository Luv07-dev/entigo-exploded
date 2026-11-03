export interface MouseViewerPart {
  id: number;
  name: string;
  group: string;
  hidden: boolean;
  /** Stale duplicate that is never drawn, listed or picked. */
  retired?: boolean;
  /** Centre of the part in model space, in millimetres. */
  center?: [number, number, number];
}

export interface MouseViewerModel {
  id: string;
  bits: number;
  parts: unknown[];
  view?: [number, number];
  /** Minimum corner of the model's bounding box, in millimetres. */
  mn?: [number, number, number];
  /** Size of the model's bounding box, in millimetres. */
  sz?: [number, number, number];
  /** Point the camera looks at, in millimetres. */
  target?: [number, number, number];
  /** The scan's own camera distance, before any host fit. */
  fitDist?: number;
  /** Baked zoom-out as the model opens; hosts can override it. */
  exZoom?: number;
  /** How far the camera target rises as the model opens. */
  exLift?: number;
  [key: string]: unknown;
}

export interface MouseViewerOptions {
  exposure?: number;
  autoRotate?: number;
  fov?: number;
  shadow?: boolean;
  pickable?: boolean;
  /** Keep the drawing buffer so the canvas can be read back as an image. */
  preserve?: boolean;
  /**
   * Multiplier on the camera distance the model's own `fitDist` asks for.
   * 1 frames it exactly as the scan specifies; larger sits further back.
   * Defaults to 1, so every existing host is unchanged.
   */
  distanceScale?: number;
  /**
   * Per-part X/Z scale about the model centre, keyed by the scan's part name.
   * Used to tuck a captured plate back under the shell it belongs to.
   */
  partScale?: Record<string, [number, number]>;
  /** Per-part XYZ shift in model millimetres, keyed by the scan's part name. */
  partShift?: Record<string, [number, number, number]>;
  /**
   * Per-part scale about the part's own centre, keyed by the scan's part name.
   * One number grows every axis; three grow X, Y and Z independently. Used to
   * overlap a seam that was captured with a sub-millimetre slit in it.
   */
  partGrow?: Record<string, number | [number, number, number]>;
  /** Per-part explode vector overrides, keyed by the scan's part name. */
  partOff?: Record<string, [number, number, number]>;
  /** Scan duplicates whose meshes should be left out entirely. */
  retireParts?: Array<{ name: string; group?: string }>;
}

export class EntigoMouseViewer {
  constructor(canvas: HTMLCanvasElement, opts?: MouseViewerOptions);
  yaw: number;
  pitch: number;
  dist: number;
  /** Point the camera looks at, in model millimetres. */
  target: [number, number, number];
  model: MouseViewerModel | null;
  explode: number;
  hover: number;
  selected: number;
  parts: Array<MouseViewerPart & { mat: unknown }>;
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  onHover: ((part: MouseViewerPart | null) => void) | null;
  onSelect: ((part: MouseViewerPart | null) => void) | null;
  load(model: MouseViewerModel): Promise<this>;
  render(): void;
  setExplode(t: number): void;
  /** Override the baked explode zoom; null restores the scan's own value. */
  setExplodeZoom(value: number | null): void;
  /** Swing the lid open (1) or shut (0); only models that declare `open` have one. */
  setOpen(t: number): void;
  /**
   * Attach one physical gesture to named parts. `spread` sends each part away
   * from the centreline (the headband sliders); otherwise every part travels
   * along `axis` by `distance` millimetres at full press.
   */
  setPressConfig(
    config: {
      parts: string[];
      axis?: [number, number, number];
      distance: number;
      spread?: boolean;
      /** Pivot the named parts about their rear edge instead of translating. */
      hinge?: boolean;
    } | null,
  ): void;
  /** 0 = at rest, 1 = fully moved. Spring the host's value, not a duration. */
  setPress(t: number): void;
  /** Indices of the parts whose own boxes are nearest to part `i`. */
  nearestParts(i: number, limit?: number): number[];
  openCfg: { view?: [number, number] } | null;
  animateExplode(to: number, ms?: number): void;
  setView(yaw?: number | null, pitch?: number | null, dist?: number | null): void;
  /** Move the camera closer (>1) or farther (<1) without changing the angle. */
  zoomBy(factor: number): void;
  animateView(yaw?: number | null, pitch?: number | null, dist?: number | null, ms?: number): void;
  setSelected(index: number): void;
  setHover(index: number): void;
  setHiddenById(index: number, hidden: boolean): void;
  isolate(index: number | null): void;
  showAll(): void;
  getParts(): MouseViewerPart[];
  /** Anchor for a part's label: its centre projected to CSS pixels, or null. */
  projectPart(index: number): { x: number; y: number } | null;
  destroy(): void;
}
