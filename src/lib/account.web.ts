// The web build is only for development; signing in and cloud saves are phone-only
export type Provider = 'apple' | 'google';
export type SignInResult = 'ok' | 'cancelled' | 'failed';
export interface Account {
  provider: Provider | null;
}

export function providers(): Provider[] {
  return [];
}
export async function signInWithApple(): Promise<SignInResult> {
  return 'failed';
}
export async function signInWithGoogle(): Promise<SignInResult> {
  return 'failed';
}
export async function signOut(): Promise<void> {}
export async function deleteAccount(): Promise<boolean> {
  return false;
}
export function useAccount(): Account | null {
  return null;
}
