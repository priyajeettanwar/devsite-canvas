# Run DevSite Canvas locally

## Prerequisites

- Node.js and npm. This project has been tested with Node.js 20.10.0 and npm 10.2.3.
- Network access to the npm registry for the initial dependency installation.
- A modern browser with JavaScript and local storage enabled.

## Start the editor

1. Open a terminal in the project directory, alongside `package.json`.
2. Install the exact dependencies from the lockfile:

   ```sh
   npm ci
   ```

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open the **Local** URL printed in the terminal. The server listens on `127.0.0.1`, so it is available only on the same machine. If the default port is busy, Vite may choose another port; use the URL it prints.
5. Press `Ctrl+C` in the terminal to stop the server.

## Try it

- Select a stack or grid under **Structure**, then add an element. Select an element to edit its properties or change its order.
- Choose **Save draft** to keep changes in this browser. Drafts are not automatically saved, shared, or published.
- Choose **Open page** to view the saved draft. Save first if you have unsaved changes.
- Use **Export JSON** and **Import JSON** to move prototype pages. Image URLs must still point to accessible images; the JSON export does not include image files.
- Use **Export Markdown** to generate a page for a DevDocs content repository. See [Export to DevDocs](README.md#export-to-devdocs) for the preview and image requirements.

## Test and preview a production build

```sh
npm test
npm run build
npm run preview
```

Open the URL printed by the preview command. The generated `dist/` folder is local build output and is not committed.

## Troubleshooting

- **`node` or `npm` not found:** install Node.js and npm, then open a new terminal.
- **Dependency installation fails:** check access to the npm registry, then run `npm ci` again from the project directory.
- **Port conflict:** use another port, for example `npm run dev -- --port 5174 --strictPort`. Choose a different port if that one is also occupied.
- **Draft seems missing:** browser storage is specific to the browser and URL origin, including the port. Return to the original URL or import a previously exported JSON file.

This prototype does not import Markdown files or publish to DevSite. Markdown can be written inside a text element.
