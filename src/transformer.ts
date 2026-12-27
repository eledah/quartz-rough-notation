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

const inkStyles = new Set([
  "underline",
  "circle",
  "box",
  "highlight",
  "strike-through",
  "crossed-off",
  "bracket",
]);

// Only literal CSS colors: no variables, functions, or declaration fragments.
const inkColors = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet
  brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue
  darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange
  darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise
  darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia
  gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo
  ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue
  lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon
  mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple
  red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato transparent
  turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/),
);
const bracketSides = new Set(["left", "right", "top", "bottom"]);
const inkOptions = {
  color: "dataInkColor",
  duration: "dataInkDuration",
  stroke: "dataInkStroke",
  iterations: "dataInkIterations",
  padding: "dataInkPadding",
  animate: "dataInkAnimate",
  group: "dataInkGroup",
  brackets: "dataInkBrackets",
} as const;
const maxInkSpecLength = 512;

type InkOption = keyof typeof inkOptions;

function inkNumber(value: string, min: number, max: number, integer = false) {
  if (!(integer ? /^\d+$/.test(value) : /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)))
    return;
  const number = Number(value);
  if (number >= min && number <= max) return String(number);
}

function inkValue(key: InkOption, value: string) {
  const lower = value.toLowerCase();
  switch (key) {
    case "color":
      if (inkColors.has(lower) || /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(lower))
        return lower;
      break;
    case "duration":
      return inkNumber(value, 0, 60_000, true);
    case "stroke":
      return inkNumber(value, 0.1, 32);
    case "iterations":
      return inkNumber(value, 1, 10, true);
    case "padding":
      return inkNumber(value, 0, 100);
    case "animate":
      if (lower === "true" || lower === "false") return lower;
      break;
    case "group":
      if (/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value)) return value;
      break;
    case "brackets": {
      const sides = lower.split(",");
      if (sides.every((side) => bracketSides.has(side))) return [...new Set(sides)].join(",");
      break;
    }
  }
}

function inkSpec(source: unknown) {
  const properties: Element["properties"] = {};
  if (typeof source !== "string" || source.length > maxInkSpecLength) return properties;
  const tokens = source.trim().split(/\s+/);
  const first = tokens[0]?.toLowerCase();
  const style = first === "default" ? "underline" : first;
  if (style && inkStyles.has(style)) {
    properties.dataInk = style;
    tokens.shift();
  }
  for (const token of tokens) {
    const match = /^([a-z]+)=(\S+)$/i.exec(token);
    if (!match) continue;
    const key = match[1]!.toLowerCase() as InkOption;
    if (!Object.hasOwn(inkOptions, key)) continue;
    const value = inkValue(key, match[2]!);
    if (value !== undefined) properties[inkOptions[key]] = value;
  }
  return properties;
}

function isHighlight(node: Element) {
  return node.tagName === "mark" && hasClass(node, "text-highlight");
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
      if (isHighlight(node)) {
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
  const standalone = new WeakSet<Element>();
  visit(tree, "element", (node, index, parent) => {
    if (node.properties.id) used.add(String(node.properties.id));
    if (!isHighlight(node) || index === undefined || !parent) return;
    const suffix = parent.children[index + 1];
    if (suffix?.type !== "text" || suffix.value[0] !== "{") return;
    const close = suffix.value.slice(0, maxInkSpecLength + 2).indexOf("}");
    if (close === -1) return;
    const source = suffix.value.slice(1, close);
    // Leave ordinary brace text alone unless it has the annotation's token shape.
    if (!/^[ \t]*[a-z-]+(?:[ \t]+[a-z]+=[^\s{}]+)*[ \t]*$/i.test(source)) return;
    const spec = inkSpec(source);
    if (!spec.dataInk) return;
    Object.assign(node.properties, spec);
    standalone.add(node);
    suffix.value = suffix.value.slice(close + 1);
    if (!suffix.value) parent.children.splice(index + 1, 1);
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

    const spec = inkSpec(node.properties.dataCalloutMetadata);
    const bracket = spec.dataInk === "bracket";
    const marks = bracket ? [] : highlights(previous);
    // Prefer a plain highlight when standalone annotations are in the same paragraph.
    const plainMarks = marks.filter(({ mark }) => !standalone.has(mark));
    const candidates = plainMarks.length ? plainMarks : marks;
    if (candidates.length > 1) {
      warn(
        "Multiple highlights before a margin note. Use one highlight or none; leaving the callout inline.",
        node,
      );
      continue;
    }
    count++;
    const highlight = candidates[0];
    const anchor = highlight?.mark ?? previous;
    if (highlight || bracket) {
      Object.assign(anchor.properties, spec);
      anchor.properties.dataInk ??= "underline";
    }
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
