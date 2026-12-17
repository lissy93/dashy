import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import request from '@/utils/request';
import PublicHolidays from '@/components/Widgets/PublicHolidays.vue';

vi.mock('@/utils/request', () => ({ default: { get: vi.fn() } }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

/* Shaped like the Enrico getHolidaysForDateRange response the widget reads */
const holiday = (day, name) => ({
  date: { day, month: 12, year: 2026 },
  name,
  holidayType: 'public_holiday',
});

const christmas = holiday(25, [
  { lang: 'en', text: 'Christmas Day' },
  { lang: 'de', text: 'Weihnachtstag' },
]);

const tooltip = { mounted: () => {} };

async function mount(options = {}, data = [christmas]) {
  request.get.mockResolvedValue({ data });
  const wrapper = shallowMount(PublicHolidays, {
    props: { options: { country: 'DE', ...options } },
    global: { directives: { tooltip } },
  });
  await flushPromises();
  return wrapper;
}

const namesOf = (wrapper) => wrapper.vm.holidays.map((h) => h.name);

describe('PublicHolidays widget, holiday names', () => {
  beforeEach(() => {
    request.get.mockReset();
  });

  it.each([
    ['is unset', undefined],
    ['is empty', ''],
    ['is not one the API returned', 'fr'],
  ])('falls back to the first name when lang %s', async (_, lang) => {
    const wrapper = await mount({ lang });
    expect(namesOf(wrapper)).toEqual(['Christmas Day']);
    expect(wrapper.emitted('error')).toBeUndefined();
  });

  it.each(['de', 'DE', 'De'])('uses the name in lang "%s", whatever its case', async (lang) => {
    const wrapper = await mount({ lang });
    expect(namesOf(wrapper)).toEqual(['Weihnachtstag']);
  });

  it('matches when the API returns its language codes in a different case', async () => {
    const upperCased = holiday(25, [
      { lang: 'EN', text: 'Christmas Day' },
      { lang: 'DE', text: 'Weihnachtstag' },
    ]);
    const wrapper = await mount({ lang: 'de' }, [upperCased]);
    expect(namesOf(wrapper)).toEqual(['Weihnachtstag']);
  });

  it('keeps listing the other holidays when one has no names', async () => {
    const wrapper = await mount({ lang: 'de' }, [holiday(24, []), christmas]);
    expect(namesOf(wrapper)).toEqual(['', 'Weihnachtstag']);
    expect(wrapper.emitted('error')).toBeUndefined();
  });
});
