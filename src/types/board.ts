export type CardColorId =
  'blue' | 'violet' | 'orange' | 'yellow' | 'green' | 'cyan' | 'red' | 'lime' | 'pink' | 'gray';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface BoardBackground {
  kind: 'dots' | 'grid' | 'plain' | 'noise';
  bg: string;
  accent: string;
  step: number;
  opacity: number;
}

export interface CardBase {
  id: string;
  type: 'text' | 'checklist' | 'media' | 'file';
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  color: CardColorId;
  tinted?: boolean;
  fill: 'soft' | 'solid';
  opacity: number;
  radius: number;
  collapsed: boolean;
  collapsedH: number;
  pinned: boolean;
  locked: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TextCardData extends CardBase {
  type: 'text';
  free?: boolean;
  graphNode?: boolean;
  captions?: Record<string, string>;
  links?: Record<string,string>;
  title: string;
  text: string;
  fontFamily: 'inter' | 'manrope' | 'mono' | 'serif' | 'display' | 'roboto' | 'lora' | 'oswald' | 'nunito' | 'rubik' | 'caveat';
  textColor?: string;
  italic?: boolean;
  underline?: boolean;
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700;
  textAlign: 'left' | 'center' | 'right';
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistCardData extends CardBase {
  type: 'checklist';
  title: string;
  items: ChecklistItem[];
}

export interface MediaCardData extends CardBase {
  type: 'media';
  kind: 'image' | 'video';
  blobId: string;
  name: string;
  mime: string;
  naturalW: number;
  naturalH: number;
  duration?: number;
  fit: 'contain' | 'cover';
  caption: string;
}

export interface FileCardData extends CardBase {
  type: 'file';
  blobId: string;
  name: string;
  size: number;
  mime: string;
}

export type Card = TextCardData | ChecklistCardData | MediaCardData | FileCardData;

export interface Stroke {
  id: string;
  tool: 'marker' | 'pen' | 'pencil';
  color: string;
  width: number;
  opacity: number;
  density: number;
  points: number[];
  createdAt: number;
}

export interface Line {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  opacity: number;
  arrow: boolean;
  fromCardId?: string;
  toCardId?: string;
  createdAt: number;
}

export interface Board {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  camera: Camera;
  background: BoardBackground;
  cards: Card[];
  strokes: Stroke[];
  lines: Line[];
  isFavorite: boolean;
  previewDataUrl?: string;
}

export interface Publication {
  id: string;
  sourceBoardId?: string;
  isMine: boolean;
  title: string;
  description: string;
  tags: string[];
  authorName: string;
  authorAvatar: string;
  publishedAt: number;
  updatedAt: number;
  snapshot: Omit<Board, 'id' | 'isFavorite' | 'previewDataUrl'>;
  previewDataUrl: string;
  liked: boolean;
  savesCount: number;
  commentsCount: number;
}

export interface Comment {
  id: string;
  publicationId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAt: number;
  isMine: boolean;
}

export interface Profile {
  name: string;
  avatarEmoji: string;
  createdAt: number;
}
