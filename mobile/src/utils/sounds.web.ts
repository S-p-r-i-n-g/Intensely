import { Asset } from 'expo-asset';
import { SOUND_FILES, SoundName } from './soundFiles';

// The website. Safari only lets a page play sound after the user taps it, and an
// <audio> element needs a tap for each sound. One AudioContext needs a single tap.

let context: AudioContext | null = null;
const buffers: Partial<Record<SoundName, Promise<AudioBuffer>>> = {};

function unlock(): void {
  if (typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    // Also needed after Safari interrupts the sound, such as for a phone call
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch (error: unknown) {
    console.warn('Could not set up audio:', error);
  }
}

if (typeof document !== 'undefined') {
  for (const event of ['click', 'touchend', 'keydown']) {
    document.addEventListener(event, unlock, { capture: true, passive: true });
  }
}

function load(audio: AudioContext, name: SoundName): Promise<AudioBuffer> {
  const loading = (buffers[name] ??= fetch(Asset.fromModule(SOUND_FILES[name]).uri)
    .then((response) => {
      if (!response.ok) throw new Error(`Sound file returned ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => audio.decodeAudioData(data)));
  // Try again next time instead of remembering the failure
  loading.catch(() => delete buffers[name]);
  return loading;
}

/** Loads the sounds, so the first one is not late. */
export function prepareSounds(): void {
  unlock();
  if (!context) return;
  for (const name of Object.keys(SOUND_FILES) as SoundName[]) {
    load(context, name).catch((error: unknown) => console.warn('Could not load a workout sound:', error));
  }
}

/** Never throws: a workout must go on without its sounds. */
export async function playSound(name: SoundName): Promise<void> {
  unlock();
  if (!context) return;
  try {
    const source = context.createBufferSource();
    source.buffer = await load(context, name);
    // Starting a blocked context would play every missed sound at once, later
    if (context.state !== 'running') return;
    source.connect(context.destination);
    source.start();
  } catch (error: unknown) {
    console.warn('Could not play a workout sound:', error);
  }
}
