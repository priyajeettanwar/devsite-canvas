export const TYPES = ['stack', 'grid', 'heading', 'text', 'image', 'link', 'code', 'card'];
export const CONTAINERS = ['stack', 'grid'];
export const SURFACES = ['plain', 'neutral', 'emphasized'];
export const STORAGE_KEY = 'devsite-composer-draft-v1';

// Cards expose named parts instead of positional slots, so removing one part cannot shift the others.
export const CARD_LAYOUTS = ['stacked', 'horizontal', 'centered'];
export const CARD_REGIONS = ['image', 'title', 'description', 'actions'];
export const CARD_PARTS = {
  image: { label: 'Image', fields: ['src', 'alt'], defaults: { src: '/assets/reference-column.jpg', alt: 'Reference example' } },
  title: { label: 'Title', fields: ['text'], defaults: { text: 'Card title' } },
  description: { label: 'Description', fields: ['text'], defaults: { text: 'A short description of this resource.' } },
  link: { label: 'Link', fields: ['text', 'href'], defaults: { text: 'Learn more', href: 'https://developer.adobe.com/' } },
  button: { label: 'Button', fields: ['text', 'href'], defaults: { text: 'Get started', href: 'https://developer.adobe.com/' } },
};

const card = (id, layout, partNames, overrides = {}) => {
  const parts = Object.fromEntries(partNames.map((name) => [name, { ...CARD_PARTS[name].defaults, ...overrides[name] }]));
  return { id, type: 'card', layout, order: getCardOrder({ parts }), parts };
};

function availableCardRegions(parts) {
  return CARD_REGIONS.filter((region) => region === 'actions'
    ? Boolean(parts?.link || parts?.button)
    : Boolean(parts?.[region]));
}

export function getCardOrder(node) {
  const available = availableCardRegions(node.parts);
  const savedOrder = Array.isArray(node.order) ? node.order : available;
  return [...savedOrder.filter((region, index) => available.includes(region) && savedOrder.indexOf(region) === index),
    ...available.filter((region) => !savedOrder.includes(region))];
}

export function moveCardRegion(node, region, direction) {
  if (node.type !== 'card') return node;
  const order = getCardOrder(node);
  const index = order.indexOf(region);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= order.length) return node;
  [order[index], order[target]] = [order[target], order[index]];
  return { ...node, order };
}

export function setCardPart(node, part, enabled) {
  if (node.type !== 'card' || !CARD_PARTS[part]) return node;
  const parts = { ...node.parts };
  if (enabled) parts[part] = parts[part] || { ...CARD_PARTS[part].defaults };
  else delete parts[part];
  const available = availableCardRegions(parts);
  const order = getCardOrder(node).filter((region) => available.includes(region));
  available.forEach((region) => {
    if (!order.includes(region)) order.push(region);
  });
  return { ...node, order, parts };
}

export function updateCardPart(node, part, patch) {
  if (node.type !== 'card' || !node.parts[part]) return node;
  return { ...node, parts: { ...node.parts, [part]: { ...node.parts[part], ...patch } } };
}

const stack = (id, children, surface = 'plain') => ({ id, type: 'stack', surface, children });
const grid = (id, children, columns = 3) => ({ id, type: 'grid', columns, children });
const heading = (id, text) => ({ id, type: 'heading', text });
const text = (id, text) => ({ id, type: 'text', text });
const image = (id) => ({ id, type: 'image', src: '/assets/reference-column.jpg', alt: 'Reference example' });
const link = (id, text) => ({ id, type: 'link', text, href: 'https://developer.adobe.com/' });

export function samplePage() {
  return {
    version: 1,
    title: 'Build something brilliant',
    root: stack('root', [
      stack('intro', [
        heading('intro-heading', 'A new way to compose'),
        text('intro-text', 'Create flexible developer experiences with shared building blocks and a consistent platform theme.'),
        link('intro-link', 'Explore Adobe Developer'),
      ], 'emphasized'),
      heading('config-heading', 'One card block, many variations'),
      text('config-text', 'Turn card parts on or off and choose a layout. The platform controls the styling.'),
      grid('config-grid', [
        card('config-card-full', 'stacked', ['image', 'title', 'description', 'link'], {
          title: { text: 'Featured resource' },
          description: { text: 'A card with an image, description and link.' },
        }),
        card('config-card-centered', 'centered', ['title', 'description', 'button'], {
          title: { text: 'Get started' },
          description: { text: 'A simpler variation with a button.' },
          button: { text: 'Explore docs' },
        }),
      ]),
    ]),
  };
}

export function createNode(type, id) {
  switch (type) {
    case 'stack': return stack(id, []);
    case 'grid': return grid(id, [], 2);
    case 'heading': return heading(id, 'New heading');
    case 'text': return text(id, 'Add your text here.');
    case 'image': return { id, type, src: '/assets/reference-column.jpg', alt: 'Reference example' };
    case 'link': return link(id, 'Learn more');
    case 'code': return { id, type, text: 'const hello = "world";', language: 'javascript' };
    case 'card': return card(id, 'stacked', ['image', 'title', 'description', 'link']);
    default: throw new Error(`Unknown element type: ${type}`);
  }
}

