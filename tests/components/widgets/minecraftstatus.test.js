import {
  describe, it, expect, afterEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import MinecraftStatus from '@/components/Widgets/MinecraftStatus.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

/* Trimmed from a real api.mcsrvstat.us/3 response */
const mcSrvStatResponse = {
  online: true,
  ip: '172.65.197.160',
  port: 25565,
  hostname: 'mc.hypixel.net',
  version: 'Requires MC 1.8 / 1.21',
  motd: { clean: ['Hypixel Network'] },
  players: { online: 24404, max: 200000 },
};

/* Trimmed from a real mcapi.tr/api/v1/status response */
const mcApiResponse = {
  query: { host: 'play.cubecraft.net', port: 25565 },
  online: true,
  target: { ip: '193.105.184.107', port: 25565 },
  version: { name: 'CubeCraft', protocol: 767 },
  players: {
    online: 749,
    max: 5000,
    sample: [
      { name: '§6Forums §f> cubecraft.net', id: '00000000-0000-0000-0000-000000000000' },
      { name: 'Notch', id: '069a79f4-44e9-4726-a5be-fca90e38aaf5' },
    ],
  },
  motd: { clean_lines: ['   CubeCraft Games [EU]', 'WINTER EVENT'] },
  favicon: 'data:image/png;base64,AAAA',
  roundTripLatency: 11,
};

const mockFetch = (body, status = 200) => {
  const fetchMock = vi.fn(() => Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const mountWidget = async (options) => {
  const wrapper = shallowMount(MinecraftStatus, { props: { options } });
  await flushPromises();
  return wrapper;
};

describe('MinecraftStatus widget', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses McSrvStat.US by default', async () => {
    const fetchMock = mockFetch(mcSrvStatResponse);
    const wrapper = await mountWidget({ server: 'mc.hypixel.net', showLatency: true });
    expect(fetchMock).toHaveBeenCalledWith('https://api.mcsrvstat.us/3/mc.hypixel.net');
    expect(wrapper.text()).toContain('Requires MC 1.8 / 1.21');
    expect(wrapper.find('.minecraft-icon').attributes('src')).toBe('https://api.mcsrvstat.us/icon/mc.hypixel.net');
    expect(wrapper.find('.minecraft-latency').exists()).toBe(false);
  });

  it('shows status and latency from MCAPI.TR', async () => {
    const fetchMock = mockFetch(mcApiResponse);
    const wrapper = await mountWidget({
      server: 'play.cubecraft.net', provider: 'mcapi', showLatency: true, showPlayers: true,
    });
    expect(fetchMock).toHaveBeenCalledWith('https://mcapi.tr/api/v1/status/play.cubecraft.net?bedrock=false');
    expect(wrapper.find('.minecraft-latency').text()).toBe('Latency: 11 ms');
    expect(wrapper.find('.minecraft-motd').text()).toContain('CubeCraft Games [EU]');
    expect(wrapper.find('.minecraft-icon').attributes('src')).toBe(mcApiResponse.favicon);
    expect(wrapper.find('.player-list').text()).toContain('749/5000 Players');
    // Custom text lines have their colour codes removed, and don't link to a profile
    expect(wrapper.find('.player-list').text()).toContain('Forums > cubecraft.net');
    expect(wrapper.findAll('.player-list a')).toHaveLength(1);
  });

  it('hides latency unless asked for', async () => {
    mockFetch(mcApiResponse);
    const wrapper = await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-latency').exists()).toBe(false);
  });

  it('passes the edition to MCAPI.TR', async () => {
    const fetchMock = mockFetch({ ...mcApiResponse, favicon: undefined });
    const wrapper = await mountWidget({ server: 'example.com:19132', provider: 'mcapi', bedrock: true });
    expect(fetchMock).toHaveBeenCalledWith('https://mcapi.tr/api/v1/status/example.com%3A19132?bedrock=true');
    expect(wrapper.find('.minecraft-link').attributes('href')).toBe('https://mcapi.tr/example.com%3A19132?bedrock=true');
  });

  it('shows mods and plugins from MCAPI.TR', async () => {
    mockFetch({
      ...mcApiResponse,
      mod_details: [{ id: 'jei', version: '1.2' }, { id: 'serverside', version: null }],
      plugins: ['WorldEdit'],
    });
    const wrapper = await mountWidget({
      server: 'example.com', provider: 'mcapi', showMods: true, showPlugins: true,
    });
    expect(wrapper.findAll('.mod-list li').map((li) => li.text())).toEqual(['jei=1.2', 'serverside']);
    expect(wrapper.findAll('.plugin-list li').map((li) => li.text())).toEqual(['WorldEdit']);
  });

  it('treats the 404 MCAPI.TR sends for an offline server as offline, not as an error', async () => {
    mockFetch({ online: false, error: 'DNS_LOOKUP_FAILED' }, 404);
    const wrapper = await mountWidget({ server: 'nope.example', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-status').text()).toBe('Server Offline');
    expect(wrapper.emitted('error')).toBeUndefined();
  });

  it('reports other MCAPI.TR failures as errors', async () => {
    mockFetch({ error: 'Too many requests' }, 429);
    const wrapper = await mountWidget({ server: 'example.com', provider: 'mcapi' });
    expect(wrapper.emitted('error')).toBeTruthy();
  });
});
