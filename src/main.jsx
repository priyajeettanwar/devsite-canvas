import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from '@react-spectrum/s2/Provider';
import { Button } from '@react-spectrum/s2/Button';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Markdown from 'react-markdown';
import {
  CARD_LAYOUTS, CARD_PARTS, CONTAINERS, STORAGE_KEY, createNode, findNode, getCardOrder,
  moveCardRegion, moveNode, removeNode, safeUrl, samplePage, setCardPart, updateCardPart, updateNode, validatePage,
} from './model.js';
import { exportMarkdown, markdownFileName } from './markdown.js';
import './styles.css';

const surfaces = {
  plain: style({ backgroundColor: 'base', color: 'gray-900' }),
  neutral: style({ backgroundColor: 'gray-100', color: 'gray-900' }),
  emphasized: style({ backgroundColor: 'gray-200', color: 'gray-900' }),
};

function PageNode({ node }) {
  switch (node.type) {
    case 'stack':
      return <div className={`page-stack surface-${node.surface} ${surfaces[node.surface]}`}>
        {node.children.map((child) => <PageNode key={child.id} node={child} />)}
      </div>;
    case 'grid':
      return <div className={`page-grid columns-${node.columns}`}>
        {node.children.map((child) => <PageNode key={child.id} node={child} />)}
      </div>;
    case 'heading': return <h2>{node.text}</h2>;
    case 'text': return <div className="page-text"><Markdown skipHtml>{node.text}</Markdown></div>;
    case 'image': return safeUrl(node.src) ? <img className="page-image" src={node.src} alt={node.alt} /> : <p className="preview-warning">Add a valid image URL.</p>;
    case 'link': return safeUrl(node.href) ? <a className="page-link" href={node.href} target="_blank" rel="noreferrer">{node.text}</a> : <p className="preview-warning">Add a valid link URL.</p>;
    case 'code': return <pre><code>{node.text}</code></pre>;
    case 'card': return <CardBlock node={node} />;
    default: return <p className="preview-warning">Unsupported element.</p>;
  }
}

// The platform owns part styling; authors choose which parts appear, their order, and the layout.
function CardBlock({ node }) {
  const { image, title, description, link, button } = node.parts;
  const order = getCardOrder(node);
  const contentCount = order.filter((region) => region !== 'image').length;
  const action = (part, className) => (safeUrl(part.href)
    ? <a className={className} href={part.href} target="_blank" rel="noreferrer">{part.text}</a>
    : <p className="preview-warning">Add a valid link URL.</p>);
  const horizontalPosition = (region, index) => node.layout !== 'horizontal' || !image ? undefined
    : region === 'image'
      ? { gridColumn: 1, gridRow: `1 / span ${contentCount}` }
      : { gridColumn: 2, gridRow: order.slice(0, index + 1).filter((item) => item !== 'image').length };
  return <div className={`page-card card-${node.layout}${image ? ' card-with-image' : ''}`}>{order.map((region, index) => {
    const position = horizontalPosition(region, index);
    if (region === 'image') return image && (safeUrl(image.src)
      ? <img key={region} className="card-image" style={position} src={image.src} alt={image.alt} />
      : <p key={region} className="preview-warning" style={position}>Add a valid image URL.</p>);
    if (region === 'title') return title && <h3 key={region} className="card-content-part" style={position}>{title.text}</h3>;
    if (region === 'description') return description && <div key={region} className="card-content-part page-text" style={position}><Markdown skipHtml>{description.text}</Markdown></div>;
    if (region === 'actions') return <div key={region} className="card-content-part card-actions" style={position}>
      {button && action(button, 'card-button')}
      {link && action(link, 'page-link')}
    </div>;
    return null;
  })}</div>;
}