export function findNode(node, id) {
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function updateNode(node, id, update) {
  if (node.id === id) return update(node);
  if (!node.children) return node;
  return { ...node, children: node.children.map((child) => updateNode(child, id, update)) };
}

export function removeNode(node, id) {
  if (!node.children) return node;
  return {
    ...node,
    children: node.children.filter((child) => child.id !== id).map((child) => removeNode(child, id)),
  };
}

export function moveNode(node, id, direction) {
  if (!node.children) return node;
  const index = node.children.findIndex((child) => child.id === id);
  if (index !== -1) {
    const target = index + direction;
    if (target < 0 || target >= node.children.length) return node;
    const children = [...node.children];
    [children[index], children[target]] = [children[target], children[index]];
    return { ...node, children };
  }
  return { ...node, children: node.children.map((child) => moveNode(child, id, direction)) };
}

export function safeUrl(value) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value.trim().startsWith('//')) return false;
  try {
    return ['https:', 'http:'].includes(new URL(value, 'https://example.invalid/').protocol);
  } catch {
    return false;
  }
}

// Structural validation protects saved drafts and imports; content validation can run separately.
export function validatePage(page, complete = false) {
  const errors = [];
  const ids = new Set();
  let count = 0;
  if (!page || typeof page !== 'object' || page.version !== 1 || typeof page.title !== 'string') {
    return ['Invalid page or unsupported format version.'];
  }
  if (Object.keys(page).some((key) => !['version', 'title', 'root'].includes(key))) errors.push('Page contains unsupported fields.');
  if (complete && !page.title.trim()) errors.push('Page title is required.');
  function visit(node, depth) {
    if (!node || typeof node !== 'object' || !TYPES.includes(node.type)) {
      errors.push('Unsupported or invalid element.');
      return;
    }
    const fields = {
      stack: ['surface', 'children'], grid: ['columns', 'children'],
      heading: ['text'], text: ['text'], image: ['src', 'alt'],
      link: ['text', 'href'], code: ['text', 'language'], card: ['layout', 'order', 'parts'],
    };
    if (Object.keys(node).some((key) => !['id', 'type', ...fields[node.type]].includes(key))) errors.push(`${node.type} contains unsupported fields.`);
    count += 1;
    if (count > 300 || depth > 6) {
      errors.push('Page exceeds the supported size or nesting depth.');
      return;
    }
    if (typeof node.id !== 'string' || !node.id || ids.has(node.id)) errors.push('Element IDs must be unique.');
    ids.add(node.id);
    if (CONTAINERS.includes(node.type)) {
      if (!Array.isArray(node.children)) {
        errors.push(`${node.type} requires children.`);
        return;
      }
      if (node.type === 'stack' && !SURFACES.includes(node.surface)) errors.push('Unsupported surface.');
      if (node.type === 'grid' && ![2, 3, 4].includes(node.columns)) errors.push('Unsupported grid width.');
      node.children.forEach((child) => visit(child, depth + 1));
      return;
    }
    if ('children' in node) errors.push('Content elements cannot contain children.');
    if (node.type === 'card') {
      validateCard(node, complete, errors);
      return;
    }
    if (['heading', 'text', 'link', 'code'].includes(node.type) && typeof node.text !== 'string') errors.push(`${node.type} requires text.`);
    if (node.type === 'code' && typeof node.language !== 'string') errors.push('Code requires a language.');
    if (node.type === 'image' && (typeof node.src !== 'string' || typeof node.alt !== 'string')) errors.push('Image requires a source and alternative text.');
    if (node.type === 'link' && typeof node.href !== 'string') errors.push('Link requires a URL.');
    if (complete) {
      if (['heading', 'text', 'link', 'code'].includes(node.type) && typeof node.text === 'string' && !node.text.trim()) errors.push(`${node.type} text is required.`);
      if (node.type === 'image' && (!node.alt?.trim() || !safeUrl(node.src))) errors.push('Images need alternative text and a valid URL.');
      if (node.type === 'link' && !safeUrl(node.href)) errors.push('Links need a valid URL.');
    }
  }
  if (page.root?.type !== 'stack') errors.push('Page root must be a stack.');
  visit(page.root, 0);
  return [...new Set(errors)];
}

function validateCard(node, complete, errors) {
  if (!CARD_LAYOUTS.includes(node.layout)) errors.push('Unsupported card layout.');
  if (!node.parts || typeof node.parts !== 'object' || Array.isArray(node.parts)) {
    errors.push('Card requires parts.');
    return;
  }
  const names = Object.keys(node.parts);
  if (names.some((name) => !CARD_PARTS[name])) errors.push('Card contains unsupported parts.');
  if (node.order !== undefined) {
    const available = availableCardRegions(node.parts);
    if (!Array.isArray(node.order) || node.order.length !== available.length
      || new Set(node.order).size !== node.order.length
      || node.order.some((region) => !available.includes(region))) {
      errors.push('Card order must contain each visible region exactly once.');
    }
  }
  if (!names.some((name) => ['title', 'description'].includes(name))) errors.push('Card needs a title or description.');
  for (const name of names.filter((part) => CARD_PARTS[part])) {
    const part = node.parts[name];
    const { fields } = CARD_PARTS[name];
    if (!part || typeof part !== 'object' || Object.keys(part).some((key) => !fields.includes(key))
      || fields.some((field) => typeof part[field] !== 'string')) {
      errors.push(`Card ${name} is invalid.`);
      continue;
    }
    if (!complete) continue;
    if (fields.includes('text') && !part.text.trim()) errors.push(`Card ${name} text is required.`);
    if (name === 'image' && (!part.alt.trim() || !safeUrl(part.src))) errors.push('Images need alternative text and a valid URL.');
    if (fields.includes('href') && !safeUrl(part.href)) errors.push('Links need a valid URL.');
  }
}
