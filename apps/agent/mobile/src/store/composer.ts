import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { api, friendlyError } from '@/src/api/client';
import type { FileKind, Mode } from '@/src/api/contract';
import { config } from '@/src/config';
import { t } from '@/src/i18n';
import { getSettings } from '@/src/store/settings';

/**
 * The Home composer (ASK-01, ASK-02): the prompt, attachment chips that upload immediately,
 * links, the mode, and a template picked from ASK-05. The prompt is saved on every keystroke.
 */
export type Attachment = {
  localId: string;
  uri: string;
  name: string;
  mime: string;
  size: number | null;
  kind: FileKind | 'link';
  previewUri: string | null;
  status: 'uploading' | 'done' | 'error';
  progress: number;
  fileId?: string;
  error?: string;
};

type ComposerState = {
  prompt: string;
  attachments: Attachment[];
  links: string[];
  templateId: string | null;
  templateTitle: string | null;
  useSample: boolean;
  mode: Mode;
  setPrompt: (p: string) => void;
  setMode: (m: Mode) => void;
  addFile: (f: { uri: string; name: string; mime: string; size: number | null; kind: FileKind }) => void;
  retry: (localId: string) => void;
  remove: (localId: string) => void;
  addLink: (url: string) => boolean;
  removeLink: (url: string) => void;
  useTemplate: (tpl: { id: string; title: string; prompt: string }, sample?: boolean) => void;
  clearTemplate: () => void;
  reset: () => void;
  ready: () => boolean;
};

export function kindOf(name: string, mime: string): FileKind {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  if (mime.startsWith('image/')) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'pptx') return 'pptx';
  if (ext === 'csv') return 'csv';
  if (ext === 'md') return 'md';
  if (ext === 'txt') return 'txt';
  return 'upload';
}

export const useComposer = create<ComposerState>((set, get) => {
  const upload = async (a: Attachment) => {
    try {
      const res = await api.upload({ uri: a.uri, name: a.name, mime: a.mime }, (p) => set((s) => ({ attachments: s.attachments.map((x) => (x.localId === a.localId ? { ...x, progress: p } : x)) })));
      set((s) => ({ attachments: s.attachments.map((x) => (x.localId === a.localId ? { ...x, status: 'done', progress: 1, fileId: res.fileId, name: res.name, size: res.size, kind: res.kind } : x)) }));
    } catch (e) {
      set((s) => ({ attachments: s.attachments.map((x) => (x.localId === a.localId ? { ...x, status: 'error', error: friendlyError(e) } : x)) }));
    }
  };
  return {
    prompt: getSettings().draft,
    attachments: [],
    links: [],
    templateId: null,
    templateTitle: null,
    useSample: false,
    mode: getSettings().mode,
    setPrompt: (prompt) => {
      set({ prompt });
      getSettings().set({ draft: prompt });
    },
    setMode: (mode) => {
      set({ mode });
      getSettings().set({ mode });
    },
    addFile: (f) => {
      if (get().attachments.length >= config.maxFiles) throw new Error(t('attach.tooMany'));
      const a: Attachment = { localId: Crypto.randomUUID(), uri: f.uri, name: f.name, mime: f.mime, size: f.size, kind: f.kind, previewUri: f.kind === 'image' ? f.uri : null, status: 'uploading', progress: 0 };
      set((s) => ({ attachments: [...s.attachments, a] }));
      void upload(a);
    },
    retry: (localId) => {
      const a = get().attachments.find((x) => x.localId === localId);
      if (!a) return;
      set((s) => ({ attachments: s.attachments.map((x) => (x.localId === localId ? { ...x, status: 'uploading', progress: 0, error: undefined } : x)) }));
      void upload(a);
    },
    remove: (localId) => set((s) => ({ attachments: s.attachments.filter((x) => x.localId !== localId) })),
    addLink: (url) => {
      const u = url.trim();
      try {
        const parsed = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`);
        if (!/\./.test(parsed.hostname)) return false;
        set((s) => ({ links: s.links.includes(parsed.href) ? s.links : [...s.links, parsed.href] }));
        return true;
      } catch {
        return false;
      }
    },
    removeLink: (url) => set((s) => ({ links: s.links.filter((l) => l !== url) })),
    useTemplate: (tpl, sample = false) => {
      set({ templateId: tpl.id, templateTitle: tpl.title, useSample: sample, prompt: tpl.prompt });
      getSettings().set({ draft: tpl.prompt });
    },
    clearTemplate: () => set({ templateId: null, templateTitle: null, useSample: false }),
    reset: () => {
      set({ prompt: '', attachments: [], links: [], templateId: null, templateTitle: null, useSample: false });
      getSettings().set({ draft: '' });
    },
    ready: () => {
      const s = get();
      return (!!s.prompt.trim() || s.attachments.length > 0 || s.links.length > 0 || s.useSample) && !s.attachments.some((a) => a.status === 'uploading');
    },
  };
});
