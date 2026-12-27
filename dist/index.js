import { createRequire } from 'module';
import { fileURLToPath } from 'url';

createRequire(import.meta.url);

// quartz-resource:src/bootstrap.inline.ts?raw
var bootstrap_inline_default = '(()=>{var s="article aside.margin-note[data-margin-anchor]",r=null,i,e=0;function t(){e++,r=null;let n=i;i=void 0,n?.()}function l(){let n=document.querySelector(s)?.closest("article"),c=window.quartzStaticUrl;if(!n||!c){t();return}if(n===r)return;t(),r=n;let a=e;(async()=>{try{let o=new URL("plugins/rough-notation/client.js?v=2",c).href,{mount:u}=await import(o);if(a!==e||!n.isConnected)return;i=u(n)}catch(o){if(a!==e)return;t(),console.warn("[rough-notation] Could not enhance margin notes.",o)}})()}document.addEventListener("prenav",t);document.addEventListener("nav",l);l();})();\n';

// quartz-resource:src/style.css?raw
var style_default = "/* Notes stay in normal flow until the client finds enough free space. */\n:where(article.has-margin-notes, article:has(aside.margin-note[data-margin-anchor])) {\n  --margin-width: 220px;\n  --margin-gap: 40px;\n  --margin-ink: var(--darkgray, currentColor);\n  position: relative;\n}\n\narticle aside.margin-note[data-margin-anchor] {\n  box-sizing: border-box;\n  margin-block: 0.75em;\n  padding-inline-start: 0.75em;\n  border-inline-start: 2px solid var(--margin-ink);\n  overflow-wrap: anywhere;\n  text-align: start;\n}\n\narticle aside.margin-note[data-margin-anchor] > .margin-title {\n  color: var(--margin-ink);\n  font-weight: 600;\n}\n\narticle :is(.margin-reference, .margin-back) {\n  color: var(--margin-ink);\n  padding-inline: 0.15em;\n}\n\narticle :is(.margin-reference, .margin-back, [data-margin-note]):focus-visible {\n  outline: 2px solid currentColor;\n  outline-offset: 2px;\n}\n\n/* The client measures physical coordinates and opts in only when the gutter fits. */\n@media screen {\n  article aside.margin-note[data-margin-anchor].margin-positioned {\n    position: absolute;\n    left: var(--margin-note-left);\n    top: var(--margin-note-top);\n    width: var(--margin-width);\n    margin: 0;\n  }\n}\n\narticle mark[data-ink].margin-enhanced {\n  background: none;\n  color: inherit;\n}\n\narticle:is(.has-margin-notes, :has(aside.margin-note[data-margin-anchor]))\n  svg:is(.margin-connectors, .rough-annotation) {\n  pointer-events: none;\n}\n\narticle aside.margin-note[data-margin-anchor].margin-related {\n  outline: 1px solid var(--margin-ink);\n  outline-offset: 2px;\n}\n\narticle [data-margin-note].margin-related {\n  outline: 1px solid var(--margin-ink);\n  outline-offset: 2px;\n}\n\narticle .margin-reference.margin-related {\n  text-decoration: underline;\n}\n\narticle svg.margin-connectors .margin-connector.margin-related {\n  stroke-width: 1.75;\n}\n\n@media (forced-colors: active) {\n  article mark[data-ink] {\n    text-decoration: underline;\n  }\n}\n\n@media print {\n  article:is(.has-margin-notes, :has(aside.margin-note[data-margin-anchor])) {\n    min-height: 0 !important;\n  }\n\n  article aside.margin-note[data-margin-anchor].margin-positioned {\n    position: static !important;\n    width: auto !important;\n  }\n\n  article:is(.has-margin-notes, :has(aside.margin-note[data-margin-anchor]))\n    svg:is(.margin-connectors, .rough-annotation) {\n    display: none;\n  }\n\n  article mark[data-ink] {\n    text-decoration: underline;\n  }\n}\n";

