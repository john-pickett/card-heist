import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ShownPerkCallout } from '../hooks/usePerkCallout';
import theme from '../theme';

interface Props {
  callout: ShownPerkCallout | null;
  onDismiss: () => void;
}

const SLIDE_MS = 220;

// A banner over the top of the table that slides in when a perk goes to work, then leaves on its own or on a tap
export function PerkCallout({ callout, onDismiss }: Props) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!callout) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: SLIDE_MS, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: SLIDE_MS, useNativeDriver: true }).start(({ finished }) => {
        if (finished) onDismiss();
      });
    }, callout.durationMs);
    return () => clearTimeout(timer);
  }, [callout?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!callout) return null;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });

  return (
    <Animated.View style={[styles.wrap, { opacity: anim, transform: [{ translateY }] }]} pointerEvents="box-none">
      <TouchableOpacity activeOpacity={0.9} onPress={onDismiss} style={styles.box} accessibilityRole="alert">
        <Text style={styles.heading}>{callout.heading.toUpperCase()}</Text>
        {callout.lines.map(l => (
          <View key={l.id} style={styles.row}>
            <Text style={styles.icon}>{l.icon}</Text>
            <Text style={styles.text}>
              <Text style={styles.title}>{l.title}</Text>
              {'  '}
              {l.text}
            </Text>
          </View>
        ))}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: theme.spacing.sm,
    left: theme.spacing.md,
    right: theme.spacing.md,
    zIndex: 50,
    elevation: 50,
  },
  box: {
    backgroundColor: theme.colors.bgDeep,
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thin,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.ten,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.six,
    shadowColor: theme.colors.gold,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  heading: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  icon: {
    fontSize: theme.fontSizes.lg,
  },
  text: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.m,
  },
  title: {
    color: theme.colors.gold,
    fontWeight: theme.fontWeights.bold,
  },
});
