// Types for plan.js: the shape every component reads. Frames are output
// frames at plan.fps; boxes and points are the app's CSS pixels.

export type Box = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };
/** low: framed below the usual limit, so a target at the screen's bottom edge shows above the caption. */
export type Camera = { z: number; cx: number; cy: number; low?: boolean };
/** band: the caption band's height in frame px (brand.layout.captionBand). */
export type Geometry = { k: number; sw: number; sh: number; ox: number; oy: number; band: number };

export type Piece = { kind: string; step?: string; chapter?: number; from: number; duration: number; src: number; freeze: boolean };
export type Card = { kind: 'intro' | 'chapter' | 'outro'; from: number; to: number; title: string; subtitle?: string; items?: string[]; index?: number };
export type Chapter = { index: number; id: string; title: string; from: number; contentFrom: number; to: number; target: number };
/** guide: the pointer is meant to come to the ring (not a focus with rest: false). compact: measured on words. label: the step's label, on its last ring. */
export type Ring = { box: Box; from: number; to: number; hit: number | null; guide: boolean; compact: boolean; label?: string; /** The first ring after a zoom: it starts its own highlight run. */ afterZoom?: boolean };
export type HighlightRun = { from: number; to: number; rings: Ring[] };
export type Click = { f: number; x: number; y: number };
/** A finger's swipe on a phone capture: output frames, path in screen CSS px. */
export type Swipe = { from: number; to: number; a: Point; b: Point };
export type Shortcut = { f: number; keys: string[] };
export type Step = {
  id: string;
  chapter: number;
  from: number;
  to: number;
  caption: string;
  captionPosition: 'top' | 'bottom';
  cam: Camera;
  /** The same screen whole: where the camera passes between two places not in one close-up. */
  overview: Camera;
  target: Box | null;
  rings: Ring[];
  clicks: Click[];
  swipes: Swipe[];
  keys: number[];
  shortcuts: Shortcut[];
  hold: number;
  lead: number;
  /** Output frame where the read-first pause starts: once the pointer has reached the element, or the step's start. */
  leadFrom: number;
  natural: number;
  targetSeconds?: number;
  /** Output frame where a click or an address loads another view, or null. */
  nav: number | null;
};
/** read: the words that need reading time; prefix: a growing caption's text already on screen (text = prefix + read). */
export type Caption = { text: string; read: string; prefix?: string; from: number; to: number; chapter: number; position: 'top' | 'bottom' };
/** nav: the pull-back as a click loads another view, exempt from the hold after a click. */
export type CameraKey = { f: number; cam: Camera; snap?: boolean; duration?: number; step?: string; nav?: boolean };

export type Plan = {
  fps: number;
  width: number;
  height: number;
  format: Format;
  /** Captured on a phone: taps and swipes, no pointer. */
  touch: boolean;
  durationInFrames: number;
  pace: Pace;
  cameraDuration: number;
  geo: Geometry;
  viewport: { width: number; height: number };
  video: { file: string; width: number; height: number; fps: number; duration: number };
  keyboard: string;
  pieces: Piece[];
  playing: Piece[];
  cursor: [number, number, number][];
  cards: Card[];
  chapters: Chapter[];
  steps: Step[];
  captions: Caption[];
  highlights: HighlightRun[];
  cameraKeys: CameraKey[];
  clicks: Click[];
  swipes: Swipe[];
  keys: number[];
  shortcuts: Shortcut[];
};

export type Format = 'landscape' | 'portrait';
export const FORMATS: Record<Format, { width: number; height: number; deviceScaleFactor: number; captionBand: number }>;
export function formatOf(viewport: { width: number; height: number } | undefined): Format;
export function setFormat(viewport: { width: number; height: number } | undefined): Format;
export function bandOf(brand: unknown): number;
export function phoneViewport(brand: unknown, width?: number): { width: number; height: number };
export const ease: (p: number) => number;

export const RULES: {
  fps: number;
  width: number;
  height: number;
  deviceScaleFactor: number;
  zoomMin: number;
  zoomMax: number;
  captionMinPx: number;
  safeMargin: number;
  contrastMin: number;
  frozenMax: number;
  chapterMin: number;
  cursorNear: number;
  format: Format;
};
export const ACTS: string[];
export const KINDS: string[];
export function unknownKinds(storyboard: unknown): string[];
export function orientationProblems(storyboard: unknown, timeline: unknown): string[];
export type Pace = {
  name?: string;
  captionBase: number;
  wordsPerSecond: number;
  readFirst: number;
  readFirstMax: number;
  holdAfterClick: number;
  resultMin: number;
  camera: number;
  /** Seconds of still, whole screen after a card, before the first caption. */
  open: number;
  chapterMax: number;
  capture: Record<string, number>;
};
export const PACES: Record<'relaxed' | 'brisk', Pace>;
export function paceOf(storyboard: unknown): Pace & { name: string };
export const WIDE: Camera;

export function plainText(text: string | undefined): string;
export function wordCount(text: string | undefined): number;
export function readingTime(text: string | undefined, pace?: Pace): number;
export const CHECKLIST: { first: number; step: number; tick: number };
export const INTRO: { min: number; extra: number };
export function outroTime(outro: { title?: string; items?: string[] } | undefined, pace: Pace, base: number): number;
export function parseEmphasis(text: string | undefined): { text: string; bold?: boolean }[];
export function fontDirs(brand: unknown): string[];
export function fontUrls(brand: unknown): string[];
export function stageGeometry(brand: unknown, viewport: { width: number; height: number }): Geometry;
export function toStage(geo: Geometry, p: Point): Point;
export function boxToStage(geo: Geometry, b: Box): Box;
export function viewOf(cam: Camera): { x: number; y: number; w: number; h: number; z: number };
export function project(cam: Camera, p: Point): Point;
export function projectBox(cam: Camera, b: Box): Box;
export function freeArea(brand: unknown, position: 'top' | 'bottom'): Box;
export function captionBandRect(brand: unknown, position: 'top' | 'bottom'): Box;
export function springProgress(t: number, duration: number): number;
export function cameraAt(plan: Plan, f: number): Camera;
export function sourceAt(plan: Plan, f: number): number;
export function outputAt(plan: Plan, t: number): number;
export function cursorAt(plan: Plan, t: number): Point | null;
export function highlightAt(plan: Plan, f: number, glide?: number): { run: HighlightRun; ring: Ring; box: Box } | null;
export function ringsAwayFromCursor(plan: Plan, near?: number): { step: string; ring: Ring; distance: number }[];
export function buildPlan(input: { storyboard: unknown; timeline: unknown; brand: unknown; lang?: string }): Plan;
export function toSrt(plan: Plan): string;
export function toChapters(plan: Plan, introTitle: string): string;
