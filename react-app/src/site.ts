import { createContext, use } from 'react';
import { resolveUrl, type SiteInfo } from './config.ts';

export const SiteContext = createContext<SiteInfo>({ webUrl: '', siteUrl: '', webTitle: '', userName: '' });

/** Current site and user, for use inside your components. */
export const useSite = (): SiteInfo => use(SiteContext);

/** Returns a function that expands ~site and ~sitecollection. */
export function useResolveUrl(): (url: string) => string {
  const site = useSite();
  return (url) => resolveUrl(url, site);
}
