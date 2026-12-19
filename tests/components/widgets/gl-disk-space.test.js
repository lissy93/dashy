import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import GlDiskSpace from '@/components/Widgets/GlDiskSpace.vue';
import GlDiskIo from '@/components/Widgets/GlDiskIo.vue';
import GlancesMixin from '@/mixins/GlancesMixin';

vi.mock('@/mixins/WidgetMixin', () => ({ default: {} }));
vi.mock('@/components/Charts/PercentageChart', () => ({ default: {} }));
vi.mock('@/utils/MiscHelpers', () => ({ convertBytes: vi.fn(), getValueFromCss: vi.fn() }));

const disks = [{
  device_name: '/dev/sda1',
  percent: 64,
  size: 100,
  used: 64,
  mnt_point: '/',
  fs_type: 'ext4',
}];

async function loadStats(response, apiVersion, endpoint, widget) {
  const state = {
    ...widget?.data(),
    apiVersion,
    endpoint,
    credentials: null,
    makeRequest: vi.fn().mockResolvedValue(response),
  };
  if (widget) Object.assign(state, widget.methods);
  state.processData = vi.fn(widget?.methods.processData?.bind(state));
  GlancesMixin.methods.fetchData.call(state);
  await flushPromises();
  return state;
}

describe('Glances list responses', () => {
  it('passes Glances 5 disk rows to the disk-space widget', async () => {
    const response = { data: disks, _key: 'mnt_point', time_since_update: 0 };
    const state = await loadStats(response, '5', '/api/5/fs', GlDiskSpace);
    expect(state.processData).toHaveBeenCalledWith(disks);
    expect(state.disks).toEqual(disks);
  });

  it('also passes Glances 5 disk I/O rows to the disk I/O widget', async () => {
    const rows = [{ disk_name: 'sda', read_bytes: 8, read_count: 2, write_bytes: 4, write_count: 1 }];
    const state = await loadStats({ data: rows, _key: 'disk_name' }, 5, '/api/5/diskio', GlDiskIo);
    expect(state.processData).toHaveBeenCalledWith(rows);
    expect(state.disks).toEqual([{
      name: 'sda', readB: 8, readC: 2, readD: 'none', writeB: 4, writeC: 1, writeD: 'none',
    }]);
  });

  it('passes Glances 4 arrays through unchanged', async () => {
    const state = await loadStats(disks, 4, '/api/4/fs', GlDiskSpace);
    expect(state.processData).toHaveBeenCalledWith(disks);
    expect(state.disks).toEqual(disks);
  });

  it('passes other v5 shapes through, including history and unkeyed data', async () => {
    const examples = [
      { system: 2, user: 9, time_since_update: 5 },
      { timestamps: [1700000000], series: { system: [2] } },
      { data: [2, 9], other: 'metadata' },
    ];
    await Promise.all(examples.map(async (response) => {
      const state = await loadStats(response, 5, '/api/5/cpu');
      expect(state.processData).toHaveBeenCalledWith(response);
    }));
  });

  it('lets disk space distinguish an empty list from invalid data', async () => {
    const read = async r => (await loadStats(r, 5, '/api/5/fs', GlDiskSpace)).disks;
    expect(await read({ _key: 'mnt_point', data: [] })).toEqual([]);
    expect(await read({ _key: 'mnt_point', data: 'not a disk list' })).toBeNull();
    expect(await read(null)).toBeNull();
  });
});
