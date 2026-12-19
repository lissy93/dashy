import { mount, flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GlCpuHistory from '@/components/Widgets/GlCpuHistory.vue';
import GlMemHistory from '@/components/Widgets/GlMemHistory.vue';

const { request, drawChart } = vi.hoisted(() => ({ request: vi.fn(), drawChart: vi.fn() }));
vi.mock('@/mixins/WidgetMixin', () => ({
  default: {
    props: { options: { type: Object, required: true } },
    methods: { makeRequest: request },
  },
}));
vi.mock('frappe-charts/dist/frappe-charts.min.esm', () => ({
  Chart: class Chart {
    constructor(selector, config) {
      drawChart(selector, config);
    }
  },
}));
vi.mock('@/utils/MiscHelpers', () => ({
  timestampToTime: timestamp => String(timestamp),
  getTimeAgo: timestamp => `${timestamp} ago`,
}));

const hostname = 'http://glances.test:61208';
const timestamps = [1700000000, 1700000005];
const labels = timestamps.map(t => String(t * 1000));

async function loadHistory(component, response, options) {
  request.mockResolvedValueOnce(response);
  const widget = mount(component, {
    props: { options: { hostname, limit: 2, ...options } },
  });
  widget.vm.fetchData();
  await flushPromises();
  widget.unmount();
}

describe('Glances history charts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the v5 CPU history URL and aligns the two series with millisecond labels', async () => {
    await loadHistory(GlCpuHistory, {
      timestamps,
      series: { system: [0, 3.5], user: [null, 7.5] },
    }, { apiVersion: '5' });
    expect(request).toHaveBeenCalledWith(`${hostname}/api/5/cpu/history?nb=2`, null);
    expect(drawChart.mock.calls[0]?.[1].data).toEqual({
      labels,
      datasets: [
        { name: 'System', type: 'bar', values: [0, 3.5] },
        { name: 'User', type: 'bar', values: [null, 7.5] },
      ],
    });
  });

  it('draws the v5 memory percent series', async () => {
    await loadHistory(GlMemHistory, { timestamps, series: { percent: [46, 49] } }, { apiVersion: 5 });
    expect(request).toHaveBeenCalledWith(`${hostname}/api/5/mem/history?nb=2`, null);
    expect(drawChart.mock.calls[0]?.[1].data).toEqual({
      labels,
      datasets: [{ name: 'Memory', type: 'bar', values: [46, 49] }],
    });
  });

  it('keeps the default v4 path and timestamp-value pairs', async () => {
    const [t1, t2] = timestamps.map(t => t * 1000);
    await loadHistory(GlMemHistory, { percent: [[t1, 12], [t2, 15]] }, {});
    expect(request).toHaveBeenCalledWith(`${hostname}/api/4/mem/history/2`, null);
    expect(drawChart.mock.calls[0]?.[1].data).toEqual({
      labels,
      datasets: [{ name: 'Memory', type: 'bar', values: [12, 15] }],
    });
  });

  it('does not draw a chart without readings', async () => {
    await loadHistory(GlCpuHistory, { timestamps: [], series: {} }, { apiVersion: 5 });
    expect(drawChart).not.toHaveBeenCalled();
  });
});