function CardInspector({ node, onChange }) {
  const order = getCardOrder(node);
  return <>
    <label className="field">Layout<select value={node.layout} onChange={(e) => onChange({ ...node, layout: e.target.value })}>
      {CARD_LAYOUTS.map((layout) => <option key={layout} value={layout}>{layout[0].toUpperCase() + layout.slice(1)}</option>)}
    </select></label>
    <fieldset className="part-toggles"><legend>Parts</legend>
      {Object.entries(CARD_PARTS).map(([name, { label }]) => <label key={name} className="part-toggle">
        <input type="checkbox" checked={Boolean(node.parts[name])} onChange={(e) => onChange(setCardPart(node, name, e.target.checked))} />{label}
      </label>)}
    </fieldset>
    <fieldset className="card-order"><legend>Card order</legend>
      {node.layout === 'horizontal' && <p className="hint">The image stays in the left column; arrange the content regions.</p>}
      {order.map((region, index) => {
        const label = region === 'actions' ? 'Actions' : CARD_PARTS[region].label;
        const locked = node.layout === 'horizontal' && region === 'image';
        return <div className="card-order-row" key={region}>
          <span>{label}{region === 'actions' && (node.parts.link && node.parts.button ? ' (link and button)' : '')}</span>
          <div>
            <button type="button" className="order-button" aria-label={`Move ${label.toLowerCase()} up`} disabled={locked || index === 0} onClick={() => onChange(moveCardRegion(node, region, -1))}>↑</button>
            <button type="button" className="order-button" aria-label={`Move ${label.toLowerCase()} down`} disabled={locked || index === order.length - 1} onClick={() => onChange(moveCardRegion(node, region, 1))}>↓</button>
          </div>
        </div>;
      })}
    </fieldset>
    {node.parts.image && <><TextField label="Image URL" value={node.parts.image.src} onChange={(src) => onChange(updateCardPart(node, 'image', { src }))} />
      <TextField label="Image alternative text" value={node.parts.image.alt} onChange={(alt) => onChange(updateCardPart(node, 'image', { alt }))} /></>}
    {node.parts.title && <TextField label="Title" value={node.parts.title.text} onChange={(text) => onChange(updateCardPart(node, 'title', { text }))} />}
    {node.parts.description && <label className="field">Description (Markdown supported)<textarea rows="4" value={node.parts.description.text} onChange={(e) => onChange(updateCardPart(node, 'description', { text: e.target.value }))} /></label>}
    {['button', 'link'].filter((name) => node.parts[name]).map((name) => <React.Fragment key={name}>
      <TextField label={`${CARD_PARTS[name].label} text`} value={node.parts[name].text} onChange={(text) => onChange(updateCardPart(node, name, { text }))} />
      <TextField label={`${CARD_PARTS[name].label} URL`} value={node.parts[name].href} onChange={(href) => onChange(updateCardPart(node, name, { href }))} />
    </React.Fragment>)}
  </>;
}

function Tree({ node, selected, onSelect, depth = 0 }) {
  return <li>
    <button className={`tree-item ${node.id === selected ? 'selected' : ''}`} onClick={() => onSelect(node.id)} style={{ paddingLeft: `${12 + depth * 14}px` }}>
      <span className="tree-icon">{CONTAINERS.includes(node.type) ? '▦' : '·'}</span>
      <span>{node.id === 'root' ? 'Page content' : node.type}</span>
      {node.type === 'heading' && <span className="tree-detail">{node.text}</span>}
      {node.type === 'card' && <span className="tree-detail">{node.parts.title?.text || node.layout}</span>}
    </button>
    {node.children?.length > 0 && <ul>{node.children.map((child) => <Tree key={child.id} node={child} selected={selected} onSelect={onSelect} depth={depth + 1} />)}</ul>}
  </li>;
}

function readDraft() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return { page: samplePage(), notice: 'Example page loaded. Save a draft to keep your changes in this browser.' };
    const page = JSON.parse(saved);
    const errors = validatePage(page);
    if (errors.length) return { page: samplePage(), notice: `Saved draft could not be opened: ${errors.join(' ')} It has not been overwritten.` };
    return { page, notice: 'Saved browser draft loaded.' };
  } catch (error) {
    return { page: samplePage(), notice: `Could not read the browser draft: ${error.message}. It has not been overwritten.` };
  }
}

