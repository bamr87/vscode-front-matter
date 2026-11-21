// The Design workspace (ADR 0011): a site's design loaded from its settings
// and saved back through the settings endpoint as it is; the skins as radio
// cards with their contrast verdict in words; tokens overridden for every mode
// or for dark only, a colour as a colour input, a value the builder refuses
// said under its field while saving waits, a derived token read-only; a custom
// skin from a few colours; the specimen in a sandboxed frame styled by the
// generated stylesheet, under the page's nonce, in light or dark; the contrast
// report; the files a site takes; and what a person sees who may not manage
// the site, or has chosen none. The platform is a fake behind the real client.
import { MantineProvider } from '@mantine/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { catalog } from '@zer0/design';
import { theme } from '@zer0/tokens';
import { describe, expect, it, vi } from 'vitest';

import { DesignWorkspace, StudioProvider } from '../src';
import { fakePlatform, noStream, renderUi, Reply, testClient, type Handler } from '../../../test/harness';

const site = (overrides: Record<string, unknown> = {}) => ({
  id: 3,
  name: 'drsai',
  hostname: 'drsai.localhost',
  port: 80,
  is_default: false,
  root_page_id: 9,
  can_manage: true,
  managed: { key: 'drsai', checkout: 'sites/drsai', content_source: 'files', render: 'react', theme_tag: '', server: '', domains: [], deploy_target: '', last_synced_at: null, last_exported_at: null, last_doctor_at: null, errors: 0, warnings: 0 },
  pages: { total: 18, live: 16, drafts: 2 },
  files: 17,
  jobs: [],
  ...overrides,
});

const settings = (skin = '', design_tokens: Record<string, string> = {}) => ({ navigation: [], banned_patterns: [], brand_voice: '', skin, design_tokens });

/** A platform holding one site's settings: a PATCH is kept, and answered with what is now held. */
function platform(stored = settings(), extra: Record<string, Handler> = {}) {
  let held: Record<string, unknown> = stored;
  const saves: Record<string, unknown>[] = [];
  const fake = fakePlatform({
    'GET /api/v2/sites/': () => [site()],
    'GET /api/v2/sites/3/': () => site(),
    'GET /api/v2/sites/3/settings/': () => held,
    'PATCH /api/v2/sites/3/settings/': ({ body }) => {
      saves.push(body as Record<string, unknown>);
      held = { ...held, ...(body as object) };
      return held;
    },
    ...extra,
  });
  return { ...fake, saves };
}

const frame = () => screen.getByTitle(/^A specimen in this design/) as HTMLIFrameElement;
const framed = () => frame().getAttribute('srcdoc') ?? '';
const status = () => screen.getByRole('status', { name: 'This design' });
const openTab = async (name: string) => userEvent.click(screen.getByRole('tab', { name }));
const skin = (name: RegExp) => screen.findByRole('radio', { name });

