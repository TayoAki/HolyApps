import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { ApiError, api, friendlyError } from '@/src/api/client';
import type { Aspect, ComposerMode, DurationS, PreflightResponse, QuoteResponse, Tier } from '@/src/api/contract';
import { TIER_LABEL } from '@/src/lib/format';
import { needsConfirm, renderButton, type PricedButton } from '@/src/lib/price';
import { applyBalance, trackRender, useSession } from '@/src/store/session';
import { space, useTheme } from '@/src/theme';
import { Badge, Button, Divider, Icon, Row, Sheet, Text, toast } from '@/src/ui';

export type RenderSettings = { tier: Tier; durationS: DurationS; aspect: Aspect; audio: boolean };
export type RenderTarget = {
  prompt: string;
  motionPrompt?: string;
  mode: ComposerMode;
  ideaId?: string;
  previewId?: string;
  sourceAssetId?: string;
  parentRenderId?: string;
  templateId?: string;
};

/**
 * CRE-06 + PRV-04: the priced button and everything behind it.
 * Quote (live, re-quoted when settings change) → big-spend confirm → preflight (reroute or
 * decline sheets, "No seconds used") → render → the render screen.
 */
export function useRenderFlow(settings: RenderSettings, opts: { verb?: string; onEditPrompt?: (prompt?: string) => void; enabled?: boolean } = {}) {
  const offline = useSession((s) => s.offline);
  const balance = useSession((s) => s.me?.balance ?? null);
  const freePerDay = useSession((s) => s.me?.catalog.free.secondsPerDay);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [preflight, setPreflight] = useState<PreflightResponse | null>(null);
  const [confirmText, setConfirmText] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState<PreflightResponse | 'loading' | null>(null);
  const pending = useRef<RenderTarget | null>(null);
  const enabled = opts.enabled ?? true;

  const requote = useCallback(async () => {
    try {
      const q = await api.quote({ kind: 'render', tier: settings.tier, durationS: settings.durationS, aspect: settings.aspect, audio: settings.audio });
      setQuote(q);
      return q;
    } catch {
      setQuote(null);
      return null;
    }
  }, [settings.tier, settings.durationS, settings.aspect, settings.audio]);

  const secondsNow = balance?.seconds;
  useEffect(() => {
    if (!enabled) return;
    setQuote(null);
    void requote();
  }, [requote, enabled, secondsNow]);

  const button: PricedButton = renderButton({ quote, tier: settings.tier, durationS: settings.durationS, offline, balance, ...(freePerDay !== undefined ? { freePerDay } : {}), ...(opts.verb ? { label: opts.verb } : {}) });

  const startRender = async (t: RenderTarget, q: QuoteResponse) => {
    const res = await api.render({
      quoteId: q.quoteId,
      ...(t.ideaId ? { ideaId: t.ideaId } : {}),
      ...(t.previewId ? { previewId: t.previewId } : {}),
      ...(t.sourceAssetId ? { sourceAssetId: t.sourceAssetId } : {}),
      ...(t.parentRenderId ? { parentRenderId: t.parentRenderId } : {}),
      ...(t.templateId ? { templateId: t.templateId } : {}),
      prompt: t.prompt,
      ...(t.motionPrompt ? { motionPrompt: t.motionPrompt } : {}),
      tier: settings.tier,
      durationS: settings.durationS,
      aspect: settings.aspect,
      audio: settings.audio,
    });
    applyBalance(res.balance);
    trackRender(res.renderId, t.prompt);
    router.push(`/render/${res.renderId}`);
  };

  /** After the confirm: preflight, then render (or a sheet that explains why not). */
  const checkAndGo = async (t: RenderTarget, q: QuoteResponse, retried = false): Promise<void> => {
    try {
      const pf = await api.preflight({
        quoteId: q.quoteId,
        prompt: t.prompt,
        ...(t.motionPrompt ? { motionPrompt: t.motionPrompt } : {}),
        referenceAssetIds: [],
        ...(t.sourceAssetId ? { sourceAssetId: t.sourceAssetId } : {}),
        ...(t.previewId ? { previewId: t.previewId } : {}),
        ...(t.parentRenderId ? { parentRenderId: t.parentRenderId } : {}),
        mode: t.mode,
      });
      if (pf.decision !== 'allow') {
        pending.current = t;
        setPreflight(pf);
        return;
      }
      await startRender(t, q);
    } catch (e) {
      // Prices changed while the screen was open: re-quote silently and try once more.
      if (!retried && e instanceof ApiError && (e.code === 'quote_expired' || e.code === 'quote_mismatch' || e.code === 'not_found')) {
        const fresh = await requote();
        if (fresh?.enough && !fresh.locked) return checkAndGo(t, fresh, true);
      }
      if (e instanceof ApiError && e.code === 'not_enough') router.push(`/topup?need=${e.extra.shortBy?.seconds ?? ''}`);
      else if (e instanceof ApiError && e.code === 'on_hold') router.push('/hold');
      else toast(friendlyError(e));
    }
  };

  const press = async (t: RenderTarget) => {
    if (button.action === 'topup') return router.push(`/topup?need=${quote?.shortBy ?? ''}&seconds=${quote?.seconds ?? ''}`);
    if (button.action === 'paywall') return router.push(`/paywall?reason=${encodeURIComponent(quote?.locked?.message ?? '')}`);
    if (button.action !== 'go' || !quote) return;
    const c = needsConfirm(quote);
    if (c) {
      pending.current = t;
      setConfirmText(c);
      return;
    }
    setBusy(true);
    await checkAndGo(t, quote);
    setBusy(false);
  };

  const openBreakdown = async (t: RenderTarget) => {
    if (!quote) return;
    setBreakdown('loading');
    try {
      setBreakdown(
        await api.preflight({
          quoteId: quote.quoteId,
          prompt: t.prompt,
          ...(t.motionPrompt ? { motionPrompt: t.motionPrompt } : {}),
          referenceAssetIds: [],
          ...(t.sourceAssetId ? { sourceAssetId: t.sourceAssetId } : {}),
          ...(t.previewId ? { previewId: t.previewId } : {}),
          ...(t.parentRenderId ? { parentRenderId: t.parentRenderId } : {}),
          mode: t.mode,
        }),
      );
    } catch (e) {
      setBreakdown(null);
      toast(friendlyError(e));
    }
  };

  const sheets = (
    <>
      <ConfirmSheet
        text={confirmText}
        onClose={() => setConfirmText(null)}
        onGo={async () => {
          setConfirmText(null);
          if (pending.current && quote) {
            setBusy(true);
            await checkAndGo(pending.current, quote);
            setBusy(false);
          }
        }}
      />
      <PreflightSheet
        result={preflight}
        onClose={() => setPreflight(null)}
        onContinue={async () => {
          setPreflight(null);
          if (pending.current && quote) {
            setBusy(true);
            try {
              await startRender(pending.current, quote);
            } catch (e) {
              toast(friendlyError(e));
            }
            setBusy(false);
          }
        }}
        onEdit={(prompt) => {
          setPreflight(null);
          opts.onEditPrompt?.(prompt);
        }}
      />
      <BreakdownSheet result={breakdown} quote={quote} settings={settings} onClose={() => setBreakdown(null)} />
    </>
  );

  return { quote, button, busy, press, requote, openBreakdown, sheets };
}

