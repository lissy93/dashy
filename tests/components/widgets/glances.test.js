import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import { Chart } from 'frappe-charts/dist/frappe-charts.min.esm';
import request from '@/utils/request';
import GlancesMixin from '@/mixins/GlancesMixin';
import GlAlerts from '@/components/Widgets/GlAlerts.vue';
import GlCompactMetrics from '@/components/Widgets/GlCompactMetrics.vue';
import GlCpuHistory from '@/components/Widgets/GlCpuHistory.vue';
import GlDiskSpace from '@/components/Widgets/GlDiskSpace.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));
vi.mock('frappe-charts/dist/frappe-charts.min.esm', () => ({ Chart: vi.fn() }));

const { normalizeGlancesData } = GlancesMixin.methods;

const disk = {
  mnt_point: '/', device_name: '/dev/sda1', fs_type: 'ext4', size: 100, used: 64, percent: 64,
};
const v5Disks = {
  data: [disk], time_since_update: 2, free_space: false, _levels: {}, _key: 'mnt_point',
};
const v5Incident = {
  plugin: 'mem',
  key: null,
  field: 'percent',
  level: 'critical',
  begin: '2026-12-19T13:17:02.534847+00:00',
  end: null,
  ongoing: true,
  duration: '27s',
};
const v4Alert = {
  begin: 1797686210, end: -1, state: 'CRITICAL', type: 'MEM', min: 29.2, avg: 29.2, max: 29.2, sum: 29.2,
};

async function mount(component, options = {}) {
  const wrapper = shallowMount(component, {
    props: { options: { hostname: 'http://glances:61208', apiVersion: 5, ...options } },
    global: { directives: { tooltip: {} }, mocks: { $t: (key) => key } },
  });
  await flushPromises();
  return wrapper;
}

const respondWith = (data) => request.mockResolvedValue({ data });
const requestedUrls = () => request.mock.calls.map(([config]) => config.url);
const lastError = (wrapper) => wrapper.emitted('error').at(-1)[0];
const notFound = Object.assign(new Error('Not Found'), { response: { status: 404 } });

/* Fakes a Glances server, which serves its own API version, and /status from version 5 */
const fakeGlances = (version, stats) => request.mockImplementation(async ({ url }) => {
  if (url.includes(`/api/${version}/`)) return { data: stats };
  if (version < 5 || !url.endsWith('/status')) throw notFound;
  return { data: { status: 'ok', version: String(version) } };
});
const detect = (hostname) => mount(GlDiskSpace, { hostname, apiVersion: undefined });

beforeEach(() => {
  request.mockReset();
  Chart.mockClear();
});

describe('GlancesMixin normalizeGlancesData', () => {
  it('unwraps Glances 5 list responses', () => {
    expect(normalizeGlancesData(v5Disks)).toEqual([disk]);
  });

  it('removes metadata from Glances 5 stats', () => {
    const cpu = {
      total: 12.5, cpucore: 4, time_since_update: 2, _levels: { total: { level: 'ok' } },
    };
    expect(normalizeGlancesData(cpu)).toEqual({ total: 12.5, cpucore: 4 });
  });

  it('converts Glances 5 history into timestamped pairs', () => {
    const history = {
      timestamps: [1700000000, 1700000005],
      series: { system: [1, 2], bytes_recv: { eth0: [10, 20] } },
    };
    expect(normalizeGlancesData(history)).toEqual({
      system: [[1700000000000, 1], [1700000005000, 2]],
      eth0_bytes_recv: [[1700000000000, 10], [1700000005000, 20]],
    });
  });

  it('leaves Glances 4 responses unchanged', () => {
    const history = { percent: [['2026-12-19T13:09:15.380553+00:00', 28.1]] };
    expect(normalizeGlancesData([disk])).toEqual([disk]);
    expect(normalizeGlancesData('2 days, 21:55:49')).toBe('2 days, 21:55:49');
    expect(normalizeGlancesData(history)).toEqual(history);
  });
});

