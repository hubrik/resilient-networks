// Moves data from one phone's screen to another's camera as a loop of QR
// codes, so a new phone can be set up with no connection at all.
import { sha256Hex } from './crypto.ts';

const SIZE = 600;
export function toFrames(text: string): string[] {
  const id = sha256Hex(text).slice(0, 8);
  const n = Math.max(1, Math.ceil(text.length / SIZE));
  return Array.from({ length: n }, (_, i) => `RNT1:${id}:${i}:${n}:${text.slice(i * SIZE, (i + 1) * SIZE)}`);
}

export class FrameReader {
  private id = '';
  private parts = new Map<number, string>();
  total = 0;
  get received() {
    return this.parts.size;
  }
  /** Returns the whole text once every frame has been seen. */
  add(frame: string): string | null {
    const m = /^RNT1:([0-9a-f]{8}):(\d+):(\d+):([\s\S]*)$/.exec(frame);
    if (!m) return null;
    const [, id, i, n, data] = m;
    if (id !== this.id) {
      this.id = id;
      this.parts.clear();
    }
    this.total = Number(n);
    if (this.total > 2000 || Number(i) >= this.total) return null;
    this.parts.set(Number(i), data);
    if (this.parts.size < this.total) return null;
    const text = Array.from({ length: this.total }, (_, k) => this.parts.get(k)).join('');
    return sha256Hex(text).slice(0, 8) === id ? text : null;
  }
}