// node_modules/unist-util-is/lib/index.js
var convert = (
  // Note: overloads in JSDoc can’t yet use different `@template`s.
  /**
   * @type {(
   *   (<Condition extends string>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & {type: Condition}) &
   *   (<Condition extends Props>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Condition) &
   *   (<Condition extends TestFunction>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Predicate<Condition, Node>) &
   *   ((test?: null | undefined) => (node?: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node) &
   *   ((test?: Test) => Check)
   * )}
   */
  /**
   * @param {Test} [test]
   * @returns {Check}
   */
  (function(test) {
    if (test === null || test === void 0) {
      return ok;
    }
    if (typeof test === "function") {
      return castFactory(test);
    }
    if (typeof test === "object") {
      return Array.isArray(test) ? anyFactory(test) : (
        // Cast because `ReadonlyArray` goes into the above but `isArray`
        // narrows to `Array`.
        propertiesFactory(
          /** @type {Props} */
          test
        )
      );
    }
    if (typeof test === "string") {
      return typeFactory(test);
    }
    throw new Error("Expected function, string, or object as test");
  })
);
function anyFactory(tests) {
  const checks = [];
  let index = -1;
  while (++index < tests.length) {
    checks[index] = convert(tests[index]);
  }
  return castFactory(any);
  function any(...parameters) {
    let index2 = -1;
    while (++index2 < checks.length) {
      if (checks[index2].apply(this, parameters)) return true;
    }
    return false;
  }
}
function propertiesFactory(check) {
  const checkAsRecord = (
    /** @type {Record<string, unknown>} */
    check
  );
  return castFactory(all);
  function all(node) {
    const nodeAsRecord = (
      /** @type {Record<string, unknown>} */
      /** @type {unknown} */
      node
    );
    let key;
    for (key in check) {
      if (nodeAsRecord[key] !== checkAsRecord[key]) return false;
    }
    return true;
  }
}
function typeFactory(check) {
  return castFactory(type);
  function type(node) {
    return node && node.type === check;
  }
}
function castFactory(testFunction) {
  return check;
  function check(value, index, parent) {
    return Boolean(
      looksLikeANode(value) && testFunction.call(
        this,
        value,
        typeof index === "number" ? index : void 0,
        parent || void 0
      )
    );
  }
}
function ok() {
  return true;
}
function looksLikeANode(value) {
  return value !== null && typeof value === "object" && "type" in value;
}

// node_modules/unist-util-visit-parents/lib/color.node.js
function color(d) {
  return "\x1B[33m" + d + "\x1B[39m";
}

