import { afterEach, describe, expect, it } from "vitest";
import { isDialogOpen, isTypingTarget } from "./keyboard";

function input(type: string): HTMLInputElement {
  const element = document.createElement("input");
  element.type = type;
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("isTypingTarget", () => {
  it.each(["text", "search", "email", "url", "tel", "password", "number", "date"])(
    "treats a %s field as a place to type",
    (type) => {
      expect(isTypingTarget(input(type))).toBe(true);
    },
  );

  it("treats text areas, selects and editable content as places to type", () => {
    const editable = document.createElement("div");
    // jsdom doesn't work this out from contenteditable, so it is set as a browser would.
    Object.defineProperty(editable, "isContentEditable", { value: true });

    expect(isTypingTarget(document.createElement("textarea"))).toBe(true);
    expect(isTypingTarget(document.createElement("select"))).toBe(true);
    expect(isTypingTarget(editable)).toBe(true);
  });

  it.each(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"])(
    "leaves keys free while a %s input has focus, since nothing is typed into it",
    (type) => {
      expect(isTypingTarget(input(type))).toBe(false);
    },
  );

  it("leaves keys free on buttons, links, the page and no target at all", () => {
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(document.createElement("a"))).toBe(false);
    expect(isTypingTarget(document.body)).toBe(false);
    expect(isTypingTarget(document)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("isDialogOpen", () => {
  it("is true only while a dialog is open", () => {
    const dialog = document.createElement("dialog");
    document.body.append(dialog);
    expect(isDialogOpen()).toBe(false);

    dialog.open = true;
    expect(isDialogOpen()).toBe(true);
  });
});
