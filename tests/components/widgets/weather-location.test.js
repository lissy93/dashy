import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import request from '@/utils/request';
import Weather from '@/components/Widgets/Weather.vue';
import WeatherForecast from '@/components/Widgets/WeatherForecast.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

const entry = {
  dt: 1797897600,
  weather: [{ icon: '01d', main: 'Clear', description: 'clear sky' }],
  main: { temp: 12, temp_min: 10, temp_max: 14, feels_like: 11, pressure: 1010, humidity: 70 },
  wind: { speed: 2 },
  clouds: { all: 0 },
  visibility: 10000,
};

describe.each([['Weather', Weather], ['WeatherForecast', WeatherForecast]])('%s location', (_, widget) => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ data: { ...entry, list: [entry] } });
  });

  async function mount(options) {
    const wrapper = shallowMount(widget, {
      props: { options: { apiKey: 'dummy', ...options } },
      global: {
        mocks: { $t: (key) => key },
        directives: { tooltip: { mounted: () => {} } },
      },
    });
    await flushPromises();
    const params = new URL(request.mock.calls[0][0].url).searchParams;
    return { wrapper, params };
  }

  it.each([[0, 36], [51, 0], [0, 0], [-1, -2]])(
    'requests coordinates (%s, %s) and does not report a missing location',
    async (lat, lon) => {
      const { wrapper, params } = await mount({ lat, lon });
      expect(params.get('lat')).toBe(String(lat));
      expect(params.get('lon')).toBe(String(lon));
      expect(params.has('q')).toBe(false);
      expect(wrapper.emitted('error')).toBeUndefined();
      wrapper.unmount();
    },
  );

  it('gives zero coordinates precedence over a city ID and name', async () => {
    const { wrapper, params } = await mount({ lat: 0, lon: 0, cityId: 2643743, city: 'London' });
    expect(params.get('lat')).toBe('0');
    expect(params.get('lon')).toBe('0');
    expect(params.has('id')).toBe(false);
    expect(params.has('q')).toBe(false);
    wrapper.unmount();
  });

  it('still uses a city ID when only one coordinate is supplied', async () => {
    const { wrapper, params } = await mount({ lat: 0, cityId: 2643743 });
    expect(params.get('id')).toBe('2643743');
    expect(params.has('lat')).toBe(false);
    wrapper.unmount();
  });

  it('still flags a missing location when only one coordinate is supplied', async () => {
    const { wrapper } = await mount({ lat: 0 });
    expect(wrapper.emitted('error')).toEqual([
      ['A city name, city ID or lat + lon is required to fetch weather'],
    ]);
    wrapper.unmount();
  });
});
