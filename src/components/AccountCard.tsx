import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  deleteAccount,
  providers,
  signInWithApple,
  signInWithGoogle,
  signOut,
  SignInResult,
  useAccount,
} from '../lib/account';
import { chooseSave } from '../lib/cloud';
import { useCloudStore } from '../store/cloudStore';
import theme from '../theme';
import { SaveSummary, SyncState } from '../types/cloud';

const SYNC_TEXT: Record<SyncState, string> = {
  off: 'Not backed up yet',
  syncing: 'Saving…',
  synced: 'Backed up',
  error: "Couldn't reach the cloud. It will try again.",
  choose: 'Waiting for you to pick a save',
  'update-app': 'Your save is from a newer version. Update Card Heist to sync.',
};

const BUTTON_HEIGHT = 44;

function SaveOption({ title, save, confirming, disabled, onPress }: {
  title: string;
  save: SaveSummary;
  confirming: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.option, confirming && styles.optionConfirming]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      <Text style={styles.optionTitle}>{title}</Text>
      <Text style={styles.text}>
        Notoriety {save.level} · {save.heists.toLocaleString()} heists · {save.gold.toLocaleString()} gold
      </Text>
      {save.savedAt > 0 && <Text style={styles.text}>Last played {new Date(save.savedAt).toLocaleDateString()}</Text>}
      <Text style={styles.optionAction}>
        {confirming ? 'Tap again to keep this one. The other is gone for good.' : 'Keep this one'}
      </Text>
    </TouchableOpacity>
  );
}

// Optional sign-in that carries the save to a new phone. Renders nothing in builds without sign-in
export function AccountCard() {
  const account = useAccount();
  const syncState = useCloudStore(s => s.syncState);
  const choice = useCloudStore(s => s.choice);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'phone' | 'cloud' | 'delete' | null>(null);
  const available = providers();
  if (available.length === 0) return null;

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setConfirming(null);
    try {
      await action();
    } catch {
      setMessage("That didn't go through. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  const signIn = (provider: () => Promise<SignInResult>) =>
    run(async () => {
      if ((await provider()) === 'failed') setMessage("That didn't go through. Try again in a minute.");
    });

  const keep = (save: 'phone' | 'cloud') => {
    if (confirming !== save) return setConfirming(save);
    void run(() => chooseSave(save));
  };

  const remove = () => {
    if (confirming !== 'delete') return setConfirming('delete');
    void run(async () => {
      setMessage(
        (await deleteAccount())
          ? 'Account deleted. Your progress is still on this phone.'
          : "Couldn't delete the account. Try again in a minute.",
      );
    });
  };

  if (!account) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Back Up Your Progress</Text>
        <Text style={styles.text}>
          Sign in and your gold, crew, Obols and Hideout follow you to a new phone. No password needed.
        </Text>
        {message && <Text style={styles.message}>{message}</Text>}
        <View style={[styles.buttons, busy && styles.busy]} pointerEvents={busy ? 'none' : 'auto'}>
          {available.includes('apple') && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={theme.radii.md}
              style={styles.apple}
              onPress={() => signIn(signInWithApple)}
            />
          )}
          {available.includes('google') && (
            <TouchableOpacity style={styles.google} onPress={() => signIn(signInWithGoogle)} activeOpacity={0.85}>
              <Text style={styles.googleText}>Sign in with Google</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{choice ? 'Two Saves, One Account' : 'Cloud Save'}</Text>
      {choice ? (
        <>
          <Text style={styles.text}>
            This phone and your account each have their own game. Pick the one to keep. Nothing is backed up until you do.
          </Text>
          <SaveOption
            title="On this phone"
            save={choice.phone}
            confirming={confirming === 'phone'}
            disabled={busy}
            onPress={() => keep('phone')}
          />
          <SaveOption
            title="In your account"
            save={choice.cloud}
            confirming={confirming === 'cloud'}
            disabled={busy}
            onPress={() => keep('cloud')}
          />
        </>
      ) : (
        <Text style={styles.text}>
          {account.provider ? `Signed in with ${account.provider === 'google' ? 'Google' : 'Apple'} · ` : ''}
          {SYNC_TEXT[syncState]}
        </Text>
      )}
      {message && <Text style={styles.message}>{message}</Text>}
      <View style={styles.links}>
        <TouchableOpacity onPress={() => run(signOut)} disabled={busy} hitSlop={theme.spacing.sm}>
          <Text style={styles.link}>Sign out</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={remove} disabled={busy} hitSlop={theme.spacing.sm}>
          <Text style={[styles.link, confirming === 'delete' && styles.danger]}>
            {confirming === 'delete' ? 'Tap again to delete your account' : 'Delete account'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.lg,
    gap: theme.spacing.ten,
    marginBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  text: {
    color: theme.colors.text72,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
  message: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  buttons: { gap: theme.spacing.sm },
  busy: { opacity: 0.5 },
  apple: { height: BUTTON_HEIGHT, width: '100%' },
  google: {
    height: BUTTON_HEIGHT,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardFace,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  option: {
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  optionConfirming: { borderColor: theme.colors.gold },
  optionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  optionAction: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  link: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.md,
    textDecorationLine: 'underline',
  },
  danger: { color: theme.colors.dangerMuted },
});
