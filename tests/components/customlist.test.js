import {
  describe, it, expect, vi,
} from 'vitest';
import CustomList from '@/components/Widgets/CustomList.vue';

vi.mock('@/mixins/WidgetMixin', () => ({ default: {} }));

const sorted = (items, daysForNew = false) => {
  const widget = { daysForNew, data: [], finishLoading: () => {} };
  CustomList.methods.processData.call(widget, items);
  return widget.data.map((item) => item.date);
};

describe('CustomList - item order', () => {
  it('lists the newest items first', () => {
    const items = [{ date: '2024-01-01' }, { date: '2026-01-01' }, { date: '2025-01-01' }];
    expect(sorted(items)).toEqual(['2026-01-01', '2025-01-01', '2024-01-01']);
  });

  it('keeps the newest-first order when marking new items', () => {
    const items = [{ date: '2025-05-01' }, { date: '2025-06-01' }];
    expect(sorted(items, 7)).toEqual(['2025-06-01', '2025-05-01']);
  });

  it('keeps the given order for items without a date', () => {
    const items = [{ value: 'a' }, { value: 'b' }];
    const widget = { daysForNew: false, data: [], finishLoading: () => {} };
    CustomList.methods.processData.call(widget, items);
    expect(widget.data.map((item) => item.value)).toEqual(['a', 'b']);
  });
});
