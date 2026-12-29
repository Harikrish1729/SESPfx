import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHideCss, fileAddresses, fillTokens, mergeConfig, resolveUrl } from '../src/config.ts';

const site = { webUrl: 'https://sp/sites/a/sub', siteUrl: 'https://sp/sites/a', webTitle: 'A & B', userName: '<b>Kim</b>' };

test('later config wins, per region', () => {
  const config = mergeConfig(
    { hide: ['header'], selectors: { header: '.a' }, content: { header: [], footer: [{ type: 'html', html: 'x' }] } },
    { hide: ['footer'], selectors: { mine: '.b' } }
  );
  assert.deepEqual(config.hide, ['footer']);
  assert.equal(config.selectors.header, '.a');
  assert.equal(config.selectors.mine, '.b');
  assert.ok(config.selectors.leftNav);
  assert.equal(config.content.footer.length, 1);
});

test('wrong shapes are rejected', () => {
  assert.throws(() => mergeConfig({ hide: 'header' } as never), /"hide" must be a list/);
  assert.throws(() => mergeConfig({ content: { header: {} } } as never), /"content.header" must be a list/);
});

test('URL prefixes', () => {
  assert.equal(resolveUrl('~site/a.html', site), 'https://sp/sites/a/sub/a.html');
  assert.equal(resolveUrl('~sitecollection/a.html', site), 'https://sp/sites/a/a.html');
  assert.equal(resolveUrl('~sitecollection/a.html', { ...site, siteUrl: '/' }), '/a.html');
  assert.equal(resolveUrl('/x/~site/a', site), '/x/~site/a');
});

test('library files are read through the REST API of their own site first', () => {
  const page = 'https://sp/sites/a/sub/SitePages/Home.aspx';
  const rest = (web: string, file: string): string => `https://sp${web}/_api/web/GetFileByServerRelativeUrl('${file}')/$value`;
  const file = '/sites/a/SiteAssets/c.json';
  assert.deepEqual(fileAddresses(`https://sp${file}`, site, page), [rest('/sites/a', file), `https://sp${file}`]);
  // Another site collection, from a root site
  const root = { ...site, webUrl: 'https://sp', siteUrl: 'https://sp' };
  const hub = '/sites/hub/SiteAssets/c.json';
  assert.deepEqual(fileAddresses(hub, root, page), [rest('/sites/hub', hub), rest('', hub), `https://sp${hub}`]);
  // In a subfolder, and with an apostrophe
  assert.ok(fileAddresses('/sites/a/SiteAssets/x/c.json', site, page).includes(rest('/sites/a', '/sites/a/SiteAssets/x/c.json')));
  assert.equal(fileAddresses("/SiteAssets/it's.html", root, page)[0], rest('', "/SiteAssets/it''s.html"));
});

test('other addresses are used as they are', () => {
  for (const url of ["https://sp/_api/web/GetFileByServerRelativeUrl('/SiteAssets/c.json')/$value", 'https://other/c.json']) {
    assert.deepEqual(fileAddresses(url, site, 'https://sp/a'), [url]);
  }
});

test('tokens are escaped', () => {
  assert.equal(fillTokens('{webTitle}|{userName}|{other}', site), 'A &#38; B|&#60;b&#62;Kim&#60;/b&#62;|{other}');
});

test('hide CSS keeps our own content visible inside the region', () => {
  const css = (content: object): string =>
    buildHideCss(mergeConfig({ hide: ['leftNav'], selectors: { leftNav: '#a, #b' }, content: content as never }));
  assert.equal(css({}), ':is(#a, #b) { display: none !important; }');
  assert.equal(css({ leftNav: [{ type: 'html', html: 'x' }] }), ':is(#a, #b) > :not([data-spse-shell]) { display: none !important; }');
});
