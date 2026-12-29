import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import request from '@/utils/request';
import Vestigo from '@/components/Widgets/Vestigo.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

const game = (id, title, minutes) => ({
  game_id: id, title, total_minutes: minutes, cover: `https://example.com/${id}.jpg`,
});

const answer = (overrides = {}) => ({
  today: { minutes: 45, title: 'Hades' },
  week: { minutes: 90 },
  streak: { current: 5, longest: 33 },
  lifetime: { minutes: 100000, games: 3 },
  playing: { game_id: 1, title: 'Hades', live: false },
  games: [game(1, 'Hades', 600), game(2, 'Balatro', 59), game(3, 'Portal 2', 95)],
  ...overrides,
});

async function mount(options = {}, data = answer()) {
  request.mockResolvedValue({ data });
  const wrapper = shallowMount(Vestigo, {
    props: { options: { host: 'http://vestigo:7720', ...options } },
    global: { mocks: { $t: (key) => key } },
  });
  await flushPromises();
  return wrapper;
}

const textOf = (wrapper, selector) => wrapper.findAll(selector).map((node) => node.text());
const sent = () => request.mock.calls[0][0];

describe('Vestigo widget', () => {
  beforeEach(() => {
    request.mockReset();
  });

  it('shows the play time and streak', async () => {
    const wrapper = await mount();
    expect(textOf(wrapper, '.stat-value')).toEqual(['45m', '1.5h', '5', '1,667h']);
  });

  it('lists the recent games, linked to their page', async () => {
    const wrapper = await mount({ host: 'http://vestigo:7720/' });
    expect(textOf(wrapper, '.game-title')).toEqual(['Hades', 'Balatro', 'Portal 2']);
    expect(textOf(wrapper, '.game-time')).toEqual(['10h', '59m', '1.6h']);
    expect(wrapper.find('.game').attributes('href')).toBe('http://vestigo:7720/game/1');
    expect(wrapper.find('img').attributes('src')).toBe('https://example.com/1.jpg');
  });

  it('marks only the game being played right now', async () => {
    expect((await mount()).find('.game-live').exists()).toBe(false);
    const wrapper = await mount({}, answer({ playing: { game_id: 2, live: true } }));
    expect(wrapper.findAll('.game')[1].find('.game-live').exists()).toBe(true);
    expect(wrapper.findAll('.game-live')).toHaveLength(1);
  });

  it('follows the limit and hideCovers options', async () => {
    const wrapper = await mount({ limit: 1, hideCovers: true });
    expect(wrapper.findAll('.game')).toHaveLength(1);
    expect(wrapper.find('img').exists()).toBe(false);
    expect((await mount({ limit: 0 })).findAll('.game')).toHaveLength(0);
  });

  it('shows a new, empty library', async () => {
    const wrapper = await mount({}, answer({
      today: { minutes: 0, title: null },
      week: { minutes: 0 },
      streak: { current: 0, longest: 0 },
      lifetime: { minutes: 0, games: 0 },
      playing: null,
      games: [],
    }));
    expect(textOf(wrapper, '.stat-value')).toEqual(['0m', '0m', '0', '0m']);
    expect(wrapper.find('.game').exists()).toBe(false);
  });

  it('sends the token only when there is one', async () => {
    await mount({ apiKey: 'vg_test' });
    expect(sent().url).toBe('http://vestigo:7720/api/v1/glance');
    expect(sent().headers).toEqual({ Authorization: 'Bearer vg_test' });
    request.mockReset();
    await mount();
    expect(sent().headers).toBe(null);
  });

  it('reports a missing host without making a request', async () => {
    const wrapper = await mount({ host: undefined });
    expect(request).not.toHaveBeenCalled();
    expect(wrapper.emitted('error')[0][0]).toContain('host is required');
  });

  it('reports an answer that is not from Vestigo', async () => {
    const wrapper = await mount({}, '<html></html>');
    expect(wrapper.emitted('error')[0][0]).toContain('Unexpected response');
    expect(wrapper.find('.vestigo-wrapper').exists()).toBe(false);
  });

  it('reports a failed request', async () => {
    request.mockRejectedValue(new Error('nope'));
    const wrapper = shallowMount(Vestigo, {
      props: { options: { host: 'http://vestigo:7720' } },
      global: { mocks: { $t: (key) => key } },
    });
    await flushPromises();
    expect(wrapper.emitted('error')).toHaveLength(1);
  });
});
