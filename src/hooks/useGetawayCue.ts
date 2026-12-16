import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { CLOSE_CALL_FANFARE_DELAY_MS, QUIET_WIN_VOLUME } from '../constants/celebrationBalance';
import { useSettingsStore } from '../store/settingsStore';
import { GetawayMood } from '../types/celebration';

// Plays once, when Game Over opens on a won escape: a sting then the fanfare on a close call, a quiet fanfare on a clean one
export function useGetawayCue(mood: GetawayMood) {
  const winPlayer = useAudioPlayer(require('../../assets/sounds/win-fanfare.wav'));
  const stingPlayer = useAudioPlayer(require('../../assets/sounds/police-sting.wav'));

  useEffect(() => {
    const { soundEnabled } = useSettingsStore.getState();
    const win = () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (!soundEnabled) return;
      winPlayer.volume = mood === 'clean' ? QUIET_WIN_VOLUME : 1;
      winPlayer.play();
    };
    if (mood !== 'whisker') {
      win();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    if (soundEnabled) stingPlayer.play();
    const timer = setTimeout(win, CLOSE_CALL_FANFARE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
