import type { InstrumentId, ModeTheme } from './types';

export type Lang = 'zh' | 'en';
export type PlayMode = 'list' | 'single' | 'shuffle';

const STORAGE_KEY = 'piano-modes-lang';

export const PIECE_TITLES_EN: Record<string, string> = {
  birthday: 'Happy Birthday',
  twinkle: 'Twinkle Twinkle',
  frere: 'Frère Jacques',
  new_year: 'Happy New Year',
  wedding: 'Wedding March',
  funeral: 'Funeral March',
  jasmine: 'Jasmine Flower',
  farewell_cn: 'Farewell (Songbie)',
  colorful_clouds: 'Colorful Clouds',
  kangding: 'Kangding Love Song',
  auld_lang_syne: 'Auld Lang Syne',
  mario: 'Super Mario Bros.',
  tetris: 'Tetris (Korobeiniki)',
  ievan_polkka: 'Ievan Polkka',
  jingle: 'Jingle Bells',
  ode: 'Ode to Joy',
  radetzky: 'Radetzky March',
  elise: 'Für Elise',
  canon: 'Canon in D',
  turca: 'Turkish March',
  hungarian5: 'Hungarian Dance No.5',
  mountain_king: 'Mountain King',
  carmen: 'Carmen Overture',
  greensleeves: 'Greensleeves',
  prayer: "A Maiden's Prayer",
  nocturne: 'Nocturne Op.9',
  traumerei: 'Träumerei',
  moonlight1: 'Moonlight Sonata I',
  june: 'June: Barcarolle',
  campanella: 'La Campanella'
};

const MODE_TERMS_EN: Record<string, string> = {
  大调: 'Major',
  自然小调: 'Natural Minor',
  和声小调: 'Harmonic Minor',
  小调: 'Minor',
  弗里吉亚: 'Phrygian'
};

const MODE_TERMS_EN_COMPACT: Record<string, string> = {
  大调: 'Major',
  自然小调: 'Nat. Minor',
  和声小调: 'Harm. Minor',
  小调: 'Minor',
  弗里吉亚: 'Phrygian'
};

export interface UIStrings {
  pageTitle: string;
  brand: string;
  share: string;
  shareAria: string;
  githubAria: string;
  langToggleText: string;
  langToggleTitle: string;
  instrumentBarAria: string;
  instrumentLabels: Record<InstrumentId, string>;
  instrumentCompactLabels: Record<InstrumentId, string>;
  instrumentCardLabels: Record<InstrumentId, string>;
  instrumentDefaultTitle: (label: string) => string;
  instrumentSwitchTitle: (label: string) => string;
  playlistTitle: string;
  playlistAria: string;
  songListAria: string;
  closePlaylistAria: string;
  trackCount: (n: number) => string;
  loading: string;
  stageCanvasAria: string;
  stageSongAria: string;
  mascotTitle: string;
  switchSong: string;
  switchSongDesktopTitle: string;
  switchSongMobileTitle: string;
  modeTabsAria: string;
  autoMorph: string;
  autoMorphTitle: string;
  scaleChipDefault: string;
  scaleChipOriginal: string;
  scaleChipPrefix: (summary: string) => string;
  scalePopoverTitle: (modeName: string) => string;
  scaleDegreesAria: string;
  scaleAudition: string;
  scaleCloseAria: string;
  scaleToggleTitle: string;
  seekAria: string;
  playAria: string;
  pauseAria: string;
  prevAria: string;
  nextAria: string;
  queueAria: string;
  playModeLabels: Record<PlayMode, string>;
  playModeTitle: (label: string) => string;
  moodLabels: Record<ModeTheme, string>;
  shareDialogTitle: string;
  shareCloseAria: string;
  shareUrlAria: string;
  downloadPng: string;
  nativeShare: string;
  copyLink: string;
  shareGenerating: string;
  shareReady: string;
  shareFailed: string;
  shareCopied: string;
  shareCopyFallback: string;
  shareDownloading: string;
  shareNativeSuccess: string;
  shareNativeCancelled: string;
  shareNativeUnsupported: string;
  shareNativeText: (pieceTitle: string) => string;
  cardOriginalPrefix: (modeName: string) => string;
  cardAutoDesc: string;
  cardManualDesc: string;
  cardScanTitle: string;
  cardScanSub: (pieceTitle: string, instrumentLabel: string) => string;
  cardAutoBadge: (mood: string) => string;
}