// node_modules/unist-util-visit-parents/lib/index.js
var empty = [];
var CONTINUE = true;
var EXIT = false;
var SKIP = "skip";
function visitParents(tree, testOrEnterOrVisitors, enterOrVisitorsOrReverse, reverse) {
  if (!tree || typeof tree !== "object") {
    throw new Error("Unexpected value `" + tree + "` for `tree`, expected node");
  }
  let preorder = true;
  let check;
  let visitors;
  let enter;
  let exit;
  if (typeof enterOrVisitorsOrReverse === "function" || enterOrVisitorsOrReverse && typeof enterOrVisitorsOrReverse === "object") {
    check = /** @type {Test} */
    testOrEnterOrVisitors;
    visitors = enterOrVisitorsOrReverse;
    if (reverse) preorder = false;
  } else {
    visitors = /** @type {Visitors | Visitor} */
    testOrEnterOrVisitors;
    if (enterOrVisitorsOrReverse) preorder = false;
  }
  if (typeof visitors === "function") {
    enter = visitors;
  } else if (visitors && typeof visitors === "object") {
    if (visitors.enter === null || visitors.enter === void 0) ; else if (typeof visitors.enter === "function") {
      enter = visitors.enter;
    } else {
      throw new Error(
        "Unexpected value `" + visitors.enter + "` for `visitors.enter`, expected optional visitor"
      );
    }
    if (typeof visitors.exit === "function") {
      exit = visitors.exit;
    } else {
      throw new Error(
        "Unexpected value `" + visitors.exit + "` for `visitors.exit`, expected visitor (pass a visitor directly if you only want an enter visitor)"
      );
    }
  } else {
    throw new Error(
      "Unexpected value `" + visitors + "` for `enter` or `visitors`, expected visitor or object with visitors"
    );
  }
  const is2 = convert(check);
  const step = preorder ? 1 : -1;
  factory(tree, void 0, [])();
  function factory(node, index, parents) {
    const value = (
      /** @type {Record<string, unknown>} */
      node && typeof node === "object" ? node : {}
    );
    if (typeof value.type === "string") {
      const name = (
        // `hast`
        typeof value.tagName === "string" ? value.tagName : (
          // `xast`
          typeof value.name === "string" ? value.name : void 0
        )
      );
      Object.defineProperty(visit2, "name", {
        value: "node (" + color(node.type + (name ? "<" + name + ">" : "")) + ")"
      });
    }
    return visit2;
    function visit2() {
      const matches = !check || is2(node, index, parents[parents.length - 1] || void 0);
      let result = empty;
      if (enter && matches) {
        result = toResult(enter(node, parents, index));
        if (result[0] === EXIT) {
          return result;
        }
      }
      if ("children" in node && node.children) {
        const nodeAsParent = (
          /** @type {UnistParent} */
          node
        );
        if (nodeAsParent.children && result[0] !== SKIP) {
          let offset = (preorder ? -1 : nodeAsParent.children.length) + step;
          const grandparents = [...parents, nodeAsParent];
          while (offset > -1 && offset < nodeAsParent.children.length) {
            const child2 = nodeAsParent.children[offset];
            const subresult = factory(child2, offset, grandparents)();
            if (subresult[0] === EXIT) {
              return subresult;
            }
            offset = typeof subresult[1] === "number" ? subresult[1] : offset + step;
          }
        }
      }
      if (exit && matches) {
        const exitResult = toResult(exit(node, parents, index));
        if (exitResult[0] === SKIP) {
          throw new Error(
            "Unexpected value `" + exitResult[0] + "` from `exit`, expected `CONTINUE`, `EXIT`, index, or nothing"
          );
        }
        if (exitResult[0] === EXIT || typeof exitResult[1] === "number") {
          return exitResult;
        }
      }
      return result;
    }
  }
}
function toResult(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "number") {
    return [CONTINUE, value];
  }
  return value === null || value === void 0 ? empty : [value];
}

// node_modules/unist-util-visit/lib/index.js
function visit(tree, testOrEnterOrVisitors, enterOrVisitorsOrReverse, maybeReverse) {
  let check;
  let visitors;
  let reverse;
  if (typeof enterOrVisitorsOrReverse === "function" || enterOrVisitorsOrReverse && typeof enterOrVisitorsOrReverse === "object") {
    check = /** @type {Test} */
    testOrEnterOrVisitors;
    visitors = enterOrVisitorsOrReverse;
    reverse = maybeReverse;
  } else {
    visitors = /** @type {Visitor | Visitors} */
    testOrEnterOrVisitors;
    reverse = enterOrVisitorsOrReverse;
  }
  if (typeof visitors === "function") {
    visitParents(tree, check, wrap(visitors), reverse);
  } else {
    visitParents(tree, check, wrapVisitors(visitors), reverse);
  }
}
function wrapVisitors(visitors) {
  if (!visitors || typeof visitors !== "object") return visitors;
  return {
    enter: typeof visitors.enter === "function" ? wrap(visitors.enter) : visitors.enter,
    exit: typeof visitors.exit === "function" ? wrap(visitors.exit) : visitors.exit
  };
}
function wrap(visitor) {
  return overload;
  function overload(node, parents, index) {
    return visitor(node, index, parents[parents.length - 1]);
  }
}

