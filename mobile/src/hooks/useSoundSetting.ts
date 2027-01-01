import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'workoutSounds';

/** Whether to play workout sounds. On until turned off, and remembered on this device. */
export function useSoundSetting() {
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'off') setSoundOn(false);
      })
      .catch(() => {});
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn(!soundOn);
    AsyncStorage.setItem(STORAGE_KEY, soundOn ? 'off' : 'on').catch(() => {});
  }, [soundOn]);

  return { soundOn, toggleSound };
}
