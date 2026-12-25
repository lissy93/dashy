import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { shallowMount, flushPromises } from '@vue/test-utils';
import request from '@/utils/request';
import NanoWalletBalance, { rawToXno } from '@/components/Widgets/NanoWalletBalance.vue';

vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

const address = 'nano_1nanode8ngaakzbck8smq6ru9bethqwyehomf79sae1k7xd47dkidjqzffeg';

/* Responses of a public node (node.somenano.com) for the address above, trimmed */
const accountInfo = {
  frontier: '44DF0057D33D38C317A35CF9F034B9189BAE031DE032B385E3F453E5FD5ED279',
  balance: '437022401290003970326450322946',
  modified_timestamp: '1613691117',
  block_count: '52',
  receivable: '9999999999999999999999999',
};
const accountHistory = {
  account: address,
  history: [
    {
      type: 'send',
      account: 'nano_3j834c8c83qtejze6wagothgjj7oq9p1dewgbpycy7dcq1ux1tb7qspinyx5',
      amount: '1000000000000000000000000000000',
      local_timestamp: '1613691117',
      height: '52',
      hash: '44DF0057D33D38C317A35CF9F034B9189BAE031DE032B385E3F453E5FD5ED279',
    },
    {
      type: 'receive',
      account: 'nano_17oc98sqccfqqfah8jggkziu8i6ar8biq7syxqcd6e1sagje11gts88gfj95',
      amount: '1388600000000000000000000000000',
      local_timestamp: '1613691036',
      height: '51',
      hash: 'DBC054BDCAB0C30980A06A5F698AD4F9001607E4480B37880D53E7DDF043D962',
    },
  ],
};

const respond = (info, history) => {
  request.mockImplementation(({ data }) => {
    const { action } = JSON.parse(data);
    return Promise.resolve({ data: action === 'account_info' ? info : history });
  });
};

const tooltip = { mounted: () => {} };

async function mount(options = {}) {
  const wrapper = shallowMount(NanoWalletBalance, {
    props: { options: { address, ...options } },
    global: { directives: { tooltip } },
  });
  await flushPromises();
  return wrapper;
}

describe('rawToXno', () => {
  it('converts raw to XNO exactly, rounding down', () => {
    expect(rawToXno('437022401290003970326450322946')).toBe('0.437022');
    expect(rawToXno('2309418301431779301202604311183361')).toBe('2309.418301');
    expect(rawToXno('1000000000000000000000000000000', 2)).toBe('1.00');
    expect(rawToXno('1', 6)).toBe('0.000000');
    expect(rawToXno('1388600000000000000000000000000', 0)).toBe('1');
  });

  it('treats a missing or invalid amount as zero', () => {
    expect(rawToXno(undefined)).toBe('0.000000');
    expect(rawToXno('not-a-number')).toBe('0');
  });
});

describe('NanoWalletBalance widget', () => {
  beforeEach(() => {
    request.mockReset();
    respond(accountInfo, accountHistory);
  });

  it('posts account_info and account_history to the default node', async () => {
    await mount({ limit: 5 });
    const calls = request.mock.calls.map(([config]) => config);
    expect(calls.map((c) => c.url)).toEqual([
      'https://node.somenano.com/proxy', 'https://node.somenano.com/proxy',
    ]);
    expect(calls.every((c) => c.method === 'POST')).toBe(true);
    expect(calls.map((c) => JSON.parse(c.data))).toEqual([
      { action: 'account_info', account: address, receivable: 'true' },
      { action: 'account_history', account: address, count: '5' },
    ]);
  });

  it('uses a custom node when rpc is set', async () => {
    await mount({ rpc: 'http://127.0.0.1:7076' });
    expect(request.mock.calls[0][0].url).toBe('http://127.0.0.1:7076');
  });

  it('shows the balance, receivable amount and block count', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.main-balance').text()).toBe('0.437022 XNO');
    const rows = wrapper.findAll('.balance-info-row .amount').map((n) => n.text());
    expect(rows[0]).toBe('0.000009 XNO');
    expect(rows[1]).toBe('52');
  });

  it('lists sends and receives, linking each block to the explorer', async () => {
    const wrapper = await mount();
    const rows = wrapper.findAll('.transaction-row');
    expect(rows.map((r) => r.find('.amount').text())).toEqual(['-1.000000 XNO', '+1.388600 XNO']);
    expect(rows[0].find('.amount').classes()).toContain('out');
    expect(rows[1].find('.amount').classes()).toContain('in');
    expect(rows[0].attributes('href'))
      .toBe('https://nanexplorer.com/nano/block/44DF0057D33D38C317A35CF9F034B9189BAE031DE032B385E3F453E5FD5ED279');
  });

  it('links the address to the explorer and encodes it in the QR code', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.wallet-address').attributes('href'))
      .toBe(`https://nanexplorer.com/nano/account/${address}`);
    expect(wrapper.find('img.wallet-qr').attributes('src'))
      .toBe(`https://quickchart.io/qr?size=150&margin=1&text=nano:${address}`);
  });

  it('can hide the QR code', async () => {
    expect((await mount({ hideQrCode: true })).find('img.wallet-qr').exists()).toBe(false);
  });

  it('shows an account that was never opened as zero, not as an error', async () => {
    respond({ error: 'Account not found' }, { error: 'Account not found' });
    const wrapper = await mount();
    expect(wrapper.find('.main-balance').text()).toBe('0.000000 XNO');
    expect(wrapper.findAll('.balance-info-row .amount').map((n) => n.text())[2]).toBe('Not opened yet');
    expect(wrapper.findAll('.transaction-row')).toHaveLength(0);
  });

  it('shows XNO already sent to an account that was never opened', async () => {
    request.mockImplementation(({ data }) => {
      const { action } = JSON.parse(data);
      if (action === 'account_balance') {
        /* above 2^53 raw: 1.234567890123456789012345678901 XNO */
        return Promise.resolve({ data: { balance: '0', receivable: '1234567890123456789012345678901' } });
      }
      return Promise.resolve({ data: { error: 'Account not found' } });
    });
    const wrapper = await mount();
    expect(wrapper.find('.main-balance').text()).toBe('0.000000 XNO');
    const rows = wrapper.findAll('.balance-info-row .amount').map((n) => n.text());
    expect(rows[0]).toBe('1.234567 XNO');
    expect(rows[2]).toBe('Not opened yet');
  });
});
