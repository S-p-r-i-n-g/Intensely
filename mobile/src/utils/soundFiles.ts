export type SoundName = 'work' | 'rest' | 'finish';

export const SOUND_FILES: Record<SoundName, number> = {
  work: require('../../assets/sounds/work.wav'),
  rest: require('../../assets/sounds/rest.wav'),
  finish: require('../../assets/sounds/finish.wav'),
};
