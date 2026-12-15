import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { track } from './analytics';
import { forgetCloud, pauseCloud, syncNow } from './cloud';
import { apiConfigured, apiRequest } from './fiveamApi';
import { supabase } from './supabase';

export type Provider = 'apple' | 'google';
export type SignInResult = 'ok' | 'cancelled' | 'failed';
export interface Account {
  provider: Provider | null;
}

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
// The iOS build only includes Google's URL scheme when this is set (app.config.ts); signing in crashes without it
const googleIosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;

type GoogleModule = typeof import('@react-native-google-signin/google-signin');
let google: Promise<GoogleModule> | null = null;
// Loaded on first use: the package throws on import in builds without its native module
function loadGoogle(): Promise<GoogleModule> {
  google ??= import('@react-native-google-signin/google-signin').then(m => {
    m.GoogleSignin.configure({ webClientId: googleWebClientId, iosClientId: googleIosClientId });
    return m;
  });
  return google;
}

// Which sign-in buttons this build can show
export function providers(): Provider[] {
  if (!supabase || !apiConfigured()) return [];
  const hasGoogle = !!googleWebClientId && (Platform.OS === 'android' || (!!googleIosClientId && !!googleIosUrlScheme));
  return [...(Platform.OS === 'ios' ? (['apple'] as const) : []), ...(hasGoogle ? (['google'] as const) : [])];
}

async function finish(provider: Provider, token: string | null | undefined): Promise<SignInResult> {
  if (!supabase || !token) return 'failed';
  const { error } = await supabase.auth.signInWithIdToken({ provider, token });
  if (error) {
    if (__DEV__) console.warn('[account]', error.message);
    track('account_failed', { provider });
    return 'failed';
  }
  track('account_linked', { provider });
  await syncNow();
  return 'ok';
}

export async function signInWithApple(): Promise<SignInResult> {
  try {
    // No name or email requested: the account only exists to carry the save
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    return await finish('apple', credential.identityToken);
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'cancelled';
    track('account_failed', { provider: 'apple' });
    return 'failed';
  }
}

export async function signInWithGoogle(): Promise<SignInResult> {
  let g: GoogleModule;
  try {
    g = await loadGoogle();
  } catch {
    google = null;
    track('account_failed', { provider: 'google' });
    return 'failed';
  }
  try {
    if (Platform.OS === 'android') await g.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await g.GoogleSignin.signIn();
    if (!g.isSuccessResponse(response)) return 'cancelled';
    return await finish('google', response.data.idToken);
  } catch (e) {
    if (g.isErrorWithCode(e) && e.code === g.statusCodes.IN_PROGRESS) return 'cancelled';
    track('account_failed', { provider: 'google' });
    return 'failed';
  }
}

// The save stays on this phone; it just stops backing up
export async function signOut(): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  // This device only: the default would sign the player's other phones out too
  await supabase.auth.signOut({ scope: 'local' });
  void forgetCloud();
  if (data.session?.user.app_metadata.provider === 'google') {
    await loadGoogle()
      .then(g => g.GoogleSignin.signOut())
      .catch(() => {});
  }
}

// Deletes the cloud save and the account (App Store guideline 5.1.1(v)); this phone's copy stays
export async function deleteAccount(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  // No sync may run while the account goes, or it could put the save back
  pauseCloud(true);
  try {
    await forgetCloud();
    const res = await apiRequest('/v1/account', data.session.access_token, { method: 'DELETE' });
    if (res.status !== 204) return false;
    track('account_deleted');
    await signOut();
    return true;
  } catch {
    return false;
  } finally {
    pauseCloud(false);
  }
}

export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    if (!supabase) return;
    const toAccount = (provider: unknown): Account => ({
      provider: provider === 'apple' || provider === 'google' ? provider : null,
    });
    void supabase.auth.getSession().then(({ data }) => {
      setAccount(data.session ? toAccount(data.session.user.app_metadata.provider) : null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccount(session ? toAccount(session.user.app_metadata.provider) : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return account;
}
