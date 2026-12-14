import { useEffect, useState } from 'react';
import { readImage } from './business';

/** A small picture for each project (an uploaded image, or a website's icon). Kept on this device. */
export type ProjectPic = { image?: string; website?: string };
const KEY = 'plinthwise.projectpics.v1';
const EVENT = 'plinthwise-projectpics';

function readAll(): Record<string, ProjectPic> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function writeAll(all: Record<string, ProjectPic>): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(all)); window.dispatchEvent(new Event(EVENT)); return true; } catch { return false; }
}

/** The address of a website's own icon, from what the user typed (e.g. "abc.com" or a full link). */
export function websiteIcon(site: string): string | undefined {
  const raw = site.trim();
  if (!raw) return undefined;
  try {
    const host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname;
    if (!host.includes('.')) return undefined;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
  } catch { return undefined; }
}

export function picSrc(p?: ProjectPic) { return p?.image || (p?.website ? websiteIcon(p.website) : undefined); }

export function setProjectPic(id: string, pic: ProjectPic | null) {
  const all = readAll();
  if (!pic || (!pic.image && !pic.website)) delete all[id]; else all[id] = pic;
  return writeAll(all);
}

export async function uploadProjectPic(id: string, file: File) {
  const image = await readImage(file, 128, 128);
  return setProjectPic(id, { image });
}

export function useProjectPics() {
  const [all, setAll] = useState(readAll);
  useEffect(() => {
    const on = () => setAll(readAll());
    window.addEventListener(EVENT, on); window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, []);
  return all;
}
