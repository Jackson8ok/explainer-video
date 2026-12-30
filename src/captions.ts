import type { Word } from "./schema";

export type CaptionChunk = {
  words: Word[];
  fromMs: number;
  toMs: number;
  text: string;
};

const PUNCT_END = /[，。！？；：、,.!?;:…]$/;

/**
 * 把词级时间戳切成一条条字幕：
 * 遇标点或累计字数达到 maxChars 就断句。
 */
export function buildChunks(words: Word[], maxChars = 15): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  let cur: Word[] = [];
  let len = 0;

  const flush = () => {
    if (!cur.length) return;
    chunks.push({
      words: cur,
      fromMs: cur[0].startMs,
      toMs: cur[cur.length - 1].endMs,
      text: cur.map((w) => w.text).join(""),
    });
    cur = [];
    len = 0;
  };

  for (const w of words) {
    cur.push(w);
    len += w.text.length;
    if (PUNCT_END.test(w.text) || len >= maxChars) flush();
  }
  flush();
  return chunks;
}

/** 给定毫秒，找当前该显示的字幕条（结尾多停留 holdMs 毫秒） */
export function chunkAt(
  chunks: CaptionChunk[],
  ms: number,
  holdMs = 320
): CaptionChunk | null {
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const next = chunks[i + 1];
    const end = next ? Math.min(c.toMs + holdMs, next.fromMs) : c.toMs + holdMs;
    if (ms >= c.fromMs - 80 && ms < end) return c;
  }
  return null;
}

/**
 * 降级方案：没有 words.json 时，用场景旁白文本按标点断句，
 * 在场景时长内均匀分配时间。
 */
export function fallbackChunks(
  scenes: { start: number; dur: number; narration: string }[],
  maxChars = 15
): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const s of scenes) {
    const text = (s.narration || "").trim();
    if (!text) continue;
    const parts: string[] = [];
    let buf = "";
    for (const ch of text) {
      buf += ch;
      if (PUNCT_END.test(ch) || buf.length >= maxChars) {
        parts.push(buf);
        buf = "";
      }
    }
    if (buf) parts.push(buf);
    if (!parts.length) continue;
    const total = [...parts].reduce((n, p) => n + p.length, 0);
    let cursor = s.start * 1000;
    for (const p of parts) {
      const dur = (s.dur * 1000 * p.length) / total;
      out.push({
        words: [{ text: p, startMs: cursor, endMs: cursor + dur }],
        fromMs: cursor,
        toMs: cursor + dur,
        text: p,
      });
      cursor += dur;
    }
  }
  return out;
}
