import { useEffect } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

/**
 * Stops the screen from turning itself off while the calling screen is open.
 *
 * Unlike expo-keep-awake's own hook, this asks again each time the app comes
 * back: browsers drop the request whenever the page is hidden.
 */
export function useScreenAwake(tag: string): void {
  useEffect(() => {
    let isOpen = true;
    // Some browsers don't support this, or refuse it on low battery. The workout still works.
    const release = () => deactivateKeepAwake(tag).catch(() => {});
    const keepAwake = () =>
      activateKeepAwakeAsync(tag)
        .then(() => {
          if (!isOpen) return release();
        })
        .catch(() => {});

    keepAwake();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') keepAwake();
    });
    return () => {
      isOpen = false;
      subscription.remove();
      release();
    };
  }, [tag]);
}
