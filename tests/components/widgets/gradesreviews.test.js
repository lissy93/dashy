import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import request from '@/utils/request';
import GradesReviews from '@/components/Widgets/GradesReviews.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

const BUSINESS = '11111111-2222-4333-8444-555555555555';

/* Response shapes from https://app.grades.com/openapi.json */
const stats = { data: { total: 1228, reviews_total: 1234, average_rating: 4.66 } };
const review = (fields) => ({
  uuid: fields.uuid,
  rating: 5,
  text: 'Great team',
  author: 'Jane D.',
  site_name: 'Google',
  published_at: '2026-12-25T12:00:00Z',
  hidden: false,
  kind: 'customer',
  text_policy: null,
  ...fields,
});
const reviews = {
  data: [
    review({ uuid: 'a', text: 'Booked online in a minute.\n\nRan right on time.' }),
    review({ uuid: 'b', hidden: true, text: 'hidden from public displays' }),
    review({ uuid: 'c', text_policy: 'aggregate', text: 'withheld text' }),
    review({ uuid: 'd', text: '   ' }),
    review({
      uuid: 'e', rating: 4, text: '<b>Friendly</b> desk', author: 'Sam', site_name: 'Facebook',
    }),
    review({ uuid: 'f', rating: 3, text: 'Parking was tight' }),
  ],
  meta: { total: 6 },
};

function respond(config) {
  const target = config.headers['Target-URL'] || config.url;
  if (target.includes('/stats')) return Promise.resolve({ data: stats });
  if (target.includes('/reviews')) return Promise.resolve({ data: reviews });
  return Promise.reject(new Error('unexpected request'));
}

const $t = (key) => ({
  'widgets.grades-reviews.reviews': 'reviews',
  'widgets.grades-reviews.no-reviews': 'No reviews to show yet',
  'widgets.grades-reviews.via': 'Reviews via Grades.com',
}[key] || key);

async function mount(options = {}) {
  const wrapper = shallowMount(GradesReviews, {
    props: {
      options: { apiKey: 'DASHY_GRADES_API_KEY', businessId: BUSINESS, ...options },
    },
    global: { mocks: { $t } },
  });
  await flushPromises();
  return wrapper;
}

describe('GradesReviews widget', () => {
  beforeEach(() => {
    request.mockReset();
    request.mockImplementation(respond);
  });

  it('shows the average with one decimal, never rounded up, and the review count', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.average').text()).toBe('4.6');
    expect(wrapper.find('.summary .stars').text()).toBe('★★★★★');
    expect(wrapper.find('.count').text()).toBe('1,234 reviews');
  });

  it('lists the latest reviews, skipping hidden, withheld and empty ones', async () => {
    const wrapper = await mount();
    const texts = wrapper.findAll('.review .text').map((n) => n.text());
    expect(texts).toEqual(['Booked online in a minute. Ran right on time.', '<b>Friendly</b> desk', 'Parking was tight']);
    expect(wrapper.html()).not.toContain('<b>Friendly</b>');
    expect(wrapper.findAll('.review .meta').map((n) => n.text())).toEqual(['Jane D. · Google', 'Sam · Facebook', 'Jane D. · Google']);
  });

  it('respects limit, and limit 0 skips the reviews request', async () => {
    expect((await mount({ limit: 1 })).findAll('.review')).toHaveLength(1);
    request.mockClear();
    const wrapper = await mount({ limit: 0 });
    expect(wrapper.findAll('.review')).toHaveLength(0);
    expect(request).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.average').text()).toBe('4.6');
  });

  it('always goes through the Dashy proxy, leaving the key placeholder for the server', async () => {
    await mount();
    const calls = request.mock.calls.map(([config]) => config);
    expect(calls).toHaveLength(2);
    calls.forEach((config) => {
      expect(config.method).toBe('GET');
      expect(config.url).toMatch(/\/cors-proxy$/);
      expect(JSON.parse(config.headers.CustomHeaders).Authorization).toBe('Bearer DASHY_GRADES_API_KEY');
    });
    expect(calls.map((c) => c.headers['Target-URL'])).toEqual([
      `https://app.grades.com/api/v1/companies/${BUSINESS}/stats`,
      `https://app.grades.com/api/v1/companies/${BUSINESS}/reviews?sort=newest&kind=customer&limit=12`,
    ]);
  });

  it('reports a missing apiKey or businessId without calling the API', async () => {
    const wrapper = await mount({ apiKey: '' });
    expect(request).not.toHaveBeenCalled();
    expect(wrapper.emitted('error')[0][0]).toMatch(/apiKey/);
    const other = await mount({ businessId: undefined });
    expect(other.emitted('error')[0][0]).toMatch(/businessId/);
  });

  it('shows the error and no data when the API refuses the key', async () => {
    request.mockImplementation(() => Promise.reject(Object.assign(new Error('401'), {
      response: { data: { error: { type: 'upstream_status', status: 401, statusText: 'Unauthorized' } } },
    })));
    const wrapper = await mount();
    expect(wrapper.emitted('error')[0][0]).toBe('Upstream returned 401 Unauthorized.');
    expect(wrapper.find('.summary').exists()).toBe(false);
    expect(wrapper.find('.via').exists()).toBe(false);
  });
});
