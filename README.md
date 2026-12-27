# Rough Notation for Quartz

Adds author-written margin notes to Quartz **5.1+**. Notes are rendered as ordinary inline asides with links in both directions. On annotated pages, a small loader enhances the notes with hand-drawn ink and places them in the margin when space permits. With JavaScript disabled or without enough room, the notes stay inline.

## Configure Quartz

Enable `@quartz-community/obsidian-flavored-markdown` using that exact source in `quartz.config.yaml`, then add this plugin as a transformer. For a built checkout adjacent to your site:

```yaml
- source: ../quartz-rough-notation
  enabled: true
  options:
    authorLabel: "Author’s note"
    noteLabel: "Read margin note"
    backLabel: "Return to passage"
```

All three labels are optional; the example shows the defaults. Localize them for your site. `authorLabel` is used when the callout has no title. The other two labels name the links for assistive technology.

The default order is **41**, after stock Quartz's Obsidian Flavored Markdown transformer (40). If you override orders, place this plugin after Obsidian Flavored Markdown and after any transform whose markup it consumes. For example, a site running Obsidian Flavored Markdown at 30 and a bidi transform at 35 can set `order: 36`.

## Write a note in Obsidian

Place a top-level `margin` callout immediately after the paragraph it annotates:

```markdown
Rereading can give a sentence ==a new meaning==.

> [!margin] 2026-12-27
> Did the text change, or did the reader?
```

For ink without a note, put `{style}` immediately after the closing `==`. For a note, put the style after `margin|` in the callout. Both forms accept `underline`, `circle`, `box`, `highlight`, `strike-through`, `crossed-off`, and `bracket`. Plain `==highlights==` without a callout stay unchanged.

```markdown
==Read=={underline group=steps} then ==consider=={circle group=steps duration=1200}.

==Keep this=={box color=teal stroke=2 iterations=2 padding=5 animate=false}.

An ==earlier draft== of the sentence.

> [!margin|strike-through color=red] Revision
> This wording has changed.

This whole paragraph needs context.

> [!margin|bracket brackets=left,right padding=8] Context
> No highlight is needed to bracket a paragraph.
```

| Option | Values |
| --- | --- |
| `color` | Named CSS color or hex literal. |
| `duration` | 0–60000 milliseconds. Zero draws immediately. |
| `stroke` | 0.1–32 pixels. |
| `iterations` | 1–10 strokes. |
| `padding` | 0–100 pixels. |
| `brackets` | Comma-separated `left`, `right`, `top`, `bottom` without spaces. Defaults to `right`. |
| `animate` | `true` or `false`. |
| `group` | A shared name using letters, digits, hyphens or underscores. The first visible animated member starts the group in document order. |

Ungrouped ink draws once when it enters view. Resizing does not replay the animation. Reduced motion or a missing Intersection Observer produces static ink. Without JavaScript the original highlight remains. This suffix syntax is a Quartz extension, not a native Obsidian preview feature.

`[!margin]` defaults to underline. A bracket callout targets the whole paragraph. Other notes without a highlight link to the paragraph without drawing over it. If several highlights are present, a single plain highlight takes priority over standalone ink. Ambiguous callouts remain in place with a warning. Unknown standalone styles stay literal; unknown callout styles fall back to underline.

## Style the annotated article

Override these properties on the article itself:

```css
article {
  --margin-width: 220px;
  --margin-gap: 40px;
  --margin-ink: var(--darkgray);
}
```

Keep width and gap in pixels; the client uses them to measure available space. Styles are scoped to plugin markup and do not resize sidebars or reserve a gutter. The current client uses the left gutter when it can do so without overlapping a sidebar. Reader-created notes and storage are not part of this release.

## Build and update

Maintainers run `npm run build` and include the generated `dist/` in each release commit. It contains the plugin entry and types, plus the browser module and its bundled library's MIT license. Quartz copies the browser files into `static/plugins/rough-notation/`; the module is imported from that directory only on annotated articles, without a CDN or separate client dependencies.

For a published Git release, add the repository at a release ref with `npx quartz plugin add github:eledah/quartz-rough-notation#TAG --as rough-notation`. If you track a branch instead, use `npx quartz plugin update rough-notation` to upgrade. For a pinned tag, change the ref in your Quartz config and run `npx quartz plugin install --from-config` before rebuilding. To replace the older local experiment, replace its config entry rather than enabling both plugins.
