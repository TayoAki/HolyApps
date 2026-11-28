/**
 * Incremental parser for server-sent events (PRV-01's preview stream). Feed it text chunks as
 * they arrive; it returns the `data:` payload of every complete event. Pure, so it is tested.
 */
export class SseParser {
  private buf = '';

  push(chunk: string): string[] {
    this.buf += chunk.replace(/\r\n/g, '\n');
    const out: string[] = [];
    let idx: number;
    while ((idx = this.buf.indexOf('\n\n')) >= 0) {
      const block = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx + 2);
      const data = block
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).replace(/^ /, ''))
        .join('\n');
      if (data) out.push(data);
    }
    return out;
  }

  /** Whatever is left when the stream ends without a final blank line. */
  flush(): string[] {
    const rest = this.buf;
    this.buf = '';
    return rest.trim() ? this.push(`${rest}\n\n`) : [];
  }
}
