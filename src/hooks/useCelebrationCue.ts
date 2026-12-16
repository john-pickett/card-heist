import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import { useSettingsStore } from '../store/settingsStore';

// The fanfare and buzz behind a celebration; `fanfare: false` is the buzz alone
export function useCelebrationCue() {
  const player = useAudioPlayer(require('../../assets/sounds/fanfare.wav'));
  const soundEnabled = useSettingsStore(s => s.soundEnabled);

  return useCallback((fanfare = true) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (!fanfare || !soundEnabled) return;
    if (player.currentTime > 0) player.seekTo(0);
    player.play();
  }, [player, soundEnabled]);
}
