/**
 * Text colours that meet WCAG 2.2 AA (4.5:1) on the brand's tinted
 * surfaces. The brand's coral and amber are vivid enough that small text
 * in them fails contrast on a light background, so text uses darker inks
 * in the same hue while fills, borders and icons keep the vivid colour.
 */
export const ink = {
  danger: "text-destructive",
  warning: "text-[#8a5600] dark:text-[#ffc466]",
  success: "text-[#007a66] dark:text-[#5eead4]",
} as const;

/** Tinted surfaces that pair with the inks above. */
export const surface = {
  warning: "bg-[#fff4e0] dark:bg-[#ffa100]/15",
  success: "bg-[#e6f9f5] dark:bg-[#00c9a7]/15",
} as const;

export const color = {
  blue: "#0381fe",
  coral: "#ff647c",
  amber: "#ffa100",
} as const;