// src/transformer.ts
function hasClass(node, name) {
  const classes = node.properties.className;
  return Array.isArray(classes) ? classes.includes(name) : typeof classes === "string" && classes.split(/\s+/).includes(name);
}
function child(node, name) {
  return node.children.find((n) => n.type === "element" && hasClass(n, name));
}
function block(node) {
  const only = node.children[0];
  if (node.tagName === "div" && node.children.length === 1 && only?.type === "element" && hasClass(node, `el-${only.tagName}`))
    return only;
  return node;
}
function link(id, label, symbol, className) {
  return {
    type: "element",
    tagName: "a",
    properties: {
      href: `#${encodeURIComponent(id)}`,
      dataRouterIgnore: "",
      ariaLabel: label,
      className: [className]
    },
    children: [{ type: "text", value: symbol }]
  };
}
function highlights(paragraph) {
  const marks = [];
  function collect(parent, outsideLink) {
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
function transformMargins(tree, options, warn) {
  const used = /* @__PURE__ */ new Set();
  visit(tree, "element", (node) => {
    if (node.properties.id) used.add(String(node.properties.id));
  });
  function identify(node, base) {
    if (node.properties.id) return String(node.properties.id);
    let id = base;
    for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
    used.add(id);
    node.properties.id = id;
    return id;
  }
  let paragraph;
  let count = 0;
  for (const [index, raw] of tree.children.entries()) {
    if (raw.type === "comment" || raw.type === "text" && !raw.value.trim()) continue;
    const previous = paragraph;
    paragraph = void 0;
    if (raw.type !== "element") continue;
    const node = block(raw);
    if (node.tagName === "p") paragraph = node;
    if (!previous || !hasClass(node, "callout") || node.properties.dataCallout !== "margin")
      continue;
    const header = child(node, "callout-title");
    const title = header && child(header, "callout-title-inner");
    const body = child(node, "callout-content");
    if (!header || !title || !body || !body.children.some((n) => n.type === "element" || n.type === "text" && n.value.trim()))
      continue;
    const marks = highlights(previous);
    if (marks.length > 1) {
      warn(
        "Multiple highlights before a margin note. Use one highlight or none; leaving the callout inline.",
        node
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
      "\u2055",
      "margin-reference"
    );
    if (highlight) {
      anchor.properties.dataInk = node.properties.dataCalloutMetadata === "circle" ? "circle" : "underline";
      const { parent, after } = highlight.site;
      parent.children.splice(parent.children.indexOf(after) + 1, 0, reference);
    } else {
      previous.children.push(reference);
    }
    const first = title.children[0];
    if (!first || title.children.length === 1 && first.type === "text" && first.value.startsWith("M") && first.value.toLowerCase() === "margin") {
      title.children = [{ type: "text", value: options.authorLabel ?? "Author\u2019s note" }];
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
      link(anchorId, options.backLabel ?? "Return to passage", "\u21A9", "margin-back")
    );
    anchor.properties.tabIndex ??= -1;
    const classes = raw.properties.className;
    if (raw !== node && Object.keys(raw.properties).length === 1 && (Array.isArray(classes) && classes.length === 1 && classes[0] === "el-div" || classes === "el-div")) {
      tree.children[index] = node;
    }
  }
}

// src/index.ts
var RoughNotation = (options = {}) => ({
  name: "RoughNotation",
  externalResources() {
    return {
      css: [{ content: style_default, inline: true }],
      js: [
        {
          script: bootstrap_inline_default,
          contentType: "inline",
          loadTime: "afterDOMReady",
          moduleType: "module",
          spaPreserve: true
        }
      ],
      assets: [
        { from: fileURLToPath(new URL("./browser/", import.meta.url)), to: "rough-notation" }
      ]
    };
  },
  htmlPlugins() {
    return [
      () => (tree, file) => {
        transformMargins(tree, options, (message, node) => file.message(message, node));
      }
    ];
  }
});

export { RoughNotation };
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map