import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHideCss, fillTokens, mergeConfig, resolveUrl } from '../src/config.ts';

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

test('tokens are escaped', () => {
  assert.equal(fillTokens('{webTitle}|{userName}|{other}', site), 'A &#38; B|&#60;b&#62;Kim&#60;/b&#62;|{other}');
});

test('hide CSS keeps our own content visible inside the region', () => {
  const css = (content: object): string =>
    buildHideCss(mergeConfig({ hide: ['leftNav'], selectors: { leftNav: '#a, #b' }, content: content as never }));
  assert.equal(css({}), ':is(#a, #b) { display: none !important; }');
  assert.equal(css({ leftNav: [{ type: 'html', html: 'x' }] }), ':is(#a, #b) > :not([data-spse-shell]) { display: none !important; }');
});
