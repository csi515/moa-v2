import type { CSSProperties } from 'react';
import type { CalendarEventItem } from '../types';

export interface EventColorPalette {
  bg: string;
  hoverBg: string;
  text: string;
  subText: string;
  border: string;
  accentBar: string;
  dot: string;
}

/**
 * 구글 캘린더 스타일 시맨틱 팔레트 (indigo/purple 금지 규칙 준수: blue/teal/rose/amber/emerald/slate 사용)
 */
export const EVENT_COLOR_MAP: Record<string, EventColorPalette> = {
  blue: {
    bg: 'bg-blue-50/95',
    hoverBg: 'hover:bg-blue-100/90',
    text: 'text-blue-950',
    subText: 'text-blue-700',
    border: 'border-blue-200',
    accentBar: 'bg-blue-600',
    dot: 'bg-blue-600',
  },
  indigo: {
    bg: 'bg-blue-50/95',
    hoverBg: 'hover:bg-blue-100/90',
    text: 'text-blue-950',
    subText: 'text-blue-700',
    border: 'border-blue-200',
    accentBar: 'bg-blue-600',
    dot: 'bg-blue-600',
  },
  teal: {
    bg: 'bg-teal-50/95',
    hoverBg: 'hover:bg-teal-100/90',
    text: 'text-teal-950',
    subText: 'text-teal-700',
    border: 'border-teal-200',
    accentBar: 'bg-teal-600',
    dot: 'bg-teal-600',
  },
  rose: {
    bg: 'bg-rose-50/95',
    hoverBg: 'hover:bg-rose-100/90',
    text: 'text-rose-950',
    subText: 'text-rose-700',
    border: 'border-rose-200',
    accentBar: 'bg-rose-500',
    dot: 'bg-rose-500',
  },
  amber: {
    bg: 'bg-amber-50/95',
    hoverBg: 'hover:bg-amber-100/90',
    text: 'text-amber-950',
    subText: 'text-amber-800',
    border: 'border-amber-200',
    accentBar: 'bg-amber-500',
    dot: 'bg-amber-500',
  },
  emerald: {
    bg: 'bg-emerald-50/95',
    hoverBg: 'hover:bg-emerald-100/90',
    text: 'text-emerald-950',
    subText: 'text-emerald-700',
    border: 'border-emerald-200',
    accentBar: 'bg-emerald-600',
    dot: 'bg-emerald-600',
  },
  slate: {
    bg: 'bg-slate-100/95',
    hoverBg: 'hover:bg-slate-200/80',
    text: 'text-slate-900',
    subText: 'text-slate-600',
    border: 'border-slate-300',
    accentBar: 'bg-slate-700',
    dot: 'bg-slate-700',
  },
  purple: {
    bg: 'bg-sky-50/95',
    hoverBg: 'hover:bg-sky-100/90',
    text: 'text-sky-950',
    subText: 'text-sky-700',
    border: 'border-sky-200',
    accentBar: 'bg-sky-600',
    dot: 'bg-sky-600',
  },
};

export function resolveEventColors(ev: Pick<CalendarEventItem, 'colorTheme' | 'customHexColor' | 'status'>): {
  palette: EventColorPalette;
  customStyle?: CSSProperties;
  accentStyle?: CSSProperties;
  isMuted: boolean;
} {
  const isMuted = ev.status === 'cancelled' || ev.status === 'completed';
  const palette = EVENT_COLOR_MAP[ev.colorTheme || 'blue'] ?? EVENT_COLOR_MAP.blue;

  if (ev.customHexColor) {
    return {
      palette: {
        ...palette,
        bg: 'bg-white',
        hoverBg: 'hover:bg-slate-50',
        text: 'text-slate-900',
        subText: 'text-slate-600',
        border: 'border-slate-200',
      },
      customStyle: {
        backgroundColor: `${ev.customHexColor}14`,
        borderColor: `${ev.customHexColor}40`,
      },
      accentStyle: {
        backgroundColor: ev.customHexColor,
      },
      isMuted,
    };
  }

  return { palette, isMuted };
}
