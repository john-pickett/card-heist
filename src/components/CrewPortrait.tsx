import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View } from 'react-native';
import { CrewMember } from '../types/crew';
import theme from '../theme';

interface Props {
  member: CrewMember;
  style: StyleProp<ImageStyle>;
}

export function CrewPortrait({ member, style }: Props) {
  if (member.imageSource) return <Image source={member.imageSource} style={style} resizeMode="cover" />;
  const accent = member.locationId ? theme.locationAccents[member.locationId] : theme.colors.gold;
  return (
    <View style={[style as object, styles.placeholder, { borderColor: accent }]}>
      <Text style={[styles.initial, { color: accent }]}>{member.nickname.charAt(0)}</Text>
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
});
