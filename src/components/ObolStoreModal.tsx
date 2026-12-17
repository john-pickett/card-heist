import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ObolPack, ObolPackId, PACKS_ON_SALE } from '../data/obolPacks';
import { useAccount } from '../lib/account';
import { buyPack, PurchaseResult, usePrices } from '../lib/purchases';
import { useObolStore } from '../store/obolStore';
import theme from '../theme';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../utils/secondChance';
import { AccountCard } from './AccountCard';
import { ObolCount } from './ObolCount';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const RESULT_TEXT: Record<PurchaseResult, string | null> = {
  bought: 'Counted, wrapped and yours. The Notary does not ask what they are for.',
  pending: 'The payment is still clearing. Your Obols will arrive on their own when it does.',
  cancelled: null,
  failed: "That didn't go through, and you weren't handed any Obols. Try again in a minute.",
};

// The Store tab
export function ObolStoreScreen() {
  const [buying, setBuying] = useState<ObolPackId | null>(null);
  return (
    <View style={styles.screen}>
      <ObolStore buying={buying} setBuying={setBuying} />
    </View>
  );
}

// Opens over whatever is on screen, so a Second Chance is still there when it closes
export function ObolStoreModal({ visible, onClose }: Props) {
  const [buying, setBuying] = useState<ObolPackId | null>(null);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!buying) onClose();
      }}
    >
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ObolStore buying={buying} setBuying={setBuying} onClose={onClose} />
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function ObolStore({ buying, setBuying, onClose }: {
  buying: ObolPackId | null;
  setBuying: (id: ObolPackId | null) => void;
  onClose?: () => void;
}) {
  const balance = useObolStore(s => s.balance);
  const account = useAccount();
  const { prices, loading } = usePrices();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => () => setBuying(null), []);

  const buy = async (pack: ObolPack) => {
    if (buying) return;
    setBuying(pack.id);
    setMessage(null);
    const result = await buyPack(pack, 'store');
    setBuying(null);
    setMessage(RESULT_TEXT[result]);
  };

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>OBOLS</Text>
        <Text style={styles.subtitle}>From the Notary's own drawer</Text>

        <View style={styles.balance}>
          <ObolCount count={balance} size="lg" />
        </View>

        <Text style={styles.intro}>
          Caught in the escape? {RETRY_OBOL_COST} Obols slip the cuffs and run it again. {BUYOUT_OBOL_COST} pay the
          ferryman and keep the whole haul. You also earn one or more with every Notoriety level.
        </Text>

        {PACKS_ON_SALE.map(pack => {
          const price = prices[pack.productId];
          const disabled = !price || buying !== null;
          return (
            <View key={pack.id} style={styles.pack}>
              <ObolCount count={pack.obols} />
              <View style={styles.packBody}>
                <Text style={styles.packName}>{pack.name}</Text>
                {pack.tag && <Text style={styles.packTag}>{pack.tag}</Text>}
              </View>
              <TouchableOpacity
                style={[styles.price, disabled && styles.priceDisabled]}
                onPress={() => buy(pack)}
                disabled={disabled}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`Buy ${pack.obols} Obols${price ? ` for ${price}` : ''}`}
              >
                <Text style={[styles.priceText, disabled && styles.priceTextDisabled]}>
                  {buying === pack.id ? '…' : price ?? (loading ? '…' : 'Unavailable')}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        {message && <Text style={styles.message}>{message}</Text>}

        {!account && (
          <View style={styles.backup}>
            <Text style={styles.backupNote}>
              Obols are kept with your save. Without a backup, deleting the app deletes them too.
            </Text>
            <AccountCard />
          </View>
        )}
      </ScrollView>

      {onClose && <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.closeBtn, buying !== null && styles.priceDisabled]}
          onPress={onClose}
          disabled={buying !== null}
          activeOpacity={0.85}
        >
          <Text style={styles.closeBtnText}>Done</Text>
        </TouchableOpacity>
      </View>}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.bgPrimary },
  scroll: { flex: 1 },
  content: {
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xl,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  balance: { alignItems: 'center', marginVertical: theme.spacing.xl },
  intro: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  pack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.goldDim,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  packBody: { flex: 1, marginHorizontal: theme.spacing.md },
  packName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  packTag: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.two,
  },
  price: {
    minWidth: 88,
    alignItems: 'center',
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.ten,
    paddingHorizontal: theme.spacing.md,
  },
  priceDisabled: { opacity: 0.5 },
  priceText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  priceTextDisabled: { fontWeight: theme.fontWeights.bold },
  message: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
    marginVertical: theme.spacing.sm,
  },
  backup: { marginTop: theme.spacing.lg, gap: theme.spacing.md },
  backupNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderSubtle,
  },
  closeBtn: {
    alignItems: 'center',
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.fourteen,
  },
  closeBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
});
