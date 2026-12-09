import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View } from 'react-native';
import { getGear } from '../data/crewGear';
import { useHideoutStore } from '../store/hideoutStore';
import { CrewMember } from '../types/crew';
import theme from '../theme';

interface Props {
  member: CrewMember;
  style: StyleProp<ImageStyle>;
  // Marks crew who own Armory gear; only for fixed-size portraits
  showGear?: boolean;
}

export function CrewPortrait({ member, style, showGear = false }: Props) {
  const geared = useHideoutStore(s => s.ownedGear.some(id => getGear(id).crewId === member.id));
  const accent = member.locationId ? theme.locationAccents[member.locationId] : theme.colors.gold;
  const portrait = member.imageSource ? (
    <Image source={member.imageSource} style={style} resizeMode="cover" />
  ) : (
    <View style={[style as object, styles.placeholder, { borderColor: accent }]}>
      <Text style={[styles.initial, { color: accent }]}>{member.nickname.charAt(0)}</Text>
    </View>
  );
  if (!showGear || !geared) return portrait;
  const { width, height } = StyleSheet.flatten(style) ?? {};
  return (
    <View style={{ width, height }}>
      {portrait}
      <View style={styles.gearBadge}>
        <Text style={styles.gearIcon}>🛠</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.bgDeep,
    borderWidth: theme.borderWidths.thin,
  },
  initial: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
  },
  gearBadge: {
    position: 'absolute',
    right: -theme.spacing.xs,
    bottom: -theme.spacing.xs,
    backgroundColor: theme.colors.bgDeep,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.two,
  },
  gearIcon: {
    fontSize: theme.fontSizes.xs,
  },
});
