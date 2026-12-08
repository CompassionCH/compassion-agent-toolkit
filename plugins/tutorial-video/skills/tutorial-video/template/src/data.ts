// The three data files the video is made from. Edit them, not the components.
import brandJson from '../brand.json';
import storyboardJson from '../storyboard.json';
import timelineJson from '../capture/timeline.json';
import voiceJson from '../voice.json';

export const brand = brandJson as Brand;
export const storyboard = storyboardJson as any;
export const timeline = timelineJson as any;
/** Seconds of each recorded voice line, by language and line id (npm run voice). */
export const voices = voiceJson as Record<string, Record<string, number>>;

export type Brand = {
  appName: string;
  colors: Record<'cardBackground' | 'cardText' | 'cardMuted' | 'stage' | 'accent' | 'emphasis' | 'captionBackground' | 'captionText' | 'captionMuted' | 'cursor', string> & { stageTo?: string; cardBackgroundTo?: string; ring?: string; ringOutline?: string; scrim?: string };
  thread?: [string, number][];
  font: { family: string; files: { url?: string; path?: string; weight?: string; style?: string; unicodeRange?: string }[] };
  logo?: { src: string; width: number } | null;
  caption?: { size?: number; width?: number; weight?: number; boldWeight?: number; opacity?: number };
  highlight?: { dim?: number; width?: number; padding?: number; radius?: number; pulse?: boolean; label?: string; labelText?: string };
  cards?: { thread?: 'top' | 'bottom'; drift?: number; titleSize?: number };
  layout?: { inset?: number; radius?: number; captionBand?: number; targetPadding?: number };
  camera?: { zoom?: number; duration?: number };
  timing?: { intro?: number; chapterCard?: number; outro?: number; open?: number };
  sound?: { click?: number; key?: number; voice?: number; duck?: number };
};
