/** A tiny helper to build page elements: h("button", { class: "big", onclick: go }, "Roll"). */

export type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2), value as EventListener);
    } else if (key === "class") {
      el.className = String(value);
    } else if (key === "value" && "value" in el) {
      (el as HTMLInputElement).value = String(value);
    } else if (value === true) {
      el.setAttribute(key, "");
    } else {
      el.setAttribute(key, String(value));
    }
  }
  append(el, children);
  return el;
}

function append(el: HTMLElement, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else el.append(child instanceof Node ? child : String(child));
  }
}

/** Let the browser save a file made on the page, like a PDF, under the given name. */
export function downloadFile(doc: Document, name: string, bytes: Uint8Array, type: string): void {
  const win = doc.defaultView;
  if (!win?.URL?.createObjectURL) return;
  const url = win.URL.createObjectURL(new win.Blob([bytes as BlobPart], { type }));
  const link = doc.createElement("a");
  link.href = url;
  link.download = name;
  link.style.display = "none";
  doc.body.append(link);
  link.click();
  link.remove();
  // The browser has started the download by now; the address can be let go a little later.
  win.setTimeout(() => win.URL.revokeObjectURL(url), 10_000);
}