function App() {
  const [initial] = useState(readDraft);
  const [page, setPage] = useState(initial.page);
  const [selectedId, setSelectedId] = useState(initial.page.root.id);
  const [notice, setNotice] = useState(initial.notice);
  const [dirty, setDirty] = useState(false);
  const [mobile, setMobile] = useState(false);
  const fileInput = useRef(null);
  const selected = findNode(page.root, selectedId) || page.root;
  const warnings = validatePage(page, true);

  useEffect(() => {
    const preventLoss = (event) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [dirty]);

  function changePage(next) {
    const errors = validatePage(next);
    if (errors.length) {
      setNotice(`Change not applied: ${errors.join(' ')}`);
      return false;
    }
    setPage(next);
    setDirty(true);
    return true;
  }

  function editNode(patch) {
    changePage({ ...page, root: updateNode(page.root, selected.id, (node) => ({ ...node, ...patch })) });
  }

  function add(type) {
    if (!CONTAINERS.includes(selected.type)) {
      setNotice('Select a stack or grid before adding an element.');
      return;
    }
    const node = createNode(type, crypto.randomUUID());
    if (changePage({ ...page, root: updateNode(page.root, selected.id, (parent) => ({ ...parent, children: [...parent.children, node] })) })) {
      setSelectedId(node.id);
      setNotice(`Added ${type}.`);
    }
  }

  function save() {
    const errors = validatePage(page);
    if (errors.length) return setNotice(`Draft not saved: ${errors.join(' ')}`);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(page));
      setDirty(false);
      setNotice('Draft saved in this browser. It is not published or shared.');
    } catch (error) {
      setNotice(`Draft not saved: ${error.message}`);
    }
  }

  function download() {
    const errors = validatePage(page, true);
    if (errors.length) return setNotice(`Fix these before export: ${errors.join(' ')}`);
    const blob = new Blob([JSON.stringify(page, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devsite-page.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Page exported as JSON. This is not a published DevSite page.');
  }

  function downloadMarkdown() {
    const { markdown, errors, warnings } = exportMarkdown(page);
    if (errors.length) return setNotice(`Markdown not exported: ${errors.join(' ')}`);
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = markdownFileName(page.title);
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`DevDocs Markdown exported. Preview it with a DevSite build that includes the Canvas blocks.${warnings.length ? ` Check: ${warnings.join(' ')}` : ''}`);
  }

  async function importPage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error('File is larger than 1 MB.');
      const imported = JSON.parse(await file.text());
      const errors = validatePage(imported);
      if (errors.length) throw new Error(errors.join(' '));
      if (dirty && !window.confirm('Replace your unsaved changes with the imported page?')) return;
      setPage(imported);
      setSelectedId(imported.root.id);
      setDirty(true);
      setNotice('Page imported. Save the draft to keep it in this browser.');
    } catch (error) {
      setNotice(`Import failed; your current page was not changed: ${error.message}`);
    }
  }

  function reset() {
    if (!window.confirm('Replace the current page with the example? Your saved draft is unchanged until you save again.')) return;
    const example = samplePage();
    setPage(example);
    setSelectedId(example.root.id);
    setDirty(true);
    setNotice('Example restored. Save to replace the browser draft.');
  }

  return <div className="app">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">D</span><div><strong>DevSite Canvas</strong><span>AUTHORING PROTOTYPE</span></div></div>
      <div className="top-actions">
        <span className="draft-badge">{dirty ? 'Unsaved changes' : 'Local draft'}</span>
        <Button variant="secondary" onPress={() => {
          if (dirty) return setNotice('Save the draft before opening the standalone page.');
          window.open(`${window.location.pathname}?view=page`, '_blank', 'noopener,noreferrer');
        }}>Open page</Button>
        <Button variant="secondary" onPress={() => fileInput.current?.click()}>Import JSON</Button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importPage} />
        <Button variant="secondary" onPress={download}>Export JSON</Button>
        <Button variant="secondary" onPress={downloadMarkdown}>Export Markdown</Button>
        <Button variant="primary" onPress={save}>Save draft</Button>
      </div>
    </header>
    <div className="workspace">
      <aside className="sidebar">
        <div className="sidebar-heading"><div><span className="eyebrow">YOUR PAGE</span><h2>Structure</h2></div><span className="count">01</span></div>
        <p className="hint">Select an element to edit it. Select a stack or grid to add content.</p>
        <ul className="tree"><Tree node={page.root} selected={selected.id} onSelect={setSelectedId} /></ul>
        <div className="sidebar-footer"><Button variant="secondary" onPress={reset}>Restore example</Button></div>
      </aside>
      <main className="center">
        <div className="canvas-heading">
          <div><span className="eyebrow">LIVE PREVIEW</span><h1>{page.title || 'Untitled page'}</h1><p>One renderer. Your content, your composition.</p></div>
          <div className="viewport-toggle" aria-label="Preview width">
            <button className={!mobile ? 'active' : ''} onClick={() => setMobile(false)} aria-pressed={!mobile}>Desktop</button>
            <button className={mobile ? 'active' : ''} onClick={() => setMobile(true)} aria-pressed={mobile}>Mobile</button>
          </div>
        </div>
        <div className="canvas-area"><div className={`page-frame ${mobile ? 'mobile' : ''}`}>
          <div className="site-header"><span className="site-logo">Adobe <b>Developer</b></span><span>Documentation &nbsp; / &nbsp; Resources</span></div>
          <div className="page-container"><article className="rendered-page"><h1>{page.title}</h1><PageNode node={page.root} /></article></div>
          <footer className="site-footer">Developer experiences, composed with care.</footer>
        </div></div>
      </main>
      <aside className="inspector">
        <span className="eyebrow">PROPERTIES</span>
        <h2>{selected.id === page.root.id ? 'Page' : selected.type[0].toUpperCase() + selected.type.slice(1)}</h2>
        <p className="hint">Appearance options are set by the platform theme.</p>
        {selected.id === page.root.id && <TextField label="Page title" value={page.title} onChange={(title) => changePage({ ...page, title })} />}
        {selected.type === 'stack' && <label className="field">Surface<select value={selected.surface} onChange={(e) => editNode({ surface: e.target.value })}><option value="plain">Plain</option><option value="neutral">Neutral</option><option value="emphasized">Emphasized</option></select></label>}
        {selected.type === 'grid' && <label className="field">Columns<select value={selected.columns} onChange={(e) => editNode({ columns: Number(e.target.value) })}><option value="2">Two</option><option value="3">Three</option><option value="4">Four</option></select></label>}
        {['heading', 'link'].includes(selected.type) && <TextField label={selected.type === 'heading' ? 'Heading' : 'Link text'} value={selected.text} onChange={(text) => editNode({ text })} />}
        {['text', 'code'].includes(selected.type) && <label className="field">{selected.type === 'text' ? 'Text (Markdown supported)' : 'Code'}<textarea rows="7" value={selected.text} onChange={(e) => editNode({ text: e.target.value })} /></label>}
        {selected.type === 'code' && <TextField label="Language label" value={selected.language} onChange={(language) => editNode({ language })} />}
        {selected.type === 'image' && <><TextField label="Image URL" value={selected.src} onChange={(src) => editNode({ src })} /><TextField label="Alternative text" value={selected.alt} onChange={(alt) => editNode({ alt })} /></>}
        {selected.type === 'link' && <TextField label="Link URL" value={selected.href} onChange={(href) => editNode({ href })} />}
        {selected.type === 'card' && <CardInspector node={selected} onChange={(next) => changePage({ ...page, root: updateNode(page.root, selected.id, () => next) })} />}
        {selected.id !== page.root.id && <div className="node-actions">
          <Button variant="secondary" onPress={() => changePage({ ...page, root: moveNode(page.root, selected.id, -1) })}>Move up</Button>
          <Button variant="secondary" onPress={() => changePage({ ...page, root: moveNode(page.root, selected.id, 1) })}>Move down</Button>
          <Button variant="negative" onPress={() => { if (window.confirm(`Remove this ${selected.type} and its contents?`)) { changePage({ ...page, root: removeNode(page.root, selected.id) }); setSelectedId(page.root.id); } }}>Remove</Button>
        </div>}
        {CONTAINERS.includes(selected.type) && <div className="add-section"><h3>Add to {selected.id === page.root.id ? 'page' : selected.type}</h3>
          <div className="add-grid">{['stack', 'grid', 'card', 'heading', 'text', 'image', 'link', 'code'].map((type) => <button key={type} onClick={() => add(type)}><span>＋</span>{type}</button>)}</div>
        </div>}
        <div className="validation"><strong>{warnings.length ? 'Needs attention' : 'Ready to export'}</strong>{warnings.map((warning) => <p key={warning}>{warning}</p>)}{!warnings.length && <p>Platform rules passed for this prototype.</p>}</div>
      </aside>
    </div>
    <div role="status" aria-live="polite" className="statusbar"><span className="status-dot" />{notice}</div>
  </div>;
}

function StandalonePage() {
  const { page, notice } = readDraft();
  return <div className="standalone">
    <div className="site-header"><span className="site-logo">Adobe <b>Developer</b></span><span>Prototype page</span></div>
    <div className="page-container"><article className="rendered-page"><h1>{page.title}</h1><PageNode node={page.root} /></article></div>
    <footer className="site-footer">{notice}</footer>
  </div>;
}

const standalone = new URLSearchParams(window.location.search).get('view') === 'page';
createRoot(document.getElementById('root')).render(<Provider colorScheme="light">{standalone ? <StandalonePage /> : <App />}</Provider>);