describe('Glances widgets', () => {
  it('request Glances 5 stats', async () => {
    respondWith(v5Disks);
    const wrapper = await mount(GlDiskSpace);
    expect(requestedUrls()).toEqual(['http://glances:61208/api/5/fs']);
    expect(wrapper.findAll('.disk-row')).toHaveLength(1);
  });

  it('still work with API v4 when set', async () => {
    respondWith([disk]);
    const wrapper = await mount(GlDiskSpace, { apiVersion: 4 });
    expect(requestedUrls()).toEqual(['http://glances:61208/api/4/fs']);
    expect(wrapper.findAll('.disk-row')).toHaveLength(1);
  });

  it('request and chart history from Glances 5', async () => {
    respondWith({ timestamps: [1700000000, 1700000005], series: { system: [1, 2], user: [3, 4] } });
    await mount(GlCpuHistory, { limit: 2 });
    expect(requestedUrls()).toEqual(['http://glances:61208/api/5/cpu/history?nb=2']);
    const { datasets } = Chart.mock.calls[0][1].data;
    expect(datasets.map((dataset) => dataset.values)).toEqual([[1, 2], [3, 4]]);
  });

  it('request history from the Glances 4 route', async () => {
    respondWith({ system: [['2026-12-19T13:09:15+00:00', 1]], user: [['2026-12-19T13:09:15+00:00', 3]] });
    await mount(GlCpuHistory, { limit: 2, apiVersion: 4 });
    expect(requestedUrls()).toEqual(['http://glances:61208/api/4/cpu/history/2']);
    expect(Chart).toHaveBeenCalledTimes(1);
  });

  it('list Glances 5 alert incidents, without values', async () => {
    respondWith({ is_initializing: false, incidents: [v5Incident] });
    const wrapper = await mount(GlAlerts);
    expect(requestedUrls()).toEqual(['http://glances:61208/api/5/alert/incidents']);
    expect(wrapper.find('.category').text()).toBe('MEM percent');
    expect(wrapper.find('.severity').text()).toBe('CRITICAL');
    expect(wrapper.find('.ongoing').exists()).toBe(true);
    expect(wrapper.find('.value').exists()).toBe(false);
  });

  it('list Glances 4 alerts, with values', async () => {
    respondWith([v4Alert]);
    const wrapper = await mount(GlAlerts, { apiVersion: 4 });
    expect(requestedUrls()).toEqual(['http://glances:61208/api/4/alert']);
    expect(wrapper.find('.alert-info').text()).toBe('MEM - 29%');
  });

  it('show a healthy system when there are no alerts', async () => {
    respondWith({ is_initializing: false, incidents: [] });
    const wrapper = await mount(GlAlerts);
    expect(wrapper.find('.no-alerts').exists()).toBe(true);
  });

  it('explain a 404, which usually means the wrong apiVersion', async () => {
    request.mockRejectedValue(notFound);
    const wrapper = await mount(GlDiskSpace);
    expect(lastError(wrapper)).toMatch(/^Glances API v5 not found\. Set apiVersion/);
  });

  it('leave other errors to the generic message', async () => {
    request.mockRejectedValue(Object.assign(new Error('Server Error'), { response: { status: 500 } }));
    const wrapper = await mount(GlDiskSpace);
    expect(lastError(wrapper)).not.toMatch(/apiVersion/);
  });

  it('show compact metrics from Glances 5', async () => {
    fakeGlances(5, { cpu: { total: 12.3 }, mem: { percent: 45.6 }, fs: v5Disks });
    const systems = [{ header: 'Server', url: 'http://compact/' }];
    const wrapper = await mount(GlCompactMetrics, { systems, apiVersion: undefined });
    expect(requestedUrls()).toEqual(['http://compact/status', 'http://compact/api/5/all']);
    expect(wrapper.findAll('.metric-value').map((metric) => metric.text()))
      .toEqual(['12%', '46%', '64%']);
  });
});

describe('Glances version detection', () => {
  it('detects Glances 5 from its status endpoint', async () => {
    fakeGlances(5, v5Disks);
    const wrapper = await detect('http://glances5');
    expect(requestedUrls()).toEqual(['http://glances5/status', 'http://glances5/api/5/fs']);
    expect(wrapper.findAll('.disk-row')).toHaveLength(1);
  });

  it('falls back to Glances 4 when there is no status endpoint', async () => {
    fakeGlances(4, [disk]);
    const wrapper = await detect('http://glances4');
    expect(requestedUrls()).toEqual(['http://glances4/status', 'http://glances4/api/4/fs']);
    expect(wrapper.findAll('.disk-row')).toHaveLength(1);
  });

  it('checks each host only once', async () => {
    fakeGlances(5, v5Disks);
    await Promise.all([detect('http://shared'), detect('http://shared')]);
    await detect('http://shared');
    expect(requestedUrls().filter((url) => url.endsWith('/status'))).toHaveLength(1);
  });

  it('checks again if Glances could not be reached', async () => {
    fakeGlances(5, v5Disks);
    request.mockRejectedValueOnce(new Error('Network Error'));
    await detect('http://offline');
    await detect('http://offline');
    expect(requestedUrls()).toEqual([
      'http://offline/status', 'http://offline/api/4/fs',
      'http://offline/status', 'http://offline/api/5/fs',
    ]);
  });

  it('ignores a trailing slash in the hostname', async () => {
    fakeGlances(5, v5Disks);
    await detect('http://slash/');
    expect(requestedUrls()).toEqual(['http://slash/status', 'http://slash/api/5/fs']);
  });
});
