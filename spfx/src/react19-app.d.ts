/** The script built from ../react-app. Keep in step with react-app/src/index.tsx. */
declare module 'react19-app' {
  export interface IShellHandle {
    refresh(): void;
    stop(): void;
  }

  export interface IShellHost {
    properties: {};
    site: { webUrl: string; siteUrl: string; webTitle: string; userName: string };
    getPlaceholder(region: 'header' | 'footer'): HTMLElement | undefined;
  }

  export const reactVersion: string;
  export function start(host: IShellHost): IShellHandle;
}
