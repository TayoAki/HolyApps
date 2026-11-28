import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { api } from '@/src/api/client';
import type { AuthResponse } from '@/src/api/contract';
import { config } from '@/src/config';
import { currentLocale } from '@/src/i18n';
import { completeSignIn } from '@/src/services/account';

/**
 * ACT-02: Sign in with Apple (native sheet with a hashed nonce) and Google (native sheet),
 * each verified on our server against the provider's published keys.
 */
export class SignInCancelled extends Error {}
export class SignInUnavailable extends Error {}

export async function appleAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

export async function signInWithApple(): Promise<AuthResponse> {
  if (!(await appleAvailable())) throw new SignInUnavailable('apple');
  const rawNonce = Crypto.randomUUID() + Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let cred: AppleAuthentication.AppleAuthenticationCredential;
  try {
    cred = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new SignInCancelled('apple');
    throw e;
  }
  if (!cred.identityToken) throw new Error('no token');
  const fullName = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ') || null;
  return completeSignIn(await api.apple(cred.identityToken, rawNonce, fullName, currentLocale()));
}

export function googleConfigured(): boolean {
  return Platform.OS !== 'web' && !!config.googleWebClientId;
}

export async function signInWithGoogle(): Promise<AuthResponse> {
  if (!googleConfigured()) throw new SignInUnavailable('google');
  // Loaded lazily: the native module only exists in a development or store build.
  const { GoogleSignin, statusCodes } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: config.googleWebClientId, ...(config.googleIosClientId ? { iosClientId: config.googleIosClientId } : {}) });
  try {
    await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (res.type === 'cancelled') throw new SignInCancelled('google');
    const idToken = res.data.idToken;
    if (!idToken) throw new Error('no token');
    return completeSignIn(await api.google(idToken, currentLocale()));
  } catch (e) {
    if (e instanceof SignInCancelled) throw e;
    if ((e as { code?: string }).code === statusCodes.SIGN_IN_CANCELLED) throw new SignInCancelled('google');
    throw e;
  }
}
