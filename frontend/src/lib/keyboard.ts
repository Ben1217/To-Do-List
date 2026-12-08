/** Inputs nobody types into, such as a task's checkbox, so keys like Z and / stay free. */
const NON_TEXT_INPUT_TYPES: ReadonlySet<string> = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/**
 * True when a key press is going into a text field, which owns keys like Z and /.
 * A select counts too: typing a letter there picks an option.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has(target.type);
  }
  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable === true)
  );
}

/** True while a dialog is open; its own keys come first. */
export function isDialogOpen(): boolean {
  return document.querySelector("dialog[open]") !== null;
}
