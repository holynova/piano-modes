import './style.css';
import { PianoEngine } from './audioEngine';
import { getAutoModeAt, getPhraseCues } from './autoMorph';
import {
  detectInitialLang,
  localizeModeCompact,
  localizeModeFull,
  localizeModeShort,
  localizePieceTitle,
  saveLang,
  STRINGS,
  type Lang,
  type PlayMode
} from './i18n';
import { getDefaultInstrument, INSTRUMENT_ORDER, isInstrumentId } from './instruments';
import { buildShareUrls, setupShareDialog } from './shareCard';
import { PianoStage } from './visualizer';
import type { InstrumentId, ModeSpec, ModeTheme, NoteEvent, Piece, PieceTimeline } from './types';

const MAJOR_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SEMITONES = [0, 2, 3, 5, 7, 8, 10];

const fmt = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const isMobileViewport = () => window.matchMedia('(max-width: 960px)').matches;

const SONG_ICONS: Record<string, string> = {
  birthday: '<path d="M4 15h12v-4H4v4zm1-4V8.5M10 11V7.5M15 11V8.5M10 4.5v1"/>',
  twinkle: '<path d="M10 3l2.2 4.5 5 .7-3.6 3.5.9 5L10 14.3 5.5 16.7l.9-5L2.8 8.2l5-.7z"/>',
  frere: '<circle cx="6" cy="6.5" r="2"/><circle cx="14" cy="6.5" r="2"/><circle cx="10" cy="11.5" r="5"/>',
  new_year: '<path d="M10 3v2M6 6h8l1 5.5a5 5 0 0 1-10 0L6 6zM8 16.5v1.5M12 16.5v1.5"/>',
  wedding: '<circle cx="8" cy="11" r="4.2"/><circle cx="13" cy="11" r="4.2"/><path d="M10.5 4.5l1.5 2-1.5 1.5L9 6.5z"/>',
  funeral: '<path d="M6.5 16.5h7M7.5 16.5V8.5a2.5 2.5 0 0 1 5 0v8M10 5.5v4M8.5 7.5h3"/>',
  jasmine: '<circle cx="10" cy="10" r="2"/><circle cx="10" cy="5.5" r="2"/><circle cx="14.2" cy="8.6" r="2"/><circle cx="12.6" cy="13.6" r="2"/><circle cx="7.4" cy="13.6" r="2"/><circle cx="5.8" cy="8.6" r="2"/>',
  farewell_cn: '<path d="M4 14.5c3-2 9-2 12 0M5 11c2.5-4 7.5-4 10 0M10 4.5v2.5"/>',
  colorful_clouds: '<path d="M5 14h9.5a2.8 2.8 0 0 0 .3-5.6A4 4 0 0 0 7 7.3a3.2 3.2 0 0 0-2 6.7zM14.5 4.5a2.5 2.5 0 1 0 2 3.5"/>',
  kangding: '<path d="M3 15l4.5-6.5 3.5 4 2.5-3L17 15z"/>',
  auld_lang_syne: '<path d="M5 13.5a4 4 0 0 1 5-3.8 4 4 0 0 1 5 3.8M10 9.5V5M7.5 6.5L10 4l2.5 2.5"/>',
  mario: '<path d="M4 11a6 6 0 0 1 12 0H4zM7 11v4.5a1.5 1.5 0 0 0 1.5 1.5h3a1.5 1.5 0 0 0 1.5-1.5V11"/>',
  tetris: '<path d="M4 11h4v4H4zM8 11h4v4H8zM12 11h4v4h-4zM8 7h4v4H8z"/>',
  ievan_polkka: '<path d="M10 16V6M10 10L6 6M10 10l4-4M10 6l-2-2.5M10 6l2-2.5"/>',
  jingle: '<path d="M10 3.5a4.5 4.5 0 0 1 4.5 4.5c0 3 1.5 4.5 1.5 4.5H4s1.5-1.5 1.5-4.5A4.5 4.5 0 0 1 10 3.5zM8.5 15a1.5 1.5 0 0 0 3 0"/>',
  ode: '<path d="M7 15V5l9-1.5V13"/><circle cx="5.2" cy="15" r="2"/><circle cx="14.2" cy="13.2" r="2"/>',
  radetzky: '<path d="M5 15V5l10 3-10 3M14 13l2 2M15 11h2"/>',
  elise: '<path d="M10 16s-6-3.8-6-8a3.3 3.3 0 0 1 6-1.8A3.3 3.3 0 0 1 16 8c0 4.2-6 8-6 8z"/>',
  canon: '<path d="M3 12c2-4 4-4 6 0s4 4 6 0 2-2 2-2"/>',
  turca: '<path d="M5 15V5l10 3-10 3"/>',
  hungarian5: '<path d="M6 15c1-4 3-8 8-10M11 5l3 0 0 3M5 12l4 4"/>',
  mountain_king: '<path d="M4 14l2-7 4 3 4-3 2 7z"/>',
  carmen: '<path d="M10 4c2.5 2 3 5 0 7-3-2-2.5-5 0-7zM10 11v5M7.5 14h5"/>',
  greensleeves: '<path d="M6 14c0-5 4-9 9-9 0 5-4 9-9 9zM6 14l5-5"/>',
  prayer: '<path d="M10 3v14M3 10h14M5.5 5.5l9 9M14.5 5.5l-9 9"/>',
  nocturne: '<path d="M14.5 12.2A5.5 5.5 0 0 1 7.8 5.5a5.5 5.5 0 1 0 6.7 6.7z"/>',
  traumerei: '<path d="M5 13.5h9.5a2.8 2.8 0 0 0 .3-5.6A4 4 0 0 0 7 6.8a3.2 3.2 0 0 0-2 6.7z"/>',
  moonlight1: '<path d="M14 13A5.8 5.8 0 0 1 7 6a5.8 5.8 0 1 0 7 7z"/>',
  june: '<path d="M3 13c2 2 4 2 7 0s5-2 7 0M6 11l4-6 4 6z"/>',
  campanella: '<path d="M10 3.5a4.5 4.5 0 0 1 4.5 4.5c0 3 1.5 4.5 1.5 4.5H4s1.5-1.5 1.5-4.5A4.5 4.5 0 0 1 10 3.5zM8.5 15a1.5 1.5 0 0 0 3 0"/>'
};

