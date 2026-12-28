import type { ShellConfig } from './config.ts';

/** ?shell=debug: reports what each selector matches and lists candidates for new selectors. */
export function reportRegions(config: ShellConfig): void {
  const regions = new Set([...Object.keys(config.selectors), ...config.hide, ...Object.keys(config.content)]);
  console.log('[spse-shell] Regions. "matches" of 0 means the selector does not fit this page.');
  console.table(
    [...regions].map((region) => ({
      region,
      matches: config.selectors[region] ? document.querySelectorAll(config.selectors[region]).length : 0,
      hidden: config.hide.includes(region),
      items: config.content[region]?.length ?? 0,
      selector: config.selectors[region]
    }))
  );

  const candidates = document.querySelectorAll<HTMLElement>(
    'header, nav, footer, [role="banner"], [role="navigation"], [role="contentinfo"], ' +
      '[data-automationid], [data-automation-id], [data-sp-placeholder], body [id]'
  );
  console.log('[spse-shell] Large page elements you can use to write selectors:');
  console.table(
    [...candidates]
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ element, box }) => box.width >= 150 && box.height >= 30 && !element.closest('[data-spse-shell]'))
      .slice(0, 80)
      .map(({ element, box }) => ({
        tag: element.tagName.toLowerCase(),
        id: element.id,
        automationId: element.dataset.automationid ?? element.getAttribute('data-automation-id') ?? '',
        role: element.getAttribute('role') ?? '',
        class: (element.getAttribute('class') ?? '').slice(0, 80),
        box: `${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)},${Math.round(box.top)}`
      }))
  );
}