describe('<DesignWorkspace>', () => {
  it('opens a site’s design as it is stored: the skin, the overrides, and what it keeps but does not use', async () => {
    const { api } = platform(settings('aqua', { 'color.link': '#0b5c7d', 'dark:color.bg': '#0b0a1e', accent: '#0af' }));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    expect(await screen.findByRole('heading', { name: 'The design of drsai' })).toBeInTheDocument();
    expect(await skin(/^Aqua: Cyan and teal Contrast passes in light and dark\.$/)).toBeChecked();
    expect(status()).toHaveTextContent('Aqua skin · 2 token overrides, 1 in dark only');
    expect(framed()).toContain('--zer0-color-link: #0b5c7d;');
    // An entry that is not a token is shown, and removed only when the person says.
    const kept = screen.getByText('Kept, but not used').closest('[role="alert"]') as HTMLElement;
    expect(within(kept).getByText('accent: #0af')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save design' })).toBeDisabled(); // nothing changed yet
  });

  it('lists every skin with its contrast verdict in words, picks one, previews it in dark and saves it', async () => {
    const { api, saves } = platform(settings('', { accent: '#0af' }));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    expect(await skin(/^Base tokens: .* Contrast fails: 3 pairs in light, 5 pairs in dark\.$/)).toBeChecked();
    expect(within(screen.getByRole('radiogroup', { name: 'Skin' })).getAllByRole('radio')).toHaveLength(10); // the base tokens and the nine built-in skins
    expect(await skin(/^bashOS: .* Contrast fails: 3 pairs in light\.$/)).not.toBeChecked();
    // The failing pairs are named, with their ratios — not shown by colour alone.
    expect(status()).toHaveTextContent('Contrast — Light: 3 of 10 pairs fail — on-primary on primary is 3.98:1, needs 4.5:1');

    await userEvent.click(await skin(/^Mint: Forest green/));
    expect(await skin(/^Mint/)).toBeChecked();
    expect(status()).toHaveTextContent('Mint skin · no token overrides · Not saved yet.');
    expect(status()).toHaveTextContent('Contrast — Light: all 10 pairs pass.');
    expect(framed()).toContain('<html lang="en" data-theme="light">');
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(framed()).toContain('<html lang="en" data-theme="dark">');
    expect(frame()).toHaveAttribute('title', 'A specimen in this design, dark');

    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    await waitFor(() => expect(status()).toHaveTextContent('Mint skin · no token overrides · Saved.'));
    expect(saves).toEqual([{ skin: 'mint', design_tokens: { accent: '#0af' } }]); // only the two fields, the unused entry kept
    expect(screen.getByRole('button', { name: 'Save design' })).toBeDisabled();
  });

  it('moves between skins with the arrow keys', async () => {
    const { api } = platform();
    renderUi(<DesignWorkspace siteId={3} />, { api });
    (await skin(/^Base tokens/)).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(await skin(/^Air/)).toBeChecked();
    expect(status()).toHaveTextContent('Air skin');
  });

  it('overrides a token for every mode or for dark only; a value the builder refuses is said in words and holds the save', async () => {
    const { api, saves } = platform(settings('aqua'));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Aqua/);
    await openTab('Tokens');
    await userEvent.click(screen.getByRole('button', { name: /^Corner radii/ }));
    const radius = await screen.findByRole('textbox', { name: 'radius, in every mode' });
    expect(radius).toHaveAttribute('placeholder', '0.375rem'); // what the design resolves to, until it is overridden
    await userEvent.type(radius, '8');
    expect(radius).toBeInvalid();
    expect(radius).toHaveAccessibleDescription(/^not a dimension: "8"\. Use px or rem/); // the builder's own check, under the field; the build's, in the status line
    expect(status()).toHaveTextContent('Not applied: radius: not a dimension: "8"');
    expect(status()).toHaveTextContent('Saving waits until the value marked below is fixed.');
    expect(screen.getByRole('button', { name: 'Save design' })).toBeDisabled();
    expect(framed()).toContain('--zer0-radius: 0.375rem;'); // the last design that built

    await userEvent.type(radius, 'px');
    expect(radius).toBeValid();
    expect(framed()).toContain('--zer0-radius: 8px;');
    expect(screen.getByRole('button', { name: /^Corner radii ?· 6 tokens, 1 overridden$/ })).toBeInTheDocument(); // (the test's name computation drops the space a browser keeps)

    // A colour is a colour input; dark only leaves light alone.
    const darkBg = screen.getByRole('textbox', { name: 'color.bg, in dark only' });
    await userEvent.type(darkBg, '#0b0a1e');
    expect(framed()).toMatch(/\[data-theme="dark"\], \[data-bs-theme="dark"\] \{[^}]*--zer0-color-bg: #0b0a1e;/);
    expect(framed()).toMatch(/:root, \[data-theme="light"\], \[data-bs-theme="light"\] \{[^}]*--zer0-color-bg: #ffffff;/);
    expect(screen.getByRole('textbox', { name: 'color.bg, in every mode' })).toHaveAttribute('placeholder', '#ffffff');

    // A derived token follows the tokens it is made from: shown, never edited.
    const derived = screen.getByRole('textbox', { name: 'color.primary-hover, derived' });
    expect(derived).toHaveAttribute('readonly');
    expect(screen.queryByRole('textbox', { name: 'color.primary-hover, in every mode' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toEqual({ skin: 'aqua', design_tokens: { radius: '8px', 'dark:color.bg': '#0b0a1e' } });
  });

  it('makes a custom skin from a brand, an accent and the link colours, and saves it as its recipe', async () => {
    const { api, saves } = platform();
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Base tokens/);
    await openTab('Custom skin');
    const use = screen.getByRole('button', { name: 'Use this skin' });
    expect(use).toBeDisabled();
    expect(screen.getByText('It needs a brand and an accent colour.')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox', { name: 'Brand colour' }), '#0e304f');
    await userEvent.type(screen.getByRole('textbox', { name: 'Accent colour' }), '#6fb4d6');
    await userEvent.type(screen.getByRole('textbox', { name: 'Link colour in dark' }), '#a9d8ef');
    await userEvent.click(use);
    expect(status()).toHaveTextContent('Custom skin · no token overrides');
    expect(status()).toHaveTextContent('Contrast — Dark: all 10 pairs pass.');
    expect(framed()).toContain('--zer0-color-primary: #0e304f;');
    expect(screen.getByText(/^In use:/)).toBeInTheDocument();
    // It has a card among the skins now.
    await openTab('Skins');
    expect(await skin(/^Custom skin: Made from your brand, accent and link colours\. Contrast passes in light and dark\.$/)).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toEqual({ skin: 'custom', design_tokens: { 'recipe:brand': '#0e304f', 'recipe:accent': '#6fb4d6', 'recipe:link-dark': '#a9d8ef' } });
  });

  it('reports contrast for both modes as a table that says Passes or Fails', async () => {
    const { api } = platform();
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Base tokens/);
    await openTab('Contrast');
    const light = await screen.findByRole('table', { name: 'Contrast in light' });
    const failing = within(light).getByRole('rowheader', { name: 'on-primary on primary' }).closest('tr') as HTMLElement;
    expect(within(failing).getByText('3.98:1')).toBeInTheDocument();
    expect(within(failing).getByText('4.5:1')).toBeInTheDocument();
    expect(within(failing).getByText('Fails')).toBeInTheDocument();
    expect(within(within(light).getByRole('rowheader', { name: 'ink on bg' }).closest('tr') as HTMLElement).getByText('Passes')).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Contrast in dark' })).getAllByText('Fails')).toHaveLength(5);
  });

  it('gives the files a site takes — the JSON, the stylesheet, a Jekyll site’s lines and overrides — to copy or download', async () => {
    const { api } = platform(settings('aqua', { radius: '8px' }));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Aqua/);
    await openTab('Output');
    const json = await screen.findByRole('region', { name: 'zer0.design.json' });
    expect(JSON.parse(json.textContent ?? '')).toMatchObject({ skin: 'aqua', tokens: { radius: '8px' }, outputs: { css: 'assets/css/site-tokens.css' } });
    expect(screen.getByRole('region', { name: 'Token stylesheet' })).toHaveTextContent('--zer0-radius: 8px;');
    expect(screen.getByRole('region', { name: 'For a Jekyll site: _config.yml' }).textContent).toBe('theme_skin: "aqua"\nuser_overrides: true\n');
    expect(screen.getByRole('region', { name: 'For a Jekyll site: assets/css/user-overrides.css' })).toHaveTextContent('--zer0-radius: 8px;');
    for (const name of ['zer0.design.json', 'site-tokens.css', '_config.design.yml', 'user-overrides.css']) {
      const link = screen.getByRole('link', { name: `Download ${name}` });
      expect(link).toHaveAttribute('download', name);
      expect(link.getAttribute('href')).toMatch(/^data:(application\/json|text\/css|text\/yaml);charset=utf-8,/);
    }
    expect(decodeURIComponent(screen.getByRole('link', { name: 'Download zer0.design.json' }).getAttribute('href') ?? '')).toContain('"skin": "aqua"');
    const copy = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copy } });
    await userEvent.click(screen.getByRole('button', { name: 'Copy For a Jekyll site: _config.yml' }));
    expect(copy).toHaveBeenCalledWith('theme_skin: "aqua"\nuser_overrides: true\n');
    expect(await screen.findByRole('button', { name: 'Copied For a Jekyll site: _config.yml' })).toBeInTheDocument();
  });

  it('says so when a design needs no Jekyll file', async () => {
    const { api } = platform(settings('mint'));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Mint/);
    await openTab('Output');
    expect(await screen.findByText('No file needed: the design overrides nothing, so the theme_skin line is all the site takes.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Download user-overrides.css' })).toBeNull();
  });

  it('frames the specimen with no script and no origin, its styles under the page’s nonce', async () => {
    const { api } = platform(settings('aqua'));
    render(
      <QueryClientProvider client={testClient()}>
        <MantineProvider theme={theme} env="test" getStyleNonce={() => 'n0nce'}>
          <StudioProvider api={api} stream={noStream} go={vi.fn()}>
            <DesignWorkspace siteId={3} />
          </StudioProvider>
        </MantineProvider>
      </QueryClientProvider>,
    );
    await skin(/^Aqua/);
    expect(frame()).toHaveAttribute('sandbox', '');
    expect(framed().match(/<style nonce="n0nce">/g)).toHaveLength(2);
    expect(framed()).not.toContain('<script');
  });

  it('says what a stored skin the design system does not have was, and replaces it on save', async () => {
    const { api, saves } = platform(settings('dark'));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    expect(await screen.findByText(/name the skin “dark”, which is not one of the design system’s/)).toBeInTheDocument();
    await userEvent.click(await skin(/^Plum/));
    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    await waitFor(() => expect(saves).toEqual([{ skin: 'plum', design_tokens: {} }]));
  });

  it('removes an unused entry only when asked, and can discard what was changed', async () => {
    const { api, saves } = platform(settings('aqua', { accent: '#0af' }));
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Aqua/);
    await userEvent.click(screen.getByRole('button', { name: 'Remove accent' }));
    expect(screen.queryByText('Kept, but not used')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByText('accent: #0af')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove accent' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    await waitFor(() => expect(saves).toEqual([{ skin: 'aqua', design_tokens: {} }]));
  });

  it('shows the platform’s refusal of a save', async () => {
    const refused = { error: { code: 'validation.failed', message: 'validation failed', status: 422, details: [{ field: 'design_tokens.font.sans', code: 'max_length', message: 'Ensure this field has no more than 200 characters.' }] } };
    const { api } = platform(settings(), { 'PATCH /api/v2/sites/3/settings/': () => new Reply(422, refused) });
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await userEvent.click(await skin(/^Mint/));
    await userEvent.click(screen.getByRole('button', { name: 'Save design' }));
    expect(await screen.findByText('Ensure this field has no more than 200 characters.')).toBeInTheDocument();
    expect(status()).toHaveTextContent('Not saved yet.');
  });

  it('lets someone who may not manage the site try a design, and offers no save', async () => {
    const { api, calls } = platform(settings('aqua'), { 'GET /api/v2/sites/3/': () => site({ can_manage: false }) });
    renderUi(<DesignWorkspace siteId={3} />, { api });
    await skin(/^Aqua/);
    expect(screen.getByText('You can try a design here; saving it for this site needs the right to manage the site.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save design' })).toBeNull();
    await userEvent.click(await skin(/^Mint/));
    expect(framed()).toContain(`--zer0-color-primary: ${catalog.skins.find((s) => s.id === 'mint')?.light.primary};`);
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });

  it('tells a site on the Jekyll-theme option which outputs its files take', async () => {
    const { api } = platform(settings('aqua'), { 'GET /api/v2/sites/3/': () => site({ managed: { ...site().managed, render: 'jekyll-theme' } }) });
    renderUi(<DesignWorkspace siteId={3} />, { api });
    expect(await screen.findByText('This site renders with the Jekyll-theme option: its files take the two Jekyll outputs.')).toBeInTheDocument();
  });

  it('with no site chosen is a sketchpad: nothing is asked of the platform but the sites, and choosing one goes to its design', async () => {
    const { api, calls } = platform();
    const { go } = renderUi(<DesignWorkspace />, { api });
    expect(await screen.findByText('No site chosen')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save design' })).toBeNull();
    await userEvent.click(await skin(/^Sunrise/));
    expect(status()).toHaveTextContent('Sunrise skin · no token overrides');
    expect(status()).not.toHaveTextContent('saved');
    expect(calls.map((c) => c.path)).toEqual(['/api/v2/sites/']);
    await userEvent.click(screen.getByLabelText('Site', { selector: 'input' }));
    await userEvent.click(await screen.findByRole('option', { name: 'drsai' }));
    expect(go).toHaveBeenCalledWith({ to: 'design', site: 3 });
  });
});
