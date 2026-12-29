import DOMPurify from 'dompurify';
import { Component, Suspense, use, useMemo, type ReactNode } from 'react';
import { fileAddresses, fillTokens, resolveUrl, type ContentItem, type SiteInfo } from './config.ts';
import { registry } from './registry.ts';
import { SiteContext, useSite } from './site.ts';

export function Region({ items, site }: { items: ContentItem[]; site: SiteInfo }) {
  return (
    <SiteContext value={site}>
      {items.map((item, index) => (
        // One broken item must not take down the rest of the region.
        <ItemBoundary key={index} label={describe(item)}>
          <Suspense fallback={null}>
            <Item item={item} />
          </Suspense>
        </ItemBoundary>
      ))}
    </SiteContext>
  );
}

function Item({ item }: { item: ContentItem }) {
  const site = useSite();
  switch (item.type) {
    case 'html':
      return <Html html={item.html} />;
    case 'htmlFile':
      return <Html html={use(loadText(resolveUrl(item.url, site), site))} />;
    case 'component': {
      const Registered = Object.hasOwn(registry, item.name) ? registry[item.name] : undefined;
      if (!Registered) {
        throw new Error(`unknown component; available: ${Object.keys(registry).join(', ')}`);
      }
      return <Registered {...item.props} />;
    }
    default:
      throw new Error('"type" must be html, htmlFile or component');
  }
}

function Html({ html }: { html: string }) {
  const site = useSite();
  // Sanitized because people who can edit Site Assets are often not allowed to run script.
  // Anything that needs behaviour belongs in a registered component.
  const clean = useMemo(
    () => DOMPurify.sanitize(fillTokens(html, site), { ADD_ATTR: ['target'], FORCE_BODY: true }),
    [html, site]
  );
  return <div className="spse-html" dangerouslySetInnerHTML={{ __html: clean }} />;
}

const texts = new Map<string, Promise<string>>();

/** use() needs the same promise on every render, so requests are kept for the page's lifetime. */
function loadText(url: string, site: SiteInfo): Promise<string> {
  let text = texts.get(url);
  if (!text) {
    text = fetchText(url, site);
    texts.set(url, text);
  }
  return text;
}

export async function fetchText(url: string, site: SiteInfo): Promise<string> {
  let problem = '';
  for (const address of fileAddresses(url, site, location.href)) {
    const response = await fetch(address, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) {
      problem = `HTTP ${response.status}`;
      continue;
    }
    const text = await response.text();
    // Only the REST API is certain to return the file itself.
    if (address.includes('/_api/') || !/^\s*<!doctype/i.test(text)) return text;
    problem = 'a web page instead of the file';
  }
  throw new Error(`${url} returned ${problem}`);
}

function describe(item: ContentItem): string {
  if (item?.type === 'component') return `component "${item.name}"`;
  if (item?.type === 'htmlFile') return `htmlFile "${item.url}"`;
  return `item of type "${item?.type}"`;
}

class ItemBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error(`[spse-shell] Could not show ${this.props.label}:`, error);
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