function ConfirmSheet({ text, onClose, onGo }: { text: string | null; onClose: () => void; onGo: () => void }) {
  return (
    <Sheet visible={!!text} onClose={onClose} title="A bigger one">
      <Text>{text}</Text>
      <Text variant="caption">If it fails, every second comes back. If it misses, you can ask for them back.</Text>
      <Button title="Make it" onPress={onGo} />
      <Button title="Not now" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

/** PRV-04 reroute and SAFE-02 decline: the reason in one sentence, before any seconds move. */
function PreflightSheet({ result, onClose, onContinue, onEdit }: { result: PreflightResponse | null; onClose: () => void; onContinue: () => void; onEdit: (prompt?: string) => void }) {
  const { colors } = useTheme();
  if (!result) return null;
  const decline = result.decision === 'decline';
  return (
    <Sheet visible onClose={onClose} title={decline ? "We can't make this one" : 'Same price, a different model'} testID="preflight-sheet">
      {result.reasons.map((r) => (
        <Text key={r.code}>{r.message}</Text>
      ))}
      {decline ? (
        <Row gap={space.sm}>
          <Icon name="checkCircle" size={16} color={colors.free} />
          <Text variant="bodyStrong" color={colors.free}>
            No seconds used.
          </Text>
        </Row>
      ) : null}
      {decline && result.suggestions.length ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label">Try instead</Text>
          {result.suggestions.map((s) => (
            <Button key={s.label} title={s.label} variant="secondary" onPress={() => onEdit(s.prompt)} />
          ))}
        </View>
      ) : null}
      {decline ? <Button title="Edit prompt" variant="ink" onPress={() => onEdit()} /> : <Button title="Continue" onPress={onContinue} testID="preflight-continue" />}
      <Button title="Cancel" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

/** CRE-06 step 3: tier, length, sound, the model, the exact prompt we send, and the promise. */
function BreakdownSheet({ result, quote, settings, onClose }: { result: PreflightResponse | 'loading' | null; quote: QuoteResponse | null; settings: RenderSettings; onClose: () => void }) {
  const { colors } = useTheme();
  if (!result) return null;
  const rows: [string, string][] = [
    ['Quality', `${TIER_LABEL[settings.tier]}${quote && quote.rate !== 1 ? ` (${quote.rate} seconds per second)` : ''}`],
    ['Length', `${settings.durationS} seconds`],
    ['Shape', settings.aspect],
    ['Sound', settings.audio ? 'On' : 'Off'],
  ];
  if (result !== 'loading') rows.push(['Model', result.model.name]);
  if (quote) {
    const from = (['free', 'plan', 'purchased'] as const).filter((b) => quote.uses[b] > 0).map((b) => `${quote.uses[b]} ${b === 'free' ? 'free today' : b === 'plan' ? 'from your plan' : 'bought'}`);
    rows.push(['Cost', `${quote.seconds} seconds${from.length ? ` · ${from.join(', ')}` : ''}`]);
  }
  return (
    <Sheet visible onClose={onClose} title="What this costs">
      {rows.map(([k, v]) => (
        <View key={k} style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text muted>{k}</Text>
            <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>
              {v}
            </Text>
          </Row>
          <Divider />
        </View>
      ))}
      <Text variant="label">Exact prompt we send</Text>
      <View style={{ backgroundColor: colors.surface2, borderRadius: 12, padding: space.md }}>
        <Text variant="caption" color={colors.ink} selectable>
          {result === 'loading' ? 'Checking…' : result.promptSent}
        </Text>
      </View>
      {result !== 'loading' && result.model.note ? <Badge label={result.model.note} tone="muted" /> : null}
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <Icon name="refund" size={16} color={colors.free} />
        <Text variant="caption" style={{ flex: 1 }}>
          Refunded automatically if it fails. If it misses, you can get the seconds back in one tap.
        </Text>
      </Row>
    </Sheet>
  );
}
