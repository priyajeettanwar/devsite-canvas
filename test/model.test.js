import test from 'node:test';
import assert from 'node:assert/strict';
import { createNode, findNode, moveNode, removeNode, safeUrl, samplePage, setCardPart, updateCardPart, updateNode, validatePage } from '../src/model.js';

test('example uses the same primitives for both layouts and survives a JSON round trip', () => {
  const page = samplePage();
  assert.deepEqual(validatePage(page, true), []);
  const restored = JSON.parse(JSON.stringify(page));
  assert.deepEqual(restored, page);
  assert.equal(findNode(restored.root, 'cards-grid').type, 'grid');
  assert.equal(findNode(restored.root, 'split-grid').type, 'grid');
});

test('editing, adding, reordering and removing nested content preserves other content', () => {
  const page = samplePage();
  let root = updateNode(page.root, 'card-0', (node) => ({ ...node, children: [...node.children, createNode('code', 'new-code')] }));
  root = updateNode(root, 'new-code', (node) => ({ ...node, text: 'const x = 1;' }));
  root = moveNode(root, 'new-code', -1);
  assert.equal(findNode(root, 'card-0').children.at(-2).id, 'new-code');
  root = removeNode(root, 'new-code');
  assert.equal(findNode(root, 'new-code'), null);
  assert.deepEqual(findNode(root, 'card-1'), findNode(page.root, 'card-1'));
  assert.deepEqual(validatePage({ ...page, root }, true), []);
});

test('unsupported data and duplicate IDs cannot be silently imported', () => {
  const page = samplePage();
  page.root.children.push({ id: 'intro', type: 'video', src: 'movie.mp4' });
  assert.ok(validatePage(page).length);
  page.root.children.pop();
  page.root.children.push({ id: 'intro', type: 'heading', text: 'Duplicate', extra: 'keep me' });
  assert.ok(validatePage(page).some((error) => error.includes('unique')));
  assert.ok(validatePage(page).some((error) => error.includes('unsupported fields')));
  page.version = 2;
  assert.ok(validatePage(page).some((error) => error.includes('version')));
});

test('safe links and images include relative URLs but reject executable schemes', () => {
  for (const url of ['/assets/example.jpg', 'assets/example.jpg', '../guide', '#section', 'https://example.com']) assert.equal(safeUrl(url), true, url);
  for (const url of ['javascript:alert(1)', 'data:text/html,test', '//evil.example', 'https:\\evil.example', '']) assert.equal(safeUrl(url), false, url);
  const page = samplePage();
  const image = findNode(page.root, 'split-image');
  image.alt = '';
  image.src = 'javascript:alert(1)';
  assert.ok(validatePage(page, true).some((error) => error.includes('Images')));
});

test('card parts are named, so removing one part leaves the others intact', () => {
  let node = createNode('card', 'c');
  node = updateCardPart(node, 'description', { text: 'Kept' });
  node = setCardPart(node, 'image', false);
  assert.equal(node.parts.image, undefined);
  assert.equal(node.parts.description.text, 'Kept');
  assert.equal(node.parts.link.text, 'Learn more');
  node = setCardPart(node, 'button', true);
  node = setCardPart(node, 'image', true);
  assert.equal(node.parts.button.text, 'Get started');
  assert.ok(node.parts.image.src);
  const page = samplePage();
  page.root.children.push(node);
  assert.deepEqual(validatePage(page, true), []);
});

test('cards reject unknown parts, unknown layouts, empty content and unsafe links', () => {
  const page = samplePage();
  const node = createNode('card', 'c');
  page.root.children.push(node);
  node.layout = 'diagonal';
  assert.ok(validatePage(page).some((e) => e.includes('layout')));
  node.layout = 'stacked';
  node.parts.video = { src: 'x.mp4' };
  assert.ok(validatePage(page).some((e) => e.includes('unsupported parts')));
  delete node.parts.video;
  node.parts.link.style = 'red';
  assert.ok(validatePage(page).some((e) => e.includes('Card link is invalid')));
  delete node.parts.link.style;
  node.parts.link.href = 'javascript:alert(1)';
  assert.ok(validatePage(page, true).some((e) => e.includes('Links')));
  node.parts.link.href = '/ok';
  delete node.parts.title;
  delete node.parts.description;
  assert.ok(validatePage(page).some((e) => e.includes('title or description')));
});