const MASCOT_SVGS: Record<ModeTheme, string> = {
  major: `
    <svg viewBox="0 0 44 44" fill="none">
      <g class="m-sun-rays" stroke="#2b2438" stroke-width="2" stroke-linecap="round">
        <path d="M22 2v3M22 39v3M2 22h3M39 22h3M7.5 7.5l2.2 2.2M34.3 34.3l2.2 2.2M36.5 7.5l-2.2 2.2M9.7 34.3l-2.2 2.2"/>
      </g>
      <g class="m-body">
        <circle cx="22" cy="22" r="13.5" fill="#ffd15c" stroke="#2b2438" stroke-width="2.2"/>
        <ellipse cx="14.5" cy="24.2" rx="2.6" ry="1.6" fill="#ff8f8f" opacity="0.8"/>
        <ellipse cx="29.5" cy="24.2" rx="2.6" ry="1.6" fill="#ff8f8f" opacity="0.8"/>
        <g class="m-eyes" stroke="#2b2438" stroke-width="2.1" stroke-linecap="round" fill="none">
          <path d="M14.5 20.5c1-2.1 3-2.1 4 0"/>
          <path d="M25.5 20.5c1-2.1 3-2.1 4 0"/>
        </g>
        <path d="M17.2 24.8c1.2 3.8 8.4 3.8 9.6 0z" fill="#ff736a" stroke="#2b2438" stroke-width="1.8" stroke-linejoin="round"/>
      </g>
    </svg>
  `,
  minor: `
    <svg viewBox="0 0 44 44" fill="none">
      <g class="m-body">
        <circle cx="22" cy="24" r="13" fill="#a8cbff" stroke="#2b2438" stroke-width="2.2"/>
        <path d="M13 13.5h18a3.2 3.2 0 0 0 .2-6.4A4.6 4.6 0 0 0 22.3 5a4.2 4.2 0 0 0-8.1 1.6A3.4 3.4 0 0 0 13 13.5z" fill="#dcebff" stroke="#2b2438" stroke-width="2" stroke-linejoin="round"/>
        <path d="M14 19.5l3.5-1.4M30 19.5l-3.5-1.4" stroke="#2b2438" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="16.8" cy="23.2" r="2.1" fill="#2b2438"/>
        <circle cx="27.2" cy="23.2" r="2.1" fill="#2b2438"/>
        <circle cx="17.5" cy="22.4" r="0.7" fill="#ffffff"/>
        <circle cx="27.9" cy="22.4" r="0.7" fill="#ffffff"/>
        <path class="m-tear" d="M29.4 25.5c1.5 2.2 1.5 3.7 0 4.4-1.5-.7-1.5-2.2 0-4.4z" fill="#4a8df8" stroke="#2b2438" stroke-width="1.2"/>
        <path d="M18.2 30.2c1.4-2.2 6.2-2.2 7.6 0" stroke="#2b2438" stroke-width="2" stroke-linecap="round"/>
      </g>
    </svg>
  `,
  harmonic: `
    <svg viewBox="0 0 44 44" fill="none">
      <path class="m-star-1" d="M8 9l1.2 2.4L11.6 12.6 9.2 13.8 8 16.2 6.8 13.8 4.4 12.6 6.8 11.4z" fill="#b8b1ff" stroke="#2b2438" stroke-width="1.2"/>
      <path class="m-star-2" d="M36 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#6e62e8"/>
      <g class="m-body">
        <path d="M11 33l4.5-4.5L22 31l6.5-2.5L33 33l-11 4z" fill="#6e62e8" stroke="#2b2438" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="22" cy="22.5" r="12.5" fill="#d8d3ff" stroke="#2b2438" stroke-width="2.2"/>
        <g class="m-eyes">
          <path d="M14.2 21.2h5.2a2.6 2.6 0 0 1-5.2 0z" fill="#2b2438"/>
          <path d="M24.6 21.2h5.2a2.6 2.6 0 0 1-5.2 0z" fill="#2b2438"/>
          <path d="M13.5 21h6.5M24 21h6.5" stroke="#2b2438" stroke-width="2" stroke-linecap="round"/>
        </g>
        <path d="M23.5 14.5a2.4 2.4 0 0 1-3-3 2.5 2.5 0 1 0 3 3z" fill="#6e62e8"/>
        <path d="M18.8 27.6c2.2.8 4.6.4 6.4-1" stroke="#2b2438" stroke-width="2" stroke-linecap="round"/>
      </g>
    </svg>
  `
};

