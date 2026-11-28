import type { UiLanguage } from '../contract.js';

/** Error copy shown to the user, in their interface language. */
const M = {
  badRequest: { en: 'Something in that request was not right. Please try again.', es: 'Algo en la solicitud no estaba bien. Inténtalo de nuevo.', 'pt-BR': 'Algo no pedido não estava certo. Tente de novo.' },
  noScenario: { en: "We couldn't find that situation. Update the app and try again.", es: 'No encontramos esa situación. Actualiza la app e inténtalo de nuevo.', 'pt-BR': 'Não encontramos essa situação. Atualize o app e tente de novo.' },
  notFound: { en: 'That conversation has ended. Start a new one.', es: 'Esa conversación terminó. Empieza una nueva.', 'pt-BR': 'Essa conversa terminou. Comece uma nova.' },
  sessionOver: { en: 'This conversation is over. See your recap or start a new one.', es: 'Esta conversación terminó. Mira tu resumen o empieza otra.', 'pt-BR': 'Esta conversa terminou. Veja seu resumo ou comece outra.' },
  modelUnavailable: { en: "Your partner can't answer right now. Try again, or type instead.", es: 'Tu compañero no puede responder ahora. Inténtalo de nuevo o escribe.', 'pt-BR': 'Seu parceiro não consegue responder agora. Tente de novo ou digite.' },
  audioUnreadable: { en: "We couldn't hear that recording. Please say it again.", es: 'No pudimos escuchar esa grabación. Dilo otra vez, por favor.', 'pt-BR': 'Não conseguimos ouvir essa gravação. Diga de novo, por favor.' },
  entitlement: { en: 'Start your free trial to keep practising.', es: 'Empieza tu prueba gratis para seguir practicando.', 'pt-BR': 'Comece seu teste grátis para continuar praticando.' },
  trialUsed: { en: "You've already had your free conversation on this account.", es: 'Ya tuviste tu conversación gratis en esta cuenta.', 'pt-BR': 'Você já teve sua conversa grátis nesta conta.' },
  dailyLimit: { en: "You've talked a lot today. Keep going in standard voice?", es: 'Hoy hablaste mucho. ¿Sigues con la voz estándar?', 'pt-BR': 'Você falou bastante hoje. Quer continuar com a voz padrão?' },
  rateLimited: { en: 'Too many requests. Wait a moment and try again.', es: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.', 'pt-BR': 'Pedidos demais. Espere um pouco e tente de novo.' },
  serverError: { en: 'Something went wrong on our side. Please try again.', es: 'Algo salió mal de nuestro lado. Inténtalo de nuevo.', 'pt-BR': 'Algo deu errado do nosso lado. Tente de novo.' },
  checkUnavailable: { en: "We couldn't check your subscription right now. Try again shortly.", es: 'No pudimos revisar tu suscripción ahora. Inténtalo en un momento.', 'pt-BR': 'Não conseguimos verificar sua assinatura agora. Tente daqui a pouco.' },
} as const;

export type MessageKey = keyof typeof M;

export function msg(ui: UiLanguage | undefined, key: MessageKey): string {
  return M[key][ui ?? 'en'] ?? M[key].en;
}

export function uiFromHeader(h: string | undefined): UiLanguage {
  const v = (h ?? '').toLowerCase();
  if (v.startsWith('pt')) return 'pt-BR';
  if (v.startsWith('es')) return 'es';
  return 'en';
}
