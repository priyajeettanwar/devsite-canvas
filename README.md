# DevSite Canvas

**Description:** A prototype for flexible developer-site authoring with reusable layouts and platform-controlled styling.

A standalone, local proof of concept for a developer-site authoring experience. The editor runs independently of DevSite and can export a page for the DevDocs delivery path. The example content and sample image are adapted from the local DevDocs Reference cards and columns examples.

## Run locally

Install Node.js and npm, then run these commands from the project directory:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For prerequisites, a walkthrough, and troubleshooting, see [HOW_TO_RUN.md](HOW_TO_RUN.md).

Select a stack or grid in **Structure**, add elements (including a configurable card), and select any element to edit it. Use **Save draft** to persist to this browser, **Open page** to view the saved draft through the same renderer, and **Export JSON** / **Import JSON** to move a page. Drafts are local to the browser and are not shared or published.

## Export to DevDocs

Choose **Export Markdown** and add the `.md` file to a DevDocs content repository. Preview it with a DevSite build that includes the `CanvasStack`, `CanvasGrid`, `CanvasHeading`, `CanvasText`, `CanvasImage`, `CanvasLink`, `CanvasCode`, and `CanvasCards` blocks. The existing connector handles those blocks without changes. Nested stacks, surfaces, and grids can mix any supported block types.

The export contains image references, not image files. For the example page, copy `public/assets/reference-column.jpg` to `src/pages/assets/reference-column.jpg` in the content repository, or use an absolute image URL. Card descriptions are limited to one Markdown paragraph. Use JSON, not Markdown, to reopen a page for editing in Canvas.

## Checks

```sh
npm test
npm run build
```

## What this proves

- Cards and image/text layouts are composed from the same stack, grid, image, heading, text and link primitives. Code is also supported.
- The author chooses from platform-owned surfaces and column counts; mobile grids collapse automatically. React Spectrum 2 powers editor controls and the surface colors use its style macro tokens.
- Page data is versioned independently of the React editor. Markdown in text elements is rendered without raw HTML. JSON imports reject unsupported structures and fields rather than discarding them.
- A configurable **Card** block shows a second approach: the platform defines named parts (image, title, description, link, button) and layouts (stacked, horizontal, centered); authors turn parts on or off, reorder visible regions, and pick a layout instead of requesting a new card component. Parts are named rather than positional, so removing one cannot shift content into the wrong place. In horizontal layout, the image stays in the left column while authors can reorder the content regions. Unknown parts or layouts are rejected, and a card needs a title or description.

## Boundaries

This is not a CMS or a production publishing system. It has no authentication, server storage, multi-user editing, revision history, accessibility certification, server-side enforcement, or migration/import of existing Markdown/MDX pages. The standalone page reads the saved local browser draft. Markdown export does not publish the page.

Drafts may be incomplete while editing; export validates the supported fields, URLs and image alternative text. Editor-side validation is not a security or policy boundary. A production service must independently validate and authorize every revision before publishing. The placeholder site chrome and approved surfaces demonstrate platform control, but are not an approved Adobe Developer site theme and have not been compared for visual parity. Not every interaction can be expressed with layout primitives; interactive features require maintained behavior.