const SKY_DECOR_SVGS: Record<ModeTheme, string> = {
  major: `
    <svg viewBox="0 0 64 48" fill="none">
      <g class="m-sun-rays" style="transform-origin:42px 20px" stroke="#ffae2b" stroke-width="2.4" stroke-linecap="round">
        <path d="M42 4v4M42 32v4M26 20h4M54 20h4M31 9l2.8 2.8M50.2 28.2L53 31M53 9l-2.8 2.8M33.8 28.2L31 31"/>
      </g>
      <circle cx="42" cy="20" r="8.5" fill="#ffd67a" stroke="#2b2438" stroke-width="2"/>
      <path d="M38.8 19.5c.6-1.2 1.8-1.2 2.4 0M43.2 19.5c.6-1.2 1.8-1.2 2.4 0" stroke="#2b2438" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M39.5 22.5c1.2 1.6 3.8 1.6 5 0" stroke="#2b2438" stroke-width="1.5" stroke-linecap="round"/>
      <path class="m-star-1" d="M14 14l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#ffae2b" stroke="#2b2438" stroke-width="1.2"/>
    </svg>
  `,
  minor: `
    <svg viewBox="0 0 64 48" fill="none">
      <path d="M18 25h28a6 6 0 0 0 .5-12A9 9 0 0 0 29 10.2 7.5 7.5 0 0 0 18 25z" fill="#dcebff" stroke="#2b2438" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="28" cy="18.5" r="1.4" fill="#2b2438"/>
      <circle cx="37" cy="18.5" r="1.4" fill="#2b2438"/>
      <path d="M30.5 22c1-1.2 3-1.2 4 0" stroke="#2b2438" stroke-width="1.5" stroke-linecap="round"/>
      <path class="m-drop-1" d="M24 29l-1.5 4.5" stroke="#4a8df8" stroke-width="2.2" stroke-linecap="round"/>
      <path class="m-drop-2" d="M33 30l-1.5 4.5" stroke="#4a8df8" stroke-width="2.2" stroke-linecap="round"/>
      <path class="m-drop-3" d="M42 29l-1.5 4.5" stroke="#4a8df8" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `,
  harmonic: `
    <svg viewBox="0 0 64 48" fill="none">
      <path d="M47 28.5A11.5 11.5 0 0 1 32.5 14a12 12 0 1 0 14.5 14.5z" fill="#c0baff" stroke="#2b2438" stroke-width="2" stroke-linejoin="round"/>
      <path class="m-star-1" d="M16 14l1.5 3.2 3.2 1.5-3.2 1.5L16 23.4l-1.5-3.2-3.2-1.5 3.2-1.5z" fill="#6e62e8" stroke="#2b2438" stroke-width="1.2"/>
      <path class="m-star-2" d="M53 10l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#6e62e8"/>
    </svg>
  `
};

const MODE_FACE_SVGS: Record<ModeTheme, string> = {
  major: `
    <svg class="mode-face" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#ffd15c" stroke="#2b2438" stroke-width="2"/>
      <path d="M8 10.5c.6-1.3 1.8-1.3 2.4 0M13.6 10.5c.6-1.3 1.8-1.3 2.4 0" stroke="#2b2438" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8.5 14c1.2 2.5 5.8 2.5 7 0" stroke="#2b2438" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `,
  minor: `
    <svg class="mode-face" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#a8cbff" stroke="#2b2438" stroke-width="2"/>
      <circle cx="8.8" cy="10.8" r="1.3" fill="#2b2438"/>
      <circle cx="15.2" cy="10.8" r="1.3" fill="#2b2438"/>
      <path d="M16.8 12.8c.9 1.4.9 2.3 0 2.8-.9-.5-.9-1.4 0-2.8z" fill="#4a8df8" stroke="#2b2438" stroke-width="0.9"/>
      <path d="M9 16c1-1.6 5-1.6 6 0" stroke="#2b2438" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `,
  harmonic: `
    <svg class="mode-face" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#d8d3ff" stroke="#2b2438" stroke-width="2"/>
      <path d="M7.5 11h3.8M12.7 11h3.8" stroke="#2b2438" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M9.5 15.6c1.6.5 3.6.2 5-.8" stroke="#2b2438" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `
};

const PLAY_MODE_SVGS: Record<PlayMode, string> = {
  list: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5l2.5 2.5-2.5 2.5"/><path d="M3 9V7.5A1.5 1.5 0 0 1 4.5 6H17"/><path d="M5.5 16.5L3 14l2.5-2.5"/><path d="M17 11v1.5a1.5 1.5 0 0 1-1.5 1.5H3"/></svg>',
  single: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5l2.5 2.5-2.5 2.5"/><path d="M3 9V7.5A1.5 1.5 0 0 1 4.5 6H17"/><path d="M5.5 16.5L3 14l2.5-2.5"/><path d="M17 11v1.5a1.5 1.5 0 0 1-1.5 1.5H3"/><path d="M10 8.2v3.6M9.2 9l.8-.8"/></svg>',
  shuffle: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h2.5v2.5M14.5 16h2.5v-2.5"/><path d="M3 6h3.2l6.6 8H17"/><path d="M3 14h3.2l2-2.4M11.8 8.4L12.8 6H17"/></svg>'
};

const INSTRUMENT_SVGS: Record<InstrumentId, string> = {
  piano: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7.5 4v7.5M12.5 4v7.5M10 11.5V16"/></svg>',
  guzheng: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.5L16.5 6.5l1 2.2L4.2 15.8z"/><path d="M5.5 12.2l9-4.5M8.5 13.5v-3M12 11.7v-3"/></svg>',
  strings: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 13.5a3 3 0 1 0 4.2 0c-.8-.8-.4-2 .4-2.8a2.2 2.2 0 1 0-3-3c-.8.8-2 1.2-2.8.4a3 3 0 0 0 1.2 5.4z"/><path d="M12.5 7.5L16.5 3.5M4.5 15.5l2.5-2.5"/></svg>',
  musicbox: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="13" height="9" rx="2"/><path d="M6.5 7V5a3.5 3.5 0 0 1 7 0v2M10 10.5v2.5M8.8 11.5l1.2-1 1.2 1"/></svg>',
  chiptune: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="14" height="9" rx="3"/><path d="M6.5 10.5h3M8 9v3"/><circle cx="13.2" cy="9.7" r="0.8" fill="currentColor"/><circle cx="14.7" cy="11.3" r="0.8" fill="currentColor"/></svg>'
};

