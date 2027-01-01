import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { SOUND_FILES, SoundName } from './soundFiles';

// iOS and Android. The website uses sounds.web.ts.

let players: Record<SoundName, AudioPlayer> | null = null;

/** Loads the sounds, so the first one is not late. */
export function prepareSounds(): void {
  if (players) return;
  try {
    players = {
      work: createAudioPlayer(SOUND_FILES.work),
      rest: createAudioPlayer(SOUND_FILES.rest),
      finish: createAudioPlayer(SOUND_FILES.finish),
    };
  } catch (error: unknown) {
    console.warn('Could not load the workout sounds:', error);
    return;
  }
  // Play over music instead of stopping it, and also when the phone is on silent
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch((error: unknown) => {
    console.warn('Could not set up audio:', error);
  });
}

/** Never throws: a workout must go on without its sounds. */
export async function playSound(name: SoundName): Promise<void> {
  prepareSounds();
  const player = players?.[name];
  if (!player) return;
  try {
    // A player stays at the end after it has played
    await player.seekTo(0);
    player.play();
  } catch (error: unknown) {
    console.warn('Could not play a workout sound:', error);
  }
}
