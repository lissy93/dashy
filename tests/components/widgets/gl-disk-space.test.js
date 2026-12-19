import { describe, expect, it, vi } from 'vitest';
import GlDiskSpace from '@/components/Widgets/GlDiskSpace.vue';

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

function readDisks(response) {
  const state = GlDiskSpace.data();
  GlDiskSpace.methods.processData.call(state, response);
  return state.disks;
}

describe('GlDiskSpace', () => {
  it('reads the disk rows from a Glances 5 response envelope', () => {
    expect(readDisks({ data: disks, _key: 'mnt_point', time_since_update: 0 })).toEqual(disks);
  });

  it('continues to accept a bare Glances 4 array', () => {
    expect(readDisks(disks)).toEqual(disks);
  });

  it('handles empty and malformed disk responses', () => {
    expect(readDisks({ data: [] })).toEqual([]);
    expect(readDisks([])).toEqual([]);
    expect(readDisks({ data: 'not a disk list' })).toBeNull();
    expect(readDisks(null)).toBeNull();
  });
});
