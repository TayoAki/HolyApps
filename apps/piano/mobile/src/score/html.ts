/**
 * The document the score renders in (WebView on iOS/Android, iframe on web). The sheet stays on
 * off-white "paper" in dark mode too (SONG-02); only the app chrome around it goes dark.
 */
export function scoreHtml(osmdSource: string, hostSource: string, opts: { paper?: string; minHeight?: number } = {}): string {
  const safe = (js: string) => js.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=4">
<style>
  html, body { margin: 0; padding: 0; background: ${opts.paper ?? '#FBF8F1'}; -webkit-tap-highlight-color: transparent; }
  body { font-family: -apple-system, system-ui, sans-serif; overscroll-behavior: contain; }
  #wrap { position: relative; padding: 4px 0 ${opts.minHeight ? 24 : 160}px; min-height: ${opts.minHeight ?? 100}px; }
  #osmd svg { display: block; }
  #cursor { position: absolute; display: none; width: 3px; border-radius: 2px; background: rgba(47,107,255,0.55); box-shadow: 0 0 0 4px rgba(47,107,255,0.12); transition: left 120ms ease-out, top 200ms ease-out; pointer-events: none; z-index: 2; }
  #loop .kl-band { position: absolute; background: rgba(255, 196, 61, 0.18); border-left: 2px solid rgba(214,150,0,0.7); border-right: 2px solid rgba(214,150,0,0.7); pointer-events: none; }
  .kl-expected { animation: klpulse 1.1s ease-in-out infinite; }
  @keyframes klpulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.45 } }
</style></head>
<body><div id="wrap"><div id="loop"></div><div id="osmd"></div><div id="cursor"></div></div>
<script>${safe(osmdSource)}</script>
<script>${safe(hostSource)}</script>
</body></html>`;
}
