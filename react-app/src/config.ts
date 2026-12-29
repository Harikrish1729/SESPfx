/** One piece of content to show in a region. */
export type ContentItem =
  | { type: 'html'; html: string }
  | { type: 'htmlFile'; url: string }
  | { type: 'component'; name: string; props?: Record<string, unknown> };

export interface ShellConfig {
  /** Regions whose default SharePoint UI is hidden, e.g. ["header", "leftNav"]. */
  hide: string[];
  /** Region name -> CSS selector of the SharePoint element. Add your own names freely. */
  selectors: Record<string, string>;
  /** Region name -> what to show there. */
  content: Record<string, ContentItem[]>;
}

/** What an administrator supplies: any part of the config, inline and/or in a file. */
export type ShellProperties = Partial<ShellConfig> & { configUrl?: string };

export interface SiteInfo {
  webUrl: string;
  siteUrl: string;
  webTitle: string;
  userName: string;
}

/**
 * Only suiteBar is confirmed from Microsoft's SPFx 1.5.1 source. SharePoint does not document
 * the others and an update can change them. Check them on your farm with ?shell=debug and
 * override them through "selectors" in the config; no rebuild is needed.
 */
export const DEFAULT_SELECTORS: Record<string, string> = {
  suiteBar: '#SuiteNavPlaceHolder, #SuiteNavWrapper',
  header:
    '[data-automationid="SiteHeader"], [data-automation-id="SiteHeader"], #spSiteHeader, .ms-siteHeader-container, .ms-compositeHeader',
  footer:
    '[data-automationid="SiteFooter"], [data-automation-id="SiteFooter"], [data-automationid="simpleFooter"], [data-automation-id="simpleFooter"], #spSiteFooter',
  leftNav:
    '#spLeftNav, [data-automationid="LeftNav"], [data-automation-id="LeftNav"], .Files-leftNav, .ms-siteLeftNav, #spPageChromeAppDiv nav.ms-Nav'
};

/** Builds a complete config; later parts win. Selectors and content merge per region. */
export function mergeConfig(...parts: Array<Partial<ShellConfig> | undefined>): ShellConfig {
  const result: ShellConfig = { hide: [], selectors: { ...DEFAULT_SELECTORS }, content: {} };
  for (const part of parts) {
    if (!part) continue;
    if (part.hide !== undefined) {
      if (!Array.isArray(part.hide)) throw new Error('"hide" must be a list of region names');
      result.hide = part.hide;
    }
    Object.assign(result.selectors, part.selectors);
    for (const [region, items] of Object.entries(part.content ?? {})) {
      if (!Array.isArray(items)) throw new Error(`"content.${region}" must be a list`);
      result.content[region] = items;
    }
  }
  return result;
}

/** Expands ~site and ~sitecollection at the start of a URL. */
export function resolveUrl(url: string, site: SiteInfo): string {
  const trim = (base: string): string => base.replace(/\/$/, '');
  return url
    .replace(/^~sitecollection(?=\/|$)/i, () => trim(site.siteUrl))
    .replace(/^~site(?=\/|$)/i, () => trim(site.webUrl));
}

/**
 * Lists the addresses to try for a file in a SharePoint library, best first.
 * The REST API comes first because opening the file's own address can return a SharePoint page instead.
 */
export function fileAddresses(url: string, site: SiteInfo, base: string): string[] {
  const file = new URL(url, base);
  if (file.origin !== new URL(base).origin || /\/_(api|layouts|vti_bin)\//i.test(file.pathname)) return [file.href];

  const folder = (address: string): string => address.replace(/\/*$/, '/');
  // A file normally sits directly in a library, so its site is two levels up. The current sites cover subfolders.
  const webs = [new URL('../', new URL('./', file)).pathname];
  for (const web of [site.webUrl, site.siteUrl]) {
    const path = folder(new URL(web || '/', base).pathname);
    if (file.pathname.toLowerCase().startsWith(path.toLowerCase())) webs.push(path);
  }
  const name = file.pathname.replace(/'/g, "''");
  const rest = [...new Set(webs)].map((web) => `${file.origin}${web}_api/web/GetFileByServerRelativeUrl('${name}')/$value`);
  return [...rest, file.href];
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Replaces {webUrl}, {siteUrl}, {webTitle} and {userName} in HTML. */
export function fillTokens(html: string, site: SiteInfo): string {
  return html.replace(/\{(webUrl|siteUrl|webTitle|userName)\}/g, (_, key: keyof SiteInfo) =>
    escapeHtml(key === 'webUrl' || key === 'siteUrl' ? site[key].replace(/\/$/, '') : site[key])
  );
}

/** The stylesheet that hides the default UI. CSS keeps working when SharePoint re-renders. */
export function buildHideCss(config: ShellConfig): string {
  return config.hide
    .map((region) => {
      const selector = config.selectors[region];
      if (!selector) return '';
      // Our content for these regions sits inside the element, so hide only its other children.
      const keepOurs = usesDomMount(region) && config.content[region]?.length;
      const target = keepOurs ? `:is(${selector}) > :not([data-spse-shell])` : `:is(${selector})`;
      return `${target} { display: none !important; }`;
    })
    .join('\n');
}

/** header and footer use SharePoint's supported placeholders; every other region is a DOM mount. */
export function usesDomMount(region: string): boolean {
  return region !== 'header' && region !== 'footer';
}
