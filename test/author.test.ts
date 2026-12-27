import { describe, expect, it } from "vitest";
import { unified } from "unified";
import parse from "remark-parse";
import bridge from "remark-rehype";
import { VFile } from "vfile";
import { visit } from "unist-util-visit";
import type { Element, Root } from "hast";
import type { BuildCtx, FullSlug } from "@quartz-community/types";
import { ObsidianFlavoredMarkdown } from "@quartz-community/obsidian-flavored-markdown";
import { RoughNotation } from "../src";

async function render(source: string, blockWrappers: boolean) {
  const ctx = { cfg: { configuration: { locale: "fa-IR" } } } as BuildCtx;
  const ofm = ObsidianFlavoredMarkdown({ blockWrappers });
  const processor = unified()
    .use(parse)
    .use(ofm.markdownPlugins!(ctx))
    .use(bridge, { allowDangerousHtml: true })
    .use(ofm.htmlPlugins!(ctx))
    .use(RoughNotation({ authorLabel: "حاشیهٔ مؤلف" }).htmlPlugins!(ctx));
  const file = new VFile({ value: source, data: { slug: "fixture" as FullSlug } });
  const tree = (await processor.run(processor.parse(file), file)) as Root;
  const elements: Element[] = [];
  visit(tree, "element", (node) => {
    elements.push(node);
  });
  return { file, tree, tags: (name: string) => elements.filter((el) => el.tagName === name) };
}

