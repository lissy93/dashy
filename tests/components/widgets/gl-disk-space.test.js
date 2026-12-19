import { flushPromises, shallowMount } from '@vue/test-utils';
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';
import request from '@/utils/request';
import GlDiskSpace from '@/components/Widgets/GlDiskSpace.vue';
import GlDiskIo from '@/components/Widgets/GlDiskIo.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));

const hostname = 'http://glances.local:61208';
const disks = [
  {
    device_name: '/dev/nvme0n1p2', mnt_point: '/', fs_type: 'ext4',
    size: 137438953472, used: 85899345920, percent: 62.5,
  },
  {
    device_name: '/dev/sda1', mnt_point: '/mnt/media', fs_type: 'xfs',
    size: 1099511627776, used: 274877906944, percent: 25,
  },
];

async function mountWidget(widget, apiVersion, response) {
  request.mockResolvedValue({ data: response });
  const wrapper = shallowMount(widget, {
    props: { options: { hostname, apiVersion } },
    global: {
      mocks: { $t: key => key },
      stubs: { PercentageChart: false },
      directives: { tooltip: {} },
    },
  });
  await flushPromises();
  return wrapper;
}

describe('Glances list responses', () => {
  afterEach(() => {
    request.mockReset();
  });

  it.each([
    ['5', { data: disks, _key: 'mnt_point', time_since_update: 1 }],
    [4, disks],
  ])('renders all disk-space rows from /api/%s/fs', async (apiVersion, response) => {
    const wrapper = await mountWidget(GlDiskSpace, apiVersion, response);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: `${hostname}/api/${apiVersion}/fs`,
    }));
    const rows = wrapper.findAll('.disk-row');
    expect(rows).toHaveLength(disks.length);
    rows.forEach((row, index) => {
      const disk = disks[index];
      expect(row.get('.title').text()).toBe(disk.device_name);
      const info = row.findAll('.info').map(field => field.text());
      expect(info).toContain(`widgets.glances.disk-mount-point: ${disk.mnt_point}`);
      expect(info).toContain(`widgets.glances.disk-file-system: ${disk.fs_type}`);
    });
  });

  it('renders an empty disk-space widget for an empty Glances 5 list', async () => {
    const wrapper = await mountWidget(GlDiskSpace, 5, {
      data: [], _key: 'mnt_point', time_since_update: 1,
    });
    expect(wrapper.find('.glances-disk-space-wrapper').exists()).toBe(true);
    expect(wrapper.findAll('.disk-row')).toHaveLength(0);
  });

  it('renders disk names and transfer rates from /api/5/diskio', async () => {
    const wrapper = await mountWidget(GlDiskIo, 5, {
      _key: 'disk_name',
      time_since_update: 1,
      data: [
        { disk_name: 'nvme0n1', read_bytes: 8192, read_count: 2, write_bytes: 4096, write_count: 1 },
        { disk_name: 'sda', read_bytes: 0, read_count: 0, write_bytes: 16384, write_count: 4 },
      ],
    });
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: `${hostname}/api/5/diskio` }));
    const rows = wrapper.findAll('.disk-row');
    expect(rows.map(row => row.get('.disk-name').text())).toEqual(['nvme0n1', 'sda']);
    expect(rows.map(row => row.get('.read .val').text())).toEqual(['8 KB/s', 'Idle']);
    expect(rows.map(row => row.get('.write .val').text())).toEqual(['4 KB/s', '16 KB/s']);
  });
});