const el = {
  brandTitle: byId<HTMLHeadingElement>('brandTitle'),
  instrumentBar: byId<HTMLDivElement>('instrumentBar'),
  langToggleBtn: byId<HTMLButtonElement>('langToggleBtn'),
  shareBtn: byId<HTMLButtonElement>('shareBtn'),
  shareBtnText: byId<HTMLSpanElement>('shareBtnText'),
  githubLink: byId<HTMLAnchorElement>('githubLink'),
  playlistTitle: byId<HTMLSpanElement>('playlistTitle'),
  mascotStage: byId<HTMLButtonElement>('mascotStage'),
  mascotArt: byId<HTMLSpanElement>('mascotArt'),
  stageSongBtn: byId<HTMLButtonElement>('stageSongBtn'),
  pickerCueText: byId<HTMLSpanElement>('pickerCueText'),
  skyDecor: byId<HTMLDivElement>('skyDecor'),
  nowPiece: byId<HTMLSpanElement>('nowPiece'),
  nowMode: byId<HTMLSpanElement>('nowMode'),
  autoMorphBtn: byId<HTMLButtonElement>('autoMorphBtn'),
  autoMorphText: byId<HTMLSpanElement>('autoMorphText'),
  mobileListBtn: byId<HTMLButtonElement>('mobileListBtn'),
  drawerBackdrop: byId<HTMLDivElement>('drawerBackdrop'),
  playlistDrawer: byId<HTMLElement>('playlistDrawer'),
  closeDrawerBtn: byId<HTMLButtonElement>('closeDrawerBtn'),
  playlistCount: byId<HTMLSpanElement>('playlistCount'),
  songList: byId<HTMLDivElement>('songList'),
  canvas: byId<HTMLCanvasElement>('stage'),
  loading: byId<HTMLDivElement>('loading'),
  playModeBtn: byId<HTMLButtonElement>('playModeBtn'),
  playModeIcon: byId<HTMLSpanElement>('playModeIcon'),
  prevBtn: byId<HTMLButtonElement>('prevBtn'),
  playBtn: byId<HTMLButtonElement>('playBtn'),
  nextBtn: byId<HTMLButtonElement>('nextBtn'),
  playIcon: document.getElementById('playIcon') as unknown as SVGSVGElement,
  pauseIcon: document.getElementById('pauseIcon') as unknown as SVGSVGElement,
  timeNow: byId<HTMLSpanElement>('timeNow'),
  timeEnd: byId<HTMLSpanElement>('timeEnd'),
  seek: byId<HTMLInputElement>('seek'),
  cueMarkers: byId<HTMLDivElement>('cueMarkers'),
  modeTabs: byId<HTMLDivElement>('modeTabs'),
  scalePopover: byId<HTMLDivElement>('scalePopover'),
  scalePopoverTitle: byId<HTMLSpanElement>('scalePopoverTitle'),
  scaleToggleDesktop: byId<HTMLButtonElement>('scaleToggleDesktop'),
  scaleToggleMobile: byId<HTMLButtonElement>('scaleToggleMobile'),
  scaleSummaryDesktop: byId<HTMLSpanElement>('scaleSummaryDesktop'),
  scaleSummaryMobile: byId<HTMLSpanElement>('scaleSummaryMobile'),
  closeScaleBtn: byId<HTMLButtonElement>('closeScaleBtn'),
  scaleDegrees: byId<HTMLDivElement>('scaleDegrees'),
  scalePlayBtn: byId<HTMLButtonElement>('scalePlayBtn'),
  scalePlayText: byId<HTMLSpanElement>('scalePlayText')
};

const engine = new PianoEngine();
const stage = new PianoStage(el.canvas, (midi) => engine.previewNote(midi));
const shareDialog = setupShareDialog();
const timelines = new Map<string, PieceTimeline>();

let lang: Lang = detectInitialLang();
let pieces: Piece[] = [];
let pieceIdx = 0;
let modeIdx = 0;
let instrument: InstrumentId = 'piano';
let lastAltMode = 1;
let playMode: PlayMode = 'list';
let autoMorph = true;
let seeking = false;
let drawerOpen = false;
let scaleOpen = false;

const currentPiece = () => pieces[pieceIdx];
const currentMode = (): ModeSpec => currentPiece().modes[modeIdx];
const ui = () => STRINGS[lang];

function scaleSemitones(piece: Piece, mode: ModeSpec): number[] {
  const base = piece.direction === 'major-to-minor' ? MAJOR_SEMITONES : MINOR_SEMITONES;
  return base.map((s) => s + (mode.shiftMap[String(s)] ?? 0));
}

function syncUrl() {
  if (!pieces.length) return;
  const { url } = buildShareUrls(currentPiece().id, currentMode().id, autoMorph, lang, instrument);
  try {
    window.history.replaceState(null, '', url);
  } catch {
    // ignore
  }
}

function applyStaticLang() {
  const t = ui();
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t.pageTitle;
  el.brandTitle.textContent = t.brand;
  el.instrumentBar.setAttribute('aria-label', t.instrumentBarAria);
  el.langToggleBtn.textContent = t.langToggleText;
  el.langToggleBtn.setAttribute('aria-label', t.langToggleTitle);
  el.langToggleBtn.title = t.langToggleTitle;
  el.shareBtnText.textContent = t.share;
  el.shareBtn.setAttribute('aria-label', t.shareAria);
  el.shareBtn.title = t.shareAria;
  el.githubLink.setAttribute('aria-label', t.githubAria);
  el.githubLink.title = t.githubAria;
  el.playlistTitle.textContent = t.playlistTitle;
  el.playlistDrawer.setAttribute('aria-label', t.playlistAria);
  el.songList.setAttribute('aria-label', t.songListAria);
  el.closeDrawerBtn.setAttribute('aria-label', t.closePlaylistAria);
  el.canvas.setAttribute('aria-label', t.stageCanvasAria);
  el.loading.textContent = t.loading;
  el.mascotStage.setAttribute('aria-label', t.mascotTitle);
  el.mascotStage.title = t.mascotTitle;
  el.stageSongBtn.setAttribute('aria-label', t.stageSongAria);
  el.pickerCueText.textContent = t.switchSong;
  el.stageSongBtn.title = isMobileViewport() ? t.switchSongMobileTitle : t.switchSongDesktopTitle;
  el.modeTabs.setAttribute('aria-label', t.modeTabsAria);
  el.autoMorphText.textContent = t.autoMorph;
  el.autoMorphBtn.title = t.autoMorphTitle;
  el.scaleToggleDesktop.title = t.scaleToggleTitle;
  el.scaleToggleMobile.title = t.scaleToggleTitle;
  el.scaleDegrees.setAttribute('aria-label', t.scaleDegreesAria);
  el.scalePlayText.textContent = t.scaleAudition;
  el.closeScaleBtn.setAttribute('aria-label', t.scaleCloseAria);
  el.seek.setAttribute('aria-label', t.seekAria);
  el.prevBtn.setAttribute('aria-label', t.prevAria);
  el.prevBtn.title = t.prevAria;
  el.nextBtn.setAttribute('aria-label', t.nextAria);
  el.nextBtn.title = t.nextAria;
  el.mobileListBtn.setAttribute('aria-label', t.queueAria);
  el.mobileListBtn.title = t.queueAria;
  byId<HTMLHeadingElement>('shareDialogTitle').textContent = t.shareDialogTitle;
  byId<HTMLButtonElement>('closeShareBtn').setAttribute('aria-label', t.shareCloseAria);
  byId<HTMLInputElement>('shareUrlInput').setAttribute('aria-label', t.shareUrlAria);
  byId<HTMLAnchorElement>('downloadCardBtn').textContent = t.downloadPng;
  byId<HTMLButtonElement>('nativeShareBtn').textContent = t.nativeShare;
  byId<HTMLButtonElement>('copyLinkBtn').textContent = t.copyLink;
  renderPlayMode();
  syncPlayState();
}

function setLang(next: Lang) {
  if (next === lang) return;
  lang = next;
  saveLang(lang);
  applyStaticLang();
  if (pieces.length) {
    renderSongs(true);
    applyPieceState(false);
    syncUrl();
  }
}

function setDrawerOpen(open: boolean) {
  drawerOpen = open;
  el.playlistDrawer.classList.toggle('is-open', open);
  el.drawerBackdrop.hidden = !open;
  el.mobileListBtn.setAttribute('aria-expanded', String(open));
  el.stageSongBtn.setAttribute('aria-expanded', String(open));
}

function setScaleOpen(open: boolean) {
  scaleOpen = open;
  el.scalePopover.hidden = !open;
  el.scaleToggleDesktop.setAttribute('aria-expanded', String(open));
  el.scaleToggleMobile.setAttribute('aria-expanded', String(open));
}

function syncPlayState() {
  const playing = engine.isPlaying();
  const t = ui();
  document.body.dataset.playing = String(playing);
  el.playBtn.setAttribute('aria-label', playing ? t.pauseAria : t.playAria);
  el.playIcon.toggleAttribute('hidden', playing);
  el.pauseIcon.toggleAttribute('hidden', !playing);
}

function setAutoMorph(enabled: boolean) {
  autoMorph = enabled;
  document.body.dataset.auto = String(enabled);
  el.autoMorphBtn.setAttribute('aria-pressed', String(enabled));
  if (enabled && pieces.length) {
    const targetMode = getAutoModeAt(currentPiece().id, engine.getTime());
    if (targetMode !== modeIdx) {
      applyModeChange(targetMode);
    }
  }
  syncUrl();
}

function renderPlayMode() {
  const t = ui();
  const label = t.playModeLabels[playMode];
  el.playModeIcon.innerHTML = PLAY_MODE_SVGS[playMode];
  el.playModeBtn.setAttribute('aria-label', label);
  el.playModeBtn.title = t.playModeTitle(label);
  document.body.dataset.playMode = playMode;
}

function renderCueMarkers() {
  const piece = currentPiece();
  const cues = getPhraseCues(piece.id);
  el.cueMarkers.innerHTML = '';
  cues.forEach((cue) => {
    if (cue.time <= 0.1 || cue.time >= piece.duration) return;
    const m = piece.modes[cue.modeIdx];
    if (!m) return;
    const dot = document.createElement('span');
    dot.className = 'cue-dot';
    dot.dataset.cueTheme = m.theme;
    dot.style.left = `${(cue.time / piece.duration) * 100}%`;
    el.cueMarkers.appendChild(dot);
  });
}

function songRowIconHtml(pieceId: string, active: boolean): string {
  if (active) {
    return '<span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>';
  }
  const iconSvg = SONG_ICONS[pieceId] ?? SONG_ICONS.ode;
  return `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconSvg}</svg>`;
}

function renderSongs(preserveScroll = false) {
  const t = ui();
  const prevScroll = preserveScroll ? el.songList.scrollTop : 0;
  el.playlistCount.textContent = t.trackCount(pieces.length);
  el.songList.innerHTML = '';

  pieces.forEach((p, i) => {
    const active = i === pieceIdx;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'option';
    btn.className = 'song-row';
    btn.dataset.piece = p.id;
    btn.setAttribute('aria-selected', String(active));

    btn.innerHTML = `
      <span class="song-icon">${songRowIconHtml(p.id, active)}</span>
      <span class="song-name">${localizePieceTitle(p.id, p.title, lang)}</span>
      <span class="song-dur">${fmt(p.duration)}</span>
    `;
    btn.addEventListener('click', () => {
      setDrawerOpen(false);
      if (i !== pieceIdx) void selectPiece(i, true, undefined, undefined, false);
      else if (!engine.isPlaying()) void togglePlay();
    });
    el.songList.appendChild(btn);
  });

  if (preserveScroll) {
    el.songList.scrollTop = prevScroll;
  }
}

function syncActiveSong(scrollIfOutOfView = false) {
  const activeId = currentPiece().id;
  let activeBtn: HTMLElement | null = null;
  const rows = el.songList.querySelectorAll<HTMLElement>('.song-row');
  rows.forEach((row) => {
    const pid = row.dataset.piece ?? '';
    const isNowActive = pid === activeId;
    const wasActive = row.getAttribute('aria-selected') === 'true';
    if (isNowActive !== wasActive) {
      row.setAttribute('aria-selected', String(isNowActive));
      const iconWrap = row.querySelector<HTMLElement>('.song-icon');
      if (iconWrap) iconWrap.innerHTML = songRowIconHtml(pid, isNowActive);
    }
    if (isNowActive) activeBtn = row;
  });

  if (scrollIfOutOfView && activeBtn) {
    const btnEl = activeBtn as HTMLElement;
    const top = btnEl.offsetTop - el.songList.offsetTop;
    const bottom = top + btnEl.offsetHeight;
    if (top < el.songList.scrollTop || bottom > el.songList.scrollTop + el.songList.clientHeight) {
      el.songList.scrollTop = Math.max(0, top - Math.round((el.songList.clientHeight - btnEl.offsetHeight) / 2));
    }
  }
}

function renderInstruments() {
  const t = ui();
  const defInst = pieces.length ? getDefaultInstrument(currentPiece().id) : 'piano';
  el.instrumentBar.innerHTML = '';

  INSTRUMENT_ORDER.forEach((id) => {
    const active = id === instrument;
    const isDef = id === defInst;
    const label = t.instrumentLabels[id];
    const compact = t.instrumentCompactLabels[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'radio';
    btn.className = 'inst-btn';
    btn.dataset.inst = id;
    btn.dataset.default = String(isDef);
    btn.setAttribute('aria-checked', String(active));
    btn.title = isDef ? t.instrumentDefaultTitle(label) : t.instrumentSwitchTitle(label);
    const labelHtml =
      compact !== label
        ? `<span class="inst-label-full">${label}</span><span class="inst-label-compact">${compact}</span>`
        : `<span>${label}</span>`;
    btn.innerHTML = `${INSTRUMENT_SVGS[id]}${labelHtml}`;
    btn.addEventListener('click', () => void selectInstrument(id));
    el.instrumentBar.appendChild(btn);
  });
}

async function selectInstrument(next: InstrumentId) {
  if (!pieces.length || next === instrument) return;
  instrument = next;
  document.body.dataset.instrument = instrument;
  renderInstruments();
  syncUrl();

  const piece = currentPiece();
  const needsLoad = next === 'piano' && !engine.isReady(piece.id);
  if (needsLoad) el.loading.hidden = false;
  try {
    await engine.setInstrument(next);
  } finally {
    if (needsLoad) el.loading.hidden = true;
  }
}

function renderModes() {
  const piece = currentPiece();
  el.modeTabs.innerHTML = '';
  piece.modes.forEach((m, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = 'mode-tab';
    btn.dataset.mode = m.id;
    btn.setAttribute('aria-selected', String(i === modeIdx));
    const fullLabel = localizeModeShort(m.name, lang);
    const compactLabel = localizeModeCompact(m.name, lang);
    const labelHtml =
      compactLabel !== fullLabel
        ? `<span class="mode-label-full">${fullLabel}</span><span class="mode-label-compact">${compactLabel}</span>`
        : `<span>${fullLabel}</span>`;
    btn.innerHTML = `${MODE_FACE_SVGS[m.theme]}${labelHtml}`;
    btn.addEventListener('click', () => {
      if (autoMorph) setAutoMorph(false);
      selectMode(i);
    });
    el.modeTabs.appendChild(btn);
  });
}

function renderScale() {
  const t = ui();
  const piece = currentPiece();
  const mode = currentMode();
  const orig = piece.modes[0];
  const degrees = mode.formula.split(' · ');
  const semis = scaleSemitones(piece, mode);
  const tonicMidi = 60 + piece.tonicPc;

  const changedLabels = mode.changedDegrees.map((idx) => degrees[idx] ?? String(idx + 1));
  const summary = changedLabels.length ? changedLabels.join('·') : t.scaleChipOriginal;
  el.scaleSummaryDesktop.textContent = changedLabels.length ? t.scaleChipPrefix(summary) : t.scaleChipDefault;
  el.scaleSummaryMobile.textContent = summary;
  el.scalePopoverTitle.textContent = t.scalePopoverTitle(localizeModeFull(mode.name, lang));

  el.scaleDegrees.innerHTML = '';
  mode.scalePitches.forEach((pitch, i) => {
    const changed = mode.changedDegrees.includes(i);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'deg';
    btn.dataset.changed = String(changed);
    btn.setAttribute('aria-label', `${degrees[i]} ${pitch}`);
    const origPitch = (orig.scalePitches[i] ?? '').split('/')[0];
    btn.innerHTML = changed
      ? `<span class="deg-n">${degrees[i] ?? i + 1}</span><span class="deg-p"><s class="deg-from">${origPitch}</s>→${pitch}</span>`
      : `<span class="deg-n">${degrees[i] ?? i + 1}</span><span class="deg-p">${pitch}</span>`;
    btn.addEventListener('click', () => {
      const midi = tonicMidi + semis[i];
      engine.previewNote(midi);
      stage.flashKey(midi);
      btn.classList.add('is-active');
      window.setTimeout(() => btn.classList.remove('is-active'), 240);
    });
    el.scaleDegrees.appendChild(btn);
  });
}

function applyModeVisuals() {
  const mode = currentMode();
  document.body.dataset.theme = mode.theme;
  document.body.dataset.mode = mode.id;
  el.nowMode.textContent = localizeModeFull(mode.name, lang);
  el.mascotArt.innerHTML = MASCOT_SVGS[mode.theme];
  el.skyDecor.innerHTML = SKY_DECOR_SVGS[mode.theme];
  const tabs = el.modeTabs.querySelectorAll<HTMLElement>('.mode-tab');
  tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === modeIdx)));
  renderScale();
}

function applyPieceState(scrollSongIntoView = true) {
  const piece = currentPiece();
  const mode = currentMode();
  document.body.dataset.theme = mode.theme;
  document.body.dataset.piece = piece.id;
  document.body.dataset.mode = mode.id;
  document.body.dataset.instrument = instrument;
  el.nowPiece.textContent = localizePieceTitle(piece.id, piece.title, lang);
  el.nowMode.textContent = localizeModeFull(mode.name, lang);
  el.mascotArt.innerHTML = MASCOT_SVGS[mode.theme];
  el.skyDecor.innerHTML = SKY_DECOR_SVGS[mode.theme];
  renderInstruments();
  syncActiveSong(scrollSongIntoView);
  renderModes();
  renderScale();
  renderCueMarkers();
}

function applyModeChange(idx: number) {
  modeIdx = idx;
  if (idx !== 0) lastAltMode = idx;
  engine.setMode(idx);
  stage.setMode(idx, currentMode());
  applyModeVisuals();
  syncUrl();
}

function selectMode(idx: number) {
  if (!pieces.length || idx === modeIdx) return;
  applyModeChange(idx);
}

function pickNextIndex(delta: number): number {
  if (pieces.length <= 1) return 0;
  if (playMode === 'shuffle') {
    let next = pieceIdx;
    while (next === pieceIdx) {
      next = Math.floor(Math.random() * pieces.length);
    }
    return next;
  }
  return (pieceIdx + delta + pieces.length) % pieces.length;
}

function stepPiece(delta: number, forcePlay?: boolean) {
  if (!pieces.length) return;
  const shouldPlay = forcePlay ?? engine.isPlaying();
  const next = pickNextIndex(delta);
  void selectPiece(next, shouldPlay);
}

async function fetchTimeline(piece: Piece): Promise<PieceTimeline> {
  const hit = timelines.get(piece.id);
  if (hit) return hit;
  const raw = (await (await fetch(`/${piece.dataUrl}`)).json()) as {
    id: string;
    duration: number;
    notes: number[][];
  };
  const notes: NoteEvent[] = raw.notes.map((r) => ({
    start: r[0],
    end: r[1],
    origPitch: r[2],
    velocity: r[3],
    modePitches: r.slice(4)
  }));
  const timeline = { id: raw.id, duration: raw.duration, notes };
  timelines.set(piece.id, timeline);
  return timeline;
}

async function selectPiece(
  idx: number,
  autoPlay: boolean,
  initialModeIdx?: number,
  explicitInst?: InstrumentId,
  scrollSongIntoView = true
) {
  pieceIdx = idx;
  const piece = currentPiece();
  instrument = explicitInst ?? getDefaultInstrument(piece.id);
  if (initialModeIdx !== undefined && initialModeIdx < piece.modes.length) {
    modeIdx = initialModeIdx;
  } else if (autoMorph) {
    modeIdx = getAutoModeAt(piece.id, 0);
  } else {
    modeIdx = 0;
  }
  lastAltMode = modeIdx === 0 ? 1 : modeIdx;

  engine.stop();
  syncPlayState();
  applyPieceState(scrollSongIntoView);
  syncUrl();

  el.seek.max = String(piece.duration);
  el.seek.value = '0';
  el.seek.style.setProperty('--played', '0%');
  el.timeNow.textContent = '0:00';
  el.timeEnd.textContent = fmt(piece.duration);

  el.loading.hidden = false;
  try {
    const timeline = await fetchTimeline(piece);
    await engine.setPieceContext(piece, timeline, instrument);
    stage.setPiece(timeline, piece.tonicPc, modeIdx, currentMode());
    engine.setMode(modeIdx);
  } finally {
    el.loading.hidden = true;
  }

  if (autoPlay) {
    engine.play(0);
    syncPlayState();
  }
}

async function togglePlay() {
  if (!pieces.length) return;
  if (engine.isPlaying()) {
    engine.pause();
    syncPlayState();
    return;
  }
  if (!engine.isReady(currentPiece().id)) {
    el.loading.hidden = false;
    const timeline = await fetchTimeline(currentPiece());
    await engine.setPieceContext(currentPiece(), timeline, instrument);
    el.loading.hidden = true;
  }
  if (autoMorph) {
    const target = getAutoModeAt(currentPiece().id, engine.getTime());
    if (target !== modeIdx) applyModeChange(target);
  }
  engine.setMode(modeIdx);
  engine.play();
  syncPlayState();
}

engine.onEnded(() => {
  if (!pieces.length) return;
  if (playMode === 'single') {
    if (autoMorph) {
      const startMode = getAutoModeAt(currentPiece().id, 0);
      if (startMode !== modeIdx) applyModeChange(startMode);
    }
    engine.play(0);
    syncPlayState();
  } else {
    const next = pickNextIndex(1);
    void selectPiece(next, true, autoMorph ? undefined : modeIdx);
  }
});

el.langToggleBtn.addEventListener('click', () => setLang(lang === 'zh' ? 'en' : 'zh'));
el.autoMorphBtn.addEventListener('click', () => setAutoMorph(!autoMorph));

el.scaleToggleDesktop.addEventListener('click', () => setScaleOpen(!scaleOpen));
el.scaleToggleMobile.addEventListener('click', () => setScaleOpen(!scaleOpen));
el.closeScaleBtn.addEventListener('click', () => setScaleOpen(false));

el.shareBtn.addEventListener('click', () => {
  if (!pieces.length) return;
  const piece = currentPiece();
  const mode = currentMode();
  const { url, qrUrl } = buildShareUrls(piece.id, mode.id, autoMorph, lang, instrument);
  void shareDialog.open({
    scope: 'result',
    lang,
    brand: ui().brand,
    piece,
    instrument,
    modeIndex: modeIdx,
    mode,
    autoMorph,
    timeline: timelines.get(piece.id) ?? null,
    timeSec: engine.getTime(),
    url,
    qrUrl
  });
});

el.mascotStage.addEventListener('click', () => {
  if (!pieces.length) return;
  el.mascotStage.classList.add('is-squish');
  window.setTimeout(() => el.mascotStage.classList.remove('is-squish'), 180);
  const semis = scaleSemitones(currentPiece(), currentMode());
  const base = 60 + currentPiece().tonicPc;
  [0, semis[2], semis[4], 12].forEach((s, i) => {
    engine.previewNote(base + s, 0.9, 0.14, i * 0.035);
    stage.flashKey(base + s, 320);
  });
});

el.stageSongBtn.addEventListener('click', () => {
  if (isMobileViewport()) {
    setDrawerOpen(!drawerOpen);
  } else {
    stepPiece(1);
  }
});

el.playModeBtn.addEventListener('click', () => {
  const order: PlayMode[] = ['list', 'single', 'shuffle'];
  playMode = order[(order.indexOf(playMode) + 1) % order.length];
  renderPlayMode();
});

el.prevBtn.addEventListener('click', () => stepPiece(-1));
el.nextBtn.addEventListener('click', () => stepPiece(1));
el.playBtn.addEventListener('click', () => void togglePlay());

el.mobileListBtn.addEventListener('click', () => setDrawerOpen(!drawerOpen));
el.closeDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
el.drawerBackdrop.addEventListener('click', () => setDrawerOpen(false));

el.seek.addEventListener('input', () => {
  seeking = true;
  const v = Number(el.seek.value);
  el.timeNow.textContent = fmt(v);
  el.seek.style.setProperty('--played', `${(v / currentPiece().duration) * 100}%`);
});
el.seek.addEventListener('change', () => {
  const v = Number(el.seek.value);
  if (autoMorph) {
    const target = getAutoModeAt(currentPiece().id, v);
    if (target !== modeIdx) applyModeChange(target);
  }
  engine.seek(v);
  seeking = false;
});

el.scalePlayBtn.addEventListener('click', () => {
  if (!pieces.length) return;
  const piece = currentPiece();
  const semis = scaleSemitones(piece, currentMode());
  const tonicMidi = 60 + piece.tonicPc;
  const cells = Array.from(el.scaleDegrees.children) as HTMLElement[];
  engine.previewScale(tonicMidi, semis, (step) => {
    cells.forEach((c) => c.classList.remove('is-active'));
    if (step >= 0 && step < cells.length) {
      cells[step].classList.add('is-active');
      stage.flashKey(tonicMidi + semis[step], 220);
    } else if (step === cells.length) {
      stage.flashKey(tonicMidi + 12, 380);
    }
  });
});

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'Escape') {
    if (drawerOpen) setDrawerOpen(false);
    if (scaleOpen) setScaleOpen(false);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    void togglePlay();
  } else if (e.key === '1' || e.key === '2' || e.key === '3') {
    const i = Number(e.key) - 1;
    if (pieces.length && i < currentPiece().modes.length) {
      if (autoMorph) setAutoMorph(false);
      selectMode(i);
    }
  } else if (e.key.toLowerCase() === 'a') {
    setAutoMorph(!autoMorph);
  } else if (e.key.toLowerCase() === 'c') {
    if (autoMorph) setAutoMorph(false);
    selectMode(modeIdx === 0 ? lastAltMode : 0);
  } else if (e.key.toLowerCase() === 'i') {
    const nextIdx = (INSTRUMENT_ORDER.indexOf(instrument) + 1) % INSTRUMENT_ORDER.length;
    void selectInstrument(INSTRUMENT_ORDER[nextIdx]);
  } else if (e.key === '[') {
    stepPiece(-1);
  } else if (e.key === ']') {
    stepPiece(1);
  }
});

function loop() {
  const t = engine.getTime();
  const playing = engine.isPlaying();

  // Live phrase-boundary automatic mode morphing
  if (autoMorph && playing && pieces.length) {
    const targetMode = getAutoModeAt(currentPiece().id, t);
    if (targetMode !== modeIdx) {
      applyModeChange(targetMode);
    }
  }

  stage.render(t, playing);
  if (pieces.length && !seeking) {
    el.seek.value = t.toFixed(2);
    el.timeNow.textContent = fmt(t);
    el.seek.style.setProperty('--played', `${(t / currentPiece().duration) * 100}%`);
  }
  requestAnimationFrame(loop);
}

async function start() {
  const verEl = document.getElementById('appVersion');
  if (verEl) verEl.textContent = `v${__APP_VERSION__}`;

  applyStaticLang();
  pieces = (await (await fetch('/data/catalog.json')).json()) as Piece[];
  renderSongs(false);

  const params = new URLSearchParams(window.location.search);
  const reqPiece = params.get('piece');
  const reqMode = params.get('mode');
  const reqInst = params.get('inst');
  const reqAutoParam = params.get('auto');

  let startPieceIdx = 0;
  if (reqPiece) {
    const found = pieces.findIndex((p) => p.id === reqPiece);
    if (found >= 0) startPieceIdx = found;
  }
  let startModeIdx: number | undefined = undefined;
  if (reqMode) {
    const foundMode = pieces[startPieceIdx].modes.findIndex((m) => m.id === reqMode);
    if (foundMode >= 0) startModeIdx = foundMode;
  }
  const explicitInst: InstrumentId | undefined = isInstrumentId(reqInst) ? reqInst : undefined;

  if (reqAutoParam === '0') {
    autoMorph = false;
  } else if (reqAutoParam === '1') {
    autoMorph = true;
  } else if (startModeIdx !== undefined && startModeIdx !== 0) {
    autoMorph = false;
  } else {
    autoMorph = true;
  }
  document.body.dataset.auto = String(autoMorph);
  el.autoMorphBtn.setAttribute('aria-pressed', String(autoMorph));

  await selectPiece(startPieceIdx, false, startModeIdx, explicitInst);
  requestAnimationFrame(loop);
}

void start();
