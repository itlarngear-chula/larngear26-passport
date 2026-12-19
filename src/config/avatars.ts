/**
 * Preset profile pictures (UXUI-02): 12 zodiac mascots, in the order the
 * setup carousel shows them. Images are in public/images/avatars/. `avatarKey` is what `campers.avatar_key` stores.
 *
 * Add a preset by adding an image and a row here; existing keys must never
 * change, because campers' saved avatars point to them.
 */

export type AvatarPreset = {
  key: `preset:${string}`;
  /** Thai name of the sign, for alt text. */
  label: string;
  src: string;
};

const preset = (name: string, label: string): AvatarPreset => ({
  key: `preset:${name}`,
  label,
  src: `/images/avatars/${name}.png`,
});

/** Shown when a camper has no picture (`avatarKey` null): the first preset. */
export const DEFAULT_AVATAR_KEY = "preset:capricorn";

export const AVATAR_PRESETS: ReadonlyArray<AvatarPreset> = [
  preset("capricorn", "ราศีมังกร"),
  preset("aries", "ราศีเมษ"),
  preset("sagittarius", "ราศีธนู"),
  preset("libra", "ราศีตุลย์"),
  preset("scorpio", "ราศีพิจิก"),
  preset("taurus", "ราศีพฤษภ"),
  preset("pisces", "ราศีมีน"),
  preset("cancer", "ราศีกรกฎ"),
  preset("aquarius", "ราศีกุมภ์"),
  preset("leo", "ราศีสิงห์"),
  preset("gemini", "ราศีเมถุน"),
  preset("virgo", "ราศีกันย์"),
];