describe.each([true, false])("OFM blockWrappers=%s", (wrapped) => {
  it("renders standalone styles without changing ordinary highlights", async () => {
    const styles = ["underline", "circle", "box", "highlight", "strike-through", "crossed-off", "bracket"];
    const { tags, tree } = await render(
      styles.map((style) => `==متن=={${style}}`).join(" و ") + " ==ordinary== ==unknown=={typo}", wrapped,
    );
    expect(tags("mark").map((mark) => mark.properties.dataInk)).toEqual([...styles, undefined, undefined]);
    expect(JSON.stringify(tree)).not.toContain("{underline}");
    expect(JSON.stringify(tree)).toContain("{typo}");
    expect(tags("aside")).toHaveLength(0);
  });

  it("retains animation settings and rejects malformed options", async () => {
    const { tags } = await render(
      "==A=={box color=red duration=1200 stroke=2 iterations=2 padding=3 group=demo animate=false} " +
        "==B=={underline color=url(x) stroke=-2 duration=NaN}", wrapped,
    );
    expect(tags("mark")[0]?.properties).toMatchObject({
      dataInk: "box", dataInkColor: "red", dataInkDuration: "1200", dataInkStroke: "2",
      dataInkIterations: "2", dataInkPadding: "3", dataInkGroup: "demo", dataInkAnimate: "false",
    });
    const invalid = tags("mark")[1]!.properties;
    for (const key of ["dataInkColor", "dataInkStroke", "dataInkDuration"]) expect(invalid[key]).toBeUndefined();
  });

  it("supports paragraph brackets and callout options", async () => {
    const { tags } = await render(
      "یک بند کامل.\n\n> [!margin|bracket brackets=left,right] عنوان\n> متن\n\n" +
      "==کلمه==\n\n> [!margin|box color=red] عنوان\n> متن", wrapped,
    );
    expect(tags("aside")).toHaveLength(2);
    expect(tags("p")[0]?.properties).toMatchObject({dataInk: "bracket", dataInkBrackets: "left,right"});
    expect(tags("mark")[0]?.properties).toMatchObject({dataInk: "box", dataInkColor: "red"});
  });

  it("keeps formatted content and adds a reference after the linked phrase", async () => {
    const { tree, tags } = await render(
      "متن [==یکی==](https://example.net) و ادامه.\n\n" +
        "> [!margin|circle] **تاریخ**\n> [متن](https://example.org)  \n> سطر بعدی",
      wrapped,
    );
    const note = tags("aside")[0]!;
    const passage = tags("p")[0]!;
    const mark = tags("mark")[0]!;
    const [original, reference, bodyLink, back] = tags("a");
    expect(tree.children.filter((node) => node.type === "element")).toEqual([
      wrapped ? expect.objectContaining({ tagName: "div", children: [passage] }) : passage,
      note,
    ]);
    expect(mark.properties.dataInk).toBe("circle");
    expect(tags("strong")).toHaveLength(1);
    expect(tags("br")).toHaveLength(1);
    expect(original?.children).toEqual([mark]);
    expect(passage.children[passage.children.indexOf(original!) + 1]).toBe(reference);
    expect(reference?.properties).toMatchObject({
      href: `#${note.properties.id}`,
      ariaLabel: "Read margin note",
    });
    expect(bodyLink?.properties.href).toBe("https://example.org");
    expect(back?.properties.href).toBe(`#${mark.properties.id}`);
    expect(note.properties.tabIndex).toBe(-1);
    expect(mark.properties.tabIndex).toBe(-1);
  });

  it("uses the localized fallback and preserves existing OFM block IDs", async () => {
    const { tags } = await render(
      "Paragraph ^passage\n\n> [!MARGIN]-\n> Note\n\n^existing\n\n" +
        "Before ==Phrase== after.\n\n> [!margin|other]\n> Another",
      wrapped,
    );
    const [first, second] = tags("aside");
    expect(tags("aside")).toHaveLength(2);
    expect(JSON.stringify(first)).toContain("حاشیهٔ مؤلف");
    expect(JSON.stringify(second)).toContain("حاشیهٔ مؤلف");
    expect(first?.properties).toMatchObject({
      id: "^existing",
      className: ["margin-note"],
      dataMarginAnchor: "^passage",
    });
    expect(tags("p")[0]!.properties).toMatchObject({ id: "^passage", dataMarginNote: "^existing" });
    expect(tags("p")[0]!.properties.dataInk).toBeUndefined();
    expect(tags("a").slice(0, 2).map((a) => a.properties.href)).toEqual([
      "#%5Eexisting",
      "#%5Epassage",
    ]);
    const mark = tags("mark")[0]!;
    expect(mark.properties.dataInk).toBe("underline");
    const phrase = tags("p").find((p) => p.children.includes(mark))!;
    expect(phrase.children[phrase.children.indexOf(mark) + 1]).toBe(tags("a")[2]);
  });

  it("does not reuse IDs already on the page", async () => {
    const { tags } = await render(
      '==Phrase==\n\n> [!margin]\n> Note\n\n<span id="margin-anchor-1"></span>' +
        '<span id="margin-note-1"></span>',
      wrapped,
    );
    expect(tags("span").map((node) => node.properties.id)).toEqual([
      "margin-anchor-1",
      "margin-note-1",
    ]);
    expect(tags("mark")[0]?.properties.id).toBe("margin-anchor-1-2");
    expect(tags("aside")[0]?.properties.id).toBe("margin-note-1-2");
  });

  it("keeps ineligible callouts readable in place", async () => {
    const { file, tags } = await render(
      "> [!margin]\n> Detached\n\n==A== and ==B==\n\n> [!margin]\n> Ambiguous\n\n" +
        "> Quoted paragraph\n>\n> > [!margin]\n> > Nested\n\n" +
        "Paragraph\n\n> [!margin] Title only\n\n" +
        "==Unrelated==\n\n> [!tip]\n> Regular callout",
      wrapped,
    );
    expect(tags("aside")).toHaveLength(0);
    expect(tags("mark").map((mark) => mark.properties.dataInk)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    const callouts = tags("div").filter((el) => el.properties.dataCallout);
    expect(callouts).toHaveLength(5);
    for (const [index, content] of [
      "Detached",
      "Ambiguous",
      "Nested",
      "Title only",
      "Regular callout",
    ].entries()) {
      expect(JSON.stringify(callouts[index])).toContain(content);
    }
    expect(file.messages.some((m) => m.reason.includes("Multiple highlights"))).toBe(true);
  });
});