export const STRINGS: Record<Lang, UIStrings> = {
  zh: {
    pageTitle: '大调转小调 · Piano Modes',
    brand: '大调转小调',
    share: '分享',
    shareAria: '生成分享卡片',
    githubAria: 'GitHub 仓库',
    langToggleText: 'EN',
    langToggleTitle: 'Switch to English',
    instrumentBarAria: '全局音色切换',
    instrumentLabels: {
      piano: '钢琴',
      guzheng: '古筝',
      strings: '弦乐',
      musicbox: '八音盒',
      chiptune: '8-bit'
    },
    instrumentCompactLabels: {
      piano: '钢琴',
      guzheng: '古筝',
      strings: '弦乐',
      musicbox: '八音盒',
      chiptune: '8-bit'
    },
    instrumentCardLabels: {
      piano: '雅马哈 C5 三角钢琴实录',
      guzheng: '国风古筝音色',
      strings: '室内弦乐合奏',
      musicbox: '机械八音盒',
      chiptune: '8-bit 芯片音效'
    },
    instrumentDefaultTitle: (label) => `${label}（当前曲目默认推荐音色）`,
    instrumentSwitchTitle: (label) => `切换全局音色为${label}`,
    playlistTitle: '选曲换歌',
    playlistAria: '选曲列表',
    songListAria: '选择曲目',
    closePlaylistAria: '关闭选曲列表',
    trackCount: (n) => `${n} 首`,
    loading: '加载三角钢琴音轨…',
    stageCanvasAria: '钢琴瀑布流与键盘',
    stageSongAria: '切换曲目',
    mascotTitle: '点击试听当前调式主和弦',
    switchSong: '换歌',
    switchSongDesktopTitle: '点击切下一首',
    switchSongMobileTitle: '点击打开曲目列表换歌',
    modeTabsAria: '调式',
    autoMorph: '自动切调',
    autoMorphTitle: '在乐句切换点自动在大小调之间变形',
    scaleChipDefault: '音阶',
    scaleChipOriginal: '原调 7 音',
    scaleChipPrefix: (summary) => `音阶 ${summary}`,
    scalePopoverTitle: (modeName) => `${modeName} · 七声音阶`,
    scaleDegreesAria: '七声音阶',
    scaleAudition: '试听',
    scaleCloseAria: '收起音阶',
    scaleToggleTitle: '展开七声音阶对照',
    seekAria: '播放进度',
    playAria: '播放',
    pauseAria: '暂停',
    prevAria: '上一首',
    nextAria: '下一首',
    queueAria: '选曲换歌',
    playModeLabels: {
      list: '列表循环',
      single: '单曲循环',
      shuffle: '随机播放'
    },
    playModeTitle: (label) => `播放模式：${label}（点击切换）`,
    moodLabels: {
      major: '晴朗大调',
      minor: '雨夜自然小调',
      harmonic: '冷月和声调式'
    },
    shareDialogTitle: '分享卡片',
    shareCloseAria: '关闭分享窗口',
    shareUrlAria: '分享链接',
    downloadPng: '下载 PNG',
    nativeShare: '系统分享',
    copyLink: '复制链接',
    shareGenerating: '正在生成分享卡片…',
    shareReady: '分享卡片已生成，可保存图片或复制链接。',
    shareFailed: '卡片生成遇到问题，你仍可直接复制下方链接分享。',
    shareCopied: '已复制分享链接！',
    shareCopyFallback: '已选中链接，请按系统菜单复制。',
    shareDownloading: '已开始下载 PNG 分享卡片。',
    shareNativeSuccess: '分享成功！',
    shareNativeCancelled: '已取消分享。',
    shareNativeUnsupported: '当前浏览器不支持直接分享图片，可点击下载 PNG 或复制链接。',
    shareNativeText: (pieceTitle) => `在大调转小调听《${pieceTitle}》大小调无缝切换`,
    cardOriginalPrefix: (modeName) => `原版 ${modeName}`,
    cardAutoDesc: '已开启乐句自动切调：同一首经典钢琴曲，随乐句在晴朗大调与冷色小调间实时变形。',
    cardManualDesc: '把熟悉的钢琴曲，一键从大调变成小调，用眼睛和耳朵感受情绪反转。',
    cardScanTitle: '扫码打开大调转小调',
    cardScanSub: (pieceTitle, instLabel) => `直达《${pieceTitle}》 · ${instLabel}`,
    cardAutoBadge: (mood) => `自动切调 · ${mood}`
  },
  en: {
    pageTitle: 'Piano Modes · Major to Minor',
    brand: 'Piano Modes',
    share: 'Share',
    shareAria: 'Create share card',
    githubAria: 'GitHub Repository',
    langToggleText: '中',
    langToggleTitle: '切换到中文',
    instrumentBarAria: 'Instrument timbre',
    instrumentLabels: {
      piano: 'Piano',
      guzheng: 'Guzheng',
      strings: 'Strings',
      musicbox: 'Music Box',
      chiptune: '8-Bit'
    },
    instrumentCompactLabels: {
      piano: 'Piano',
      guzheng: 'Guzheng',
      strings: 'Strings',
      musicbox: 'Box',
      chiptune: '8-Bit'
    },
    instrumentCardLabels: {
      piano: 'Yamaha C5 Grand Piano',
      guzheng: 'Chinese Guzheng',
      strings: 'Chamber Strings',
      musicbox: 'Mechanical Music Box',
      chiptune: '8-Bit Chiptune'
    },
    instrumentDefaultTitle: (label) => `${label} (recommended default for this piece)`,
    instrumentSwitchTitle: (label) => `Switch instrument to ${label}`,
    playlistTitle: 'Pieces',
    playlistAria: 'Piece selector',
    songListAria: 'Pieces',
    closePlaylistAria: 'Close piece list',
    trackCount: (n) => `${n} tracks`,
    loading: 'Loading grand piano…',
    stageCanvasAria: 'Piano roll and keyboard',
    stageSongAria: 'Switch piece',
    mascotTitle: 'Click to audition tonic chord',
    switchSong: 'Switch',
    switchSongDesktopTitle: 'Click for next piece',
    switchSongMobileTitle: 'Tap to choose another piece',
    modeTabsAria: 'Musical modes',
    autoMorph: 'Auto Morph',
    autoMorphTitle: 'Automatically flip between Major and Minor on phrase downbeats',
    scaleChipDefault: 'Scale',
    scaleChipOriginal: '7-Note Scale',
    scaleChipPrefix: (summary) => `Scale ${summary}`,
    scalePopoverTitle: (modeName) => `${modeName} · 7-Note Scale`,
    scaleDegreesAria: '7-note scale',
    scaleAudition: 'Play',
    scaleCloseAria: 'Close scale popover',
    scaleToggleTitle: 'Show 7-note scale degrees',
    seekAria: 'Playback progress',
    playAria: 'Play',
    pauseAria: 'Pause',
    prevAria: 'Previous piece',
    nextAria: 'Next piece',
    queueAria: 'Switch piece',
    playModeLabels: {
      list: 'Repeat All',
      single: 'Repeat One',
      shuffle: 'Shuffle'
    },
    playModeTitle: (label) => `Playback: ${label} (click to cycle)`,
    moodLabels: {
      major: 'Sunny Major',
      minor: 'Rainy Minor',
      harmonic: 'Moonlit Harmonic'
    },
    shareDialogTitle: 'Share Card',
    shareCloseAria: 'Close share dialog',
    shareUrlAria: 'Share URL',
    downloadPng: 'Download PNG',
    nativeShare: 'Share',
    copyLink: 'Copy Link',
    shareGenerating: 'Generating share card…',
    shareReady: 'Share card ready—download the PNG or copy the link.',
    shareFailed: 'Could not render card image, but you can still copy the link below.',
    shareCopied: 'Link copied!',
    shareCopyFallback: 'Link selected—press Copy in your browser menu.',
    shareDownloading: 'Downloading PNG share card…',
    shareNativeSuccess: 'Shared!',
    shareNativeCancelled: 'Share cancelled.',
    shareNativeUnsupported: 'Direct image sharing is unsupported here—download PNG or copy link instead.',
    shareNativeText: (pieceTitle) => `Hear "${pieceTitle}" flip seamlessly between Major and Minor on Piano Modes`,
    cardOriginalPrefix: (modeName) => `Original · ${modeName}`,
    cardAutoDesc: 'Auto Morph ON: flips seamlessly between sunny Major and cool Minor on phrase downbeats.',
    cardManualDesc: 'Flip familiar piano classics seamlessly between Major and Minor in real time.',
    cardScanTitle: 'Scan to open Piano Modes',
    cardScanSub: (pieceTitle, instLabel) => `Jump straight to "${pieceTitle}" · ${instLabel}`,
    cardAutoBadge: (mood) => `Auto · ${mood}`
  }
};

