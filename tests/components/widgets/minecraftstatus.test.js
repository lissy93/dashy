import {
  describe, it, expect, beforeEach, vi,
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
  let fetchMock;

  beforeEach(() => {
    fetchMock = mockFetch(mcApiResponse);
  });

  it('uses McSrvStat.US by default', async () => {
    fetchMock = mockFetch(mcSrvStatResponse);
    const wrapper = await mountWidget({ server: 'mc.hypixel.net' });
    expect(fetchMock).toHaveBeenCalledWith('https://api.mcsrvstat.us/3/mc.hypixel.net');
    expect(wrapper.text()).toContain('Requires MC 1.8 / 1.21');
    expect(wrapper.find('.minecraft-icon').attributes('src')).toBe('https://api.mcsrvstat.us/icon/mc.hypixel.net');
  });

  it('does not show latency with mcsrvstat', async () => {
    mockFetch(mcSrvStatResponse);
    const wrapper = await mountWidget({ server: 'mc.hypixel.net', showLatency: true });
    expect(wrapper.find('.minecraft-latency').exists()).toBe(false);
  });

  it('queries MCAPI.TR without query=true when showPlugins is off', async () => {
    await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(fetchMock).toHaveBeenCalledWith('https://mcapi.tr/api/v1/status/play.cubecraft.net?bedrock=false');
  });

  it('shows latency from MCAPI.TR when showLatency is enabled', async () => {
    const wrapper = await mountWidget({
      server: 'play.cubecraft.net', provider: 'mcapi', showLatency: true,
    });
    expect(wrapper.find('.minecraft-latency').text()).toBe('Latency: 11 ms');
  });

  it('hides latency unless asked for', async () => {
    const wrapper = await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-latency').exists()).toBe(false);
  });

  it('renders trimmed MOTD lines from MCAPI.TR', async () => {
    const wrapper = await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(wrapper.findAll('.minecraft-motd li').map((li) => li.text())).toEqual([
      'CubeCraft Games [EU]',
      'WINTER EVENT',
    ]);
  });

  it('uses the MCAPI.TR data: favicon when provided', async () => {
    const wrapper = await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-icon').attributes('src')).toBe(mcApiResponse.favicon);
  });

  it('falls back to the icon endpoint when favicon is not a data: URL', async () => {
    mockFetch({ ...mcApiResponse, favicon: 'https://example.invalid/icon.png' });
    const wrapper = await mountWidget({ server: 'play.cubecraft.net', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-icon').attributes('src')).toBe(
      'https://mcapi.tr/api/v1/icon/dynamic?address=play.cubecraft.net',
    );
  });

  it('shows the player count and links real players by UUID', async () => {
    const wrapper = await mountWidget({
      server: 'play.cubecraft.net', provider: 'mcapi', showPlayers: true,
    });
    expect(wrapper.find('.player-list').text()).toContain('749/5000 Players');
    expect(wrapper.findAll('.player-list a').map((a) => a.text())).toEqual(['Notch']);
  });

  it('strips colour codes from custom player lines and does not link them', async () => {
    const wrapper = await mountWidget({
      server: 'play.cubecraft.net', provider: 'mcapi', showPlayers: true,
    });
    expect(wrapper.find('.player-list').text()).toContain('Forums > cubecraft.net');
    expect(wrapper.findAll('.player-list a')).toHaveLength(1);
  });

  it('ignores player entries with no name', async () => {
    mockFetch({
      ...mcApiResponse,
      players: {
        online: 2,
        max: 10,
        sample: [
          { id: '11111111-1111-1111-1111-111111111111' },
          { name: 'Notch', id: '069a79f4-44e9-4726-a5be-fca90e38aaf5' },
        ],
      },
    });
    const wrapper = await mountWidget({
      server: 'play.cubecraft.net', provider: 'mcapi', showPlayers: true,
    });
    expect(wrapper.emitted('error')).toBeUndefined();
    expect(wrapper.findAll('.player-list li').map((li) => li.text())).toEqual(['Notch']);
  });

  it('passes the edition to MCAPI.TR', async () => {
    const wrapper = await mountWidget({ server: 'example.com:19132', provider: 'mcapi', bedrock: true });
    expect(fetchMock).toHaveBeenCalledWith('https://mcapi.tr/api/v1/status/example.com%3A19132?bedrock=true');
    expect(wrapper.find('.minecraft-link').attributes('href')).toBe('https://mcapi.tr/example.com%3A19132?bedrock=true');
  });

  it('shows mods from MCAPI.TR', async () => {
    mockFetch({
      ...mcApiResponse,
      mod_details: [{ id: 'jei', version: '1.2' }, { id: 'serverside', version: null }],
    });
    const wrapper = await mountWidget({
      server: 'example.com', provider: 'mcapi', showMods: true,
    });
    expect(wrapper.findAll('.mod-list li').map((li) => li.text())).toEqual(['jei=1.2', 'serverside']);
  });

  it('requests query=true and shows plugins when showPlugins is enabled', async () => {
    fetchMock = mockFetch({ ...mcApiResponse, plugins: ['WorldEdit'] });
    const wrapper = await mountWidget({
      server: 'example.com', provider: 'mcapi', showPlugins: true,
    });
    expect(fetchMock).toHaveBeenCalledWith('https://mcapi.tr/api/v1/status/example.com?bedrock=false&query=true');
    expect(wrapper.findAll('.plugin-list li').map((li) => li.text())).toEqual(['WorldEdit']);
  });

  it('treats the 404 MCAPI.TR sends for an offline server as offline, not as an error', async () => {
    mockFetch({ online: false, error: 'DNS_LOOKUP_FAILED' }, 404);
    const wrapper = await mountWidget({ server: 'nope.example', provider: 'mcapi' });
    expect(wrapper.find('.minecraft-status').text()).toBe('Server Offline');
    expect(wrapper.emitted('error')).toBeUndefined();
  });

  it('reports non-404 MCAPI.TR error statuses as errors', async () => {
    mockFetch({ online: false, error: 'Too many requests' }, 429);
    const wrapper = await mountWidget({ server: 'example.com', provider: 'mcapi' });
    expect(wrapper.emitted('error')[0]).toEqual(['Network response was not ok']);
  });

  it('reports an error when the MCAPI.TR response has no online field', async () => {
    mockFetch({ error: 'Unexpected payload' }, 200);
    const wrapper = await mountWidget({ server: 'example.com', provider: 'mcapi' });
    expect(wrapper.emitted('error')[0]).toEqual(['Unable to fetch data']);
  });
});
