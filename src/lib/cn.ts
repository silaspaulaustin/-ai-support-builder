/**
 * Joins class names, skipping empty values.
 *
 * Note: this does not resolve Tailwind conflicts (e.g. "px-2" + "px-4" keeps
 * both, and CSS order decides). Components therefore accept `className` for
 * layout tweaks (margins, width), not for overriding their own colours.
 */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}