export function detectInitialLang(): Lang {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('lang')?.toLowerCase();
  if (q === 'en' || q === 'zh') return q;

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // ignore storage failures
  }

  return /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en';
}

export function saveLang(lang: Lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function localizePieceTitle(pieceId: string, zhTitle: string, lang: Lang): string {
  if (lang === 'en') return PIECE_TITLES_EN[pieceId] ?? zhTitle;
  return zhTitle;
}

export function localizeModeFull(zhName: string, lang: Lang): string {
  if (lang === 'zh') return zhName;
  const parts = zhName.trim().split(/\s+/);
  if (parts.length > 1) {
    const tonic = parts[0];
    const quality = parts.slice(1).join(' ');
    return `${tonic} ${MODE_TERMS_EN[quality] ?? quality}`;
  }
  return MODE_TERMS_EN[zhName] ?? zhName;
}

export function localizeModeShort(zhName: string, lang: Lang): string {
  const parts = zhName.trim().split(/\s+/);
  const quality = parts.length > 1 ? parts.slice(1).join(' ') : zhName;
  if (lang === 'zh') return quality;
  return MODE_TERMS_EN[quality] ?? quality;
}

export function localizeModeCompact(zhName: string, lang: Lang): string {
  const parts = zhName.trim().split(/\s+/);
  const quality = parts.length > 1 ? parts.slice(1).join(' ') : zhName;
  if (lang === 'zh') return quality;
  return MODE_TERMS_EN_COMPACT[quality] ?? MODE_TERMS_EN[quality] ?? quality;
}
