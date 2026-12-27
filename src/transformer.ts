import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

export interface Labels {
  authorLabel: string;
  noteLabel: string;
  backLabel: string;
}

function hasClass(node: Element, name: string) {
  const classes: unknown = node.properties.className;
  return Array.isArray(classes)
    ? classes.includes(name)
    : typeof classes === "string" && classes.split(/\s+/).includes(name);
}

function child(node: Element, name: string) {
  return node.children.find((n): n is Element => n.type === "element" && hasClass(n, name));
}

// OFM can wrap top-level blocks. Never search inside arbitrary containers for callouts.
function block(node: Element) {
  const only = node.children[0];
  if (
    node.tagName === "div" &&
    node.children.length === 1 &&
    only?.type === "element" &&
    hasClass(node, `el-${only.tagName}`)
  )
    return only;
  return node;
}

function link(id: string, label: string, symbol: string, className: string): Element {
  return {
    type: "element",
    tagName: "a",
    properties: {
      href: `#${encodeURIComponent(id)}`,
      dataRouterIgnore: "",
      ariaLabel: label,
      className: [className],
    },
    children: [{ type: "text", value: symbol }],
  };
}

interface ReferenceSite {
  parent: Element;
  after: Element;
}

function highlights(paragraph: Element) {
  const marks: { mark: Element; site: ReferenceSite }[] = [];
  function collect(parent: Element, outsideLink?: ReferenceSite) {
    for (const node of parent.children) {
      if (node.type !== "element") continue;
      const site = outsideLink ?? { parent, after: node };
      if (node.tagName === "mark" && hasClass(node, "text-highlight")) {
        marks.push({ mark: node, site });
      }
      collect(node, node.tagName === "a" ? site : outsideLink);
    }
  }
  collect(paragraph);
  return marks;
}

export function transformMargins(
  tree: Root,
  options: Partial<Labels>,
  warn: (message: string, node: Element) => void,
) {
  const used = new Set<string>();
  visit(tree, "element", (node) => {
    if (node.properties.id) used.add(String(node.properties.id));
  });
  function identify(node: Element, base: string) {
    if (node.properties.id) return String(node.properties.id);
    let id = base;
    for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
    used.add(id);
    node.properties.id = id;
    return id;
  }

  let paragraph: Element | undefined;
  let count = 0;
  for (const [index, raw] of tree.children.entries()) {
    if (raw.type === "comment" || (raw.type === "text" && !raw.value.trim())) continue;
    const previous = paragraph;
    paragraph = undefined;
    if (raw.type !== "element") continue;
    const node = block(raw);
    if (node.tagName === "p") paragraph = node;
    if (!previous || !hasClass(node, "callout") || node.properties.dataCallout !== "margin")
      continue;
    const header = child(node, "callout-title");
    const title = header && child(header, "callout-title-inner");
    const body = child(node, "callout-content");
    if (
      !header ||
      !title ||
      !body ||
      !body.children.some((n) => n.type === "element" || (n.type === "text" && n.value.trim()))
    )
      continue;

    const marks = highlights(previous);
    if (marks.length > 1) {
      warn(
        "Multiple highlights before a margin note. Use one highlight or none; leaving the callout inline.",
        node,
      );
      continue;
    }
    count++;
    const highlight = marks[0];
    const anchor = highlight?.mark ?? previous;
    const anchorId = identify(anchor, `margin-anchor-${count}`);
    const noteId = identify(node, `margin-note-${count}`);
    anchor.properties.dataMarginNote = noteId;
    const reference = link(
      noteId,
      options.noteLabel ?? "Read margin note",
      "⁕",
      "margin-reference",
    );
    if (highlight) {
      anchor.properties.dataInk =
        node.properties.dataCalloutMetadata === "circle" ? "circle" : "underline";
      // When the phrase is linked, insert after the enclosing link rather than inside it.
      const { parent, after } = highlight.site;
      parent.children.splice(parent.children.indexOf(after) + 1, 0, reference);
    } else {
      previous.children.push(reference);
    }
    const first = title.children[0];
    // OFM capitalizes the first letter of an untitled callout's type.
    if (
      !first ||
      (title.children.length === 1 &&
        first.type === "text" &&
        first.value.startsWith("M") &&
        first.value.toLowerCase() === "margin")
    ) {
      title.children = [{ type: "text", value: options.authorLabel ?? "Author’s note" }];
    }
    header.properties.className = ["margin-title"];
    body.properties.className = ["margin-body"];
    node.tagName = "aside";
    node.properties.className = ["margin-note"];
    node.properties.dataMarginAnchor = anchorId;
    node.properties.dir ??= "auto";
    node.properties.tabIndex ??= -1;
    delete node.properties.dataCallout;
    delete node.properties.dataCalloutFold;
    delete node.properties.dataCalloutMetadata;
    node.children.push(
      link(anchorId, options.backLabel ?? "Return to passage", "↩", "margin-back"),
    );
    anchor.properties.tabIndex ??= -1;

    // Drop the bare OFM wrapper, not one with its own ID, classes or attributes.
    const classes: unknown = raw.properties.className;
    if (
      raw !== node &&
      Object.keys(raw.properties).length === 1 &&
      ((Array.isArray(classes) && classes.length === 1 && classes[0] === "el-div") ||
        classes === "el-div")
    ) {
      tree.children[index] = node;
    }
  }
}
