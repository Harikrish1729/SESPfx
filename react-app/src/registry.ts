import type { ComponentType } from 'react';
import { Announcement } from './components/Announcement.tsx';
import { FooterLinks } from './components/FooterLinks.tsx';
import { SideMenu } from './components/SideMenu.tsx';

/**
 * Components that config can place with { "type": "component", "name": "..." }.
 * To add one: create it in ./components, add it here, then run build.cmd.
 */
export const registry: Record<string, ComponentType<any>> = {
  Announcement,
  FooterLinks,
  SideMenu
};
