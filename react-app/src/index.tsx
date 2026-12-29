import { version } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { buildHideCss, mergeConfig, resolveUrl, usesDomMount, type ShellConfig, type ShellProperties, type SiteInfo } from './config.ts';
import { reportRegions } from './debug.ts';
import { fetchText, Region } from './Region.tsx';
import styles from './styles.css';

/** What the SPFx 1.5.1 extension passes in. Keep in step with spfx/src/react19-app.d.ts. */
export interface ShellHost {
  properties: ShellProperties;
  site: SiteInfo;
  /** Returns the SharePoint placeholder element, or undefined while the page does not have it. */
  getPlaceholder(region: 'header' | 'footer'): HTMLElement | undefined;
}

export interface ShellHandle {
  /** Call when SharePoint adds, replaces or removes placeholders. */
  refresh(): void;
  stop(): void;
}

export const reactVersion: string = version;

export function start(host: ShellHost): ShellHandle {
  const mode = new URLSearchParams(location.search).get('shell');
  if (mode === 'off') return { refresh: () => undefined, stop: () => undefined };

  let stopped = false;
  let running: { place(): void; stop(): void } | undefined;

  loadConfig(host)
    .then((config) => {
      if (stopped) return;
      running = run(config, host);
      // SharePoint draws its chrome in stages; give it time before reporting.
      if (mode === 'debug') setTimeout(() => reportRegions(config), 3000);
    })
    .catch((error) => console.error('[spse-shell] Invalid configuration, nothing was changed:', error));

  return {
    refresh: () => running?.place(),
    stop: () => {
      stopped = true;
      running?.stop();
    }
  };
}

async function loadConfig({ properties, site }: ShellHost): Promise<ShellConfig> {
  const { configUrl, ...inline } = properties ?? {};
  let file: Partial<ShellConfig> | undefined;
  if (configUrl) {
    const url = resolveUrl(configUrl, site);
    try {
      file = JSON.parse(await fetchText(url, site));
    } catch (error) {
      console.warn(`[spse-shell] Could not read ${url}; using inline settings only.`, error);
    }
  }
  const config = mergeConfig(file, inline);
  // Throws on a mistyped selector, before anything on the page has been touched.
  for (const selector of Object.values(config.selectors)) document.querySelector(selector);
  return config;
}

function run(config: ShellConfig, host: ShellHost): { place(): void; stop(): void } {
  const style = document.createElement('style');
  style.textContent = `${styles}\n${buildHideCss(config)}`;
  document.head.append(style);

  for (const region of config.hide) {
    if (!config.selectors[region]) {
      console.warn(`[spse-shell] Cannot hide "${region}": add a selector for it to the config.`);
    }
  }

  // Each region keeps one element for its lifetime; it is moved, never rebuilt, so state survives.
  const mounts = Object.entries(config.content)
    .filter(([, items]) => items.length > 0)
    .map(([region, items]) => {
      const element = document.createElement('div');
      element.dataset.spseShell = region;
      const root: Root = createRoot(element);
      root.render(<Region items={items} site={host.site} />);
      return { region, element, root };
    });

  const place = (): void => {
    for (const { region, element } of mounts) {
      const parent = usesDomMount(region)
        ? config.selectors[region] && document.querySelector(config.selectors[region])
        : host.getPlaceholder(region as 'header' | 'footer');
      if (parent && element.parentElement !== parent) parent.prepend(element);
    }
  };
  place();

  // SharePoint can rebuild these elements at any time, for example after in-page navigation.
  let observer: MutationObserver | undefined;
  if (mounts.some(({ region }) => usesDomMount(region))) {
    let queued = false;
    observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (observer) place();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  return {
    place,
    stop: () => {
      observer?.disconnect();
      observer = undefined;
      for (const { element, root } of mounts) {
        root.unmount();
        element.remove();
      }
      style.remove();
    }
  };
}
