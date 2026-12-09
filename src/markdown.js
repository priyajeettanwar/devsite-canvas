import { fromMarkdown } from 'mdast-util-from-markdown';
import { toMarkdown } from 'mdast-util-to-markdown';
import { getCardOrder, safeUrl, validatePage } from './model.js';

const UNSAFE_TITLE = /[:<>&\n\r]|\s#|---|^[-?[\\\]{}#|>!%@`*,'"]/;
const CODE_LANGUAGE = /^[A-Za-z0-9_+#.-]*$/;
const markdownOptions = {
  resourceLink: true,
  extensions: [{
    unsafe: [
      // Preserve CommonMark text when the connector adds MDX and table syntax.
      ...['{', '}', '|', '~'].map((character) => ({
        character,
        notInConstruct: ['codeFencedLangGraveAccent', 'codeFencedLangTilde'],
      })),
      { character: 'i', after: 'mport(?:[ \\t]|$)', atBreak: true },
      { character: 'e', after: 'xport(?:[ \\t]|$)', atBreak: true },
    ],
  }],
};

const textNode = (value) => ({ type: 'text', value });
const paragraph = (...children) => ({ type: 'paragraph', children });
const heading = (depth, value) => ({ type: 'heading', depth, children: [textNode(value)] });
const serialize = (node, options = {}) => toMarkdown(node, { ...markdownOptions, ...options }).trimEnd();

/**
 * Converts a Canvas page into Markdown for the DevSite connector.
 * @returns {{ markdown: string, errors: string[], warnings: string[] }}
 */
export function exportMarkdown(page) {
  const errors = validatePage(page, true);
  if (errors.length) return { markdown: '', errors, warnings: [] };
  const warnings = new Set();
  const blocks = [];

  const title = page.title.trim();
  if (UNSAFE_TITLE.test(title)) {
    errors.push('Use a single-line page title without :, <, >, &, ---, or a # after a space. Start it with a letter or number rather than a Markdown or YAML marker.');
  }

  const singleLine = (value, label) => {
    if (/[\r\n]/.test(value)) errors.push(`${label} must be a single line.`);
    if (value.includes('<')) errors.push(`${label} can't contain <.`);
    return value.trim();
  };

  function assetUrl(url, label, image = false) {
    const value = url.trim();
    if (!safeUrl(value) || /[<>]/.test(value)) {
      errors.push(`${label} needs a valid web address or content path.`);
    }
    if (image && !/^https?:\/\//i.test(value)) {
      warnings.add(`${label} uses ${value}. Copy the image to the matching path in the DevDocs content repository or use a full URL.`);
    }
    return value.replace(/ /g, '%20').replace(/^https?:\/\//i, (scheme) => scheme.toLowerCase());
  }

  const imageContent = (src, alt, label) => paragraph({
    type: 'image',
    url: assetUrl(src, label, true),
    alt: singleLine(alt, `${label} alternative text`),
  });
  const linkContent = (text, href, label) => paragraph({
    type: 'link',
    url: assetUrl(href, label),
    children: [textNode(singleLine(text, `${label} text`))],
  });

  function checkCode(node, label) {
    if (!CODE_LANGUAGE.test(node.lang || '')) errors.push(`${label} has an unsupported code language label.`);
  }

  function markdownContent(value, label) {
    const { children } = fromMarkdown(value);
    const definitions = new Map();
    function findDefinitions(node) {
      if (node.type === 'definition' && !definitions.has(node.identifier)) {
        definitions.set(node.identifier, node);
      }
      node.children?.forEach(findDefinitions);
    }
    // References in Canvas are local to the field, not shared across the page.
    children.forEach(findDefinitions);
    function normalize(node) {
      if (node.type === 'definition') return [];
      if (node.type === 'imageReference' || node.type === 'linkReference') {
        const definition = definitions.get(node.identifier);
        node = {
          ...node, type: node.type === 'imageReference' ? 'image' : 'link',
          url: definition.url, title: definition.title,
        };
      }
      if (node.type === 'html' || (node.type === 'text' && node.value.includes('<'))) {
        errors.push(`${label} can only use < inside code.`);
      }
      if (node.type === 'code') checkCode(node, label);
      if (node.type === 'link' || node.type === 'image') {
        node.url = assetUrl(node.url, `${label} ${node.type === 'image' ? 'image' : 'link'}`, node.type === 'image');
        if (node.title?.includes('<') || node.alt?.includes('<')) errors.push(`${label} can only use < inside code.`);
      }
      if (node.children) node.children = node.children.flatMap(normalize);
      return [node];
    }
    return children.flatMap(normalize);
  }

  function emit(tag, content = [], attributes = {}) {
    const entries = Object.entries({ ...(content.length ? { slots: content.map(([name]) => name).join(', ') } : {}), ...attributes });
    const options = entries.map(([key, value]) => ` ${key}="${value}"`).join('');
    // Keep adjacent lists distinct so each still occupies its own slot.
    const slots = content.map(([, node], index) => serialize(node, index % 2
      ? { bullet: '*', bulletOrdered: ')' } : { bullet: '-', bulletOrdered: '.' }));
    blocks.push(`<${tag}${options} variant="canvas-composed" />`, ...slots);
  }

  const richText = (value, label) => markdownContent(value, label)
    .map((node) => [node.type === 'paragraph' ? 'paragraph' : 'text', node]);

  function exportCard(node, attributes) {
    const { image, title: cardTitle, description, button, link } = node.parts;
    const label = `Card "${cardTitle?.text.trim() || 'Untitled card'}"`;
    const parts = [];
    for (const region of getCardOrder(node)) {
      if (region === 'image') parts.push(['image', imageContent(image.src, image.alt, `${label} image`)]);
      if (region === 'title') parts.push(['heading', heading(3, singleLine(cardTitle.text, `${label} title`))]);
      if (region === 'description') {
        const content = markdownContent(description.text, `${label} description`);
        if (content.length !== 1 || content[0].type !== 'paragraph') errors.push(`${label} description must be a single paragraph.`);
        parts.push(...content.map((part) => ['text', part]));
      }
      if (region === 'actions') {
        if (button) parts.push(['button', linkContent(button.text, button.href, `${label} button`)]);
        if (link) parts.push(['link', linkContent(link.text, link.href, `${label} link`)]);
      }
    }
    emit('CanvasCards', parts, { ...attributes, layout: node.layout });
  }

  let containerCount = 0;
  function visit(node, parent) {
    const attributes = parent ? { 'canvas-parent': parent } : {};
    switch (node.type) {
      case 'stack':
      case 'grid': {
        containerCount += 1;
        const id = `layout-${containerCount}`;
        if (node.type === 'stack') {
          emit('CanvasStack', [], { ...attributes, 'canvas-id': id, surface: node.surface });
        } else {
          emit('CanvasGrid', [], { ...attributes, 'canvas-id': id, columns: node.columns });
        }
        node.children.forEach((child) => visit(child, id));
        break;
      }
      case 'heading':
        emit('CanvasHeading', [['heading', heading(2, singleLine(node.text, 'Heading'))]], attributes);
        break;
      case 'text':
        emit('CanvasText', richText(node.text, 'Text'), attributes);
        break;
      case 'image':
        emit('CanvasImage', [['image', imageContent(node.src, node.alt, 'Image')]], attributes);
        break;
      case 'link':
        emit('CanvasLink', [['link', linkContent(node.text, node.href, 'Link')]], attributes);
        break;
      case 'code': {
        const code = { type: 'code', lang: node.language, value: node.text.replace(/\r\n?/g, '\n') };
        checkCode(code, 'Code');
        emit('CanvasCode', [['code', code]], attributes);
        break;
      }
      case 'card':
        exportCard(node, attributes);
        break;
      default:
        errors.push(`${node.type} can't be exported yet.`);
    }
  }

  emit('CanvasHeading', [['heading', heading(1, title)]]);
  visit(page.root);
  if (errors.length) return { markdown: '', errors: [...new Set(errors)], warnings: [] };
  const markdown = ['---', `title: ${title}`, '---', '', blocks.join('\n\n'), ''].join('\n');
  return { markdown, errors: [], warnings: [...warnings] };
}

export function markdownFileName(title) {
  const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${slug || 'devsite-page'}.md`;
}
