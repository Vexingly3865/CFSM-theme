import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

// Load the real character atlas imports through Vite. No HTTP listener or backend.
let vite, theme, cast, assignServerCharacters;
const attrs = new Map();
const styles = new Map();
const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

before(async () => {
  vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'error',
  });
  const { useTheme } = await vite.ssrLoadModule('/src/composables/useTheme.js');
  theme = useTheme();
  cast = (await vite.ssrLoadModule('/src/utils/p5Assets.js')).P5_CHARACTER_LIST;
  ({ assignServerCharacters } = await vite.ssrLoadModule('/src/utils/serverCharacters.js'));
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => null },
  });
  globalThis.document = {
    documentElement: {
      setAttribute: (name, value) => attrs.set(name, value),
      style: { setProperty: (name, value) => styles.set(name, value) },
    },
    querySelector: () => null,
  };
});

after(async () => {
  delete globalThis.document;
  if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
  else delete globalThis.localStorage;
  await vite?.close();
});

test('all ten themes affect the page root without changing node art, site background or data', t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected request'); });
  theme.initThemeFromConfig({ preferred_theme: 'light', background_image: './assets/custom.webp' });
  assert.equal(attrs.get('data-character'), 'joker');
  assert.equal(cast.length, 10);
  const views = cast.map((_, i) => ({ uid: 'site:' + i }));
  const assignments = assignServerCharacters(views);
  assert.equal(new Set(assignments.values()).size, 10);
  for (const { id } of cast) {
    theme.setTemporaryCharacter(id);
    assert.equal(theme.activeCharacter.value.id, id);
    assert.equal(attrs.get('data-character'), id);
    assert.equal(attrs.get('data-theme'), 'light');
    assert.equal(attrs.get('data-bg-source'), 'backend');
    assert.equal(styles.get('--p5-bg-image'), 'url("./assets/custom.webp")');
    assert.deepEqual(assignServerCharacters(views), assignments);
  }
  theme.toggleColorScheme();
  assert.equal(attrs.get('data-theme'), 'dark');
  assert.equal(attrs.get('data-character'), cast.at(-1).id);
  theme.setTemporaryCharacter(null);
  assert.equal(attrs.get('data-character'), 'joker');
  assert.equal(theme.hasTemporaryCharacter.value, false);
  assert.equal(fetch.mock.callCount(), 0);
});

test('preview, cancel and failed saves preserve the temporary theme and the last site default', async t => {
  theme.initThemeFromConfig({ theme_options: { heroCharacter: 'oracle' } });
  theme.setTemporaryCharacter('fox');
  theme.previewDefaultCharacter('skull');
  assert.equal(attrs.get('data-character'), 'skull');
  assert.equal(theme.savedCharacter.value, 'oracle');
  theme.previewDefaultCharacter(null);
  assert.equal(attrs.get('data-character'), 'fox');
  theme.previewDefaultCharacter('queen');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: false }));
  await assert.rejects(theme.persistThemeOptions('queen'));
  theme.previewDefaultCharacter(null);
  assert.equal(attrs.get('data-character'), 'fox');
  theme.setTemporaryCharacter(null);
  assert.equal(attrs.get('data-character'), 'oracle');
});

test('setting the default changes only heroCharacter and reloads with the full theme', async t => {
  const existing = { heroCharacter: 'joker', costPremiums: { n: { amount: 10 } }, extra: 'preserved' };
  theme.initThemeFromConfig({ theme_options: existing });
  theme.setTemporaryCharacter('crow');
  theme.previewDefaultCharacter('noir');
  let saved;
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/theme_options');
    assert.equal(options.method, 'POST');
    saved = JSON.parse(options.body);
    return Response.json({ success: true });
  });
  await theme.persistThemeOptions('noir');
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(saved, { theme_options: { ...existing, heroCharacter: 'noir' } });
  assert.equal(theme.hasTemporaryCharacter.value, false);
  assert.equal(attrs.get('data-character'), 'noir');
  theme.setTemporaryCharacter('mona');
  theme.initThemeFromConfig(saved);
  assert.equal(attrs.get('data-character'), 'noir');
  theme.initThemeFromConfig({ theme_options: { heroCharacter: '__proto__' } });
  assert.equal(attrs.get('data-character'), 'joker');
  await assert.rejects(theme.persistThemeOptions('unknown'));
  assert.equal(fetch.mock.callCount(), 1);
});
