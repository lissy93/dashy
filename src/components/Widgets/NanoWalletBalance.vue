<template>
<div class="nano-wallet-wrapper">
  <p class="wallet-title">{{ label }}</p>
  <a :href="explorerLink" class="wallet-address" target="_blank" rel="noreferrer">{{ address }}</a>
  <div class="balance-inner">
    <img v-if="!hideQrCode" :src="qrCode" alt="QR Code" class="wallet-qr" />
    <div v-if="balances" class="balances-section">
      <p class="main-balance">{{ balances.current }}</p>
      <div class="balance-info">
        <div class="balance-info-row">
          <span class="label">Receivable:</span>
          <span class="amount">{{ balances.receivable }}</span>
        </div>
        <div class="balance-info-row">
          <span class="label">Blocks:</span>
          <span class="amount">{{ balances.blockCount }}</span>
        </div>
        <div class="balance-info-row">
          <span class="label">Last Activity:</span>
          <span class="amount">{{ balances.lastActivity }}</span>
        </div>
      </div>
    </div>
  </div>
  <div class="transactions" v-if="transactions && transactions.length">
    <p class="transactions-title">Recent Transactions</p>
    <a class="transaction-row"
      v-for="transaction in transactions"
      :key="transaction.hash"
      :href="transaction.url"
      target="_blank"
      rel="noreferrer"
      v-tooltip="makeTransactionTooltip(transaction)"
    >
      <span class="date">{{ transaction.date }}</span>
      <span :class="`amount ${transaction.incoming ? 'in' : 'out'}`">
        {{ transaction.incoming ? '+' : '-'}}{{ transaction.amount }}
      </span>
    </a>
  </div>
</div>
</template>

<script>
import WidgetMixin from '@/mixins/WidgetMixin';
import { widgetApiEndpoints } from '@/utils/config/defaults';
import { timestampToDate, timestampToTime, getTimeAgo } from '@/utils/MiscHelpers';

/* 1 XNO is 10^30 raw, the unit the node RPC returns every amount in */
const RAW_PER_XNO = 10n ** 30n;

/* Converts a raw amount (a string of up to 39 digits) to XNO, rounded down to `decimals` */
export const rawToXno = (raw, decimals = 6) => {
  let value;
  try {
    value = BigInt(raw || 0);
  } catch {
    return '0';
  }
  const whole = value / RAW_PER_XNO;
  const fraction = (value % RAW_PER_XNO).toString().padStart(30, '0').slice(0, decimals);
  return decimals > 0 ? `${whole}.${fraction}` : `${whole}`;
};

export default {
  mixins: [WidgetMixin],
  computed: {
    address() {
      if (!this.options.address) this.error('You must specify a Nano address, e.g. nano_1abc...');
      return this.parseAsEnvVar(this.options.address || '');
    },
    label() {
      return this.options.label || 'Nano Wallet';
    },
    rpc() {
      return this.options.rpc || widgetApiEndpoints.nanoRpc;
    },
    limit() {
      return this.options.limit || 10;
    },
    decimals() {
      return this.options.decimals !== undefined ? this.options.decimals : 6;
    },
    hideQrCode() {
      return this.options.hideQrCode || false;
    },
    explorerLink() {
      return `https://nanexplorer.com/nano/account/${this.address}`;
    },
    qrCode() {
      return `${widgetApiEndpoints.nanoQrCode}?size=150&margin=1&text=nano:${this.address}`;
    },
  },
  data() {
    return {
      balances: null,
      transactions: null,
    };
  },
  methods: {
    rpcRequest(body) {
      return this.makeRequest(this.rpc, { 'Content-Type': 'application/json' }, 'POST', body);
    },
    fetchData() {
      const account = this.address;
      Promise.all([
        this.rpcRequest({ action: 'account_info', account, receivable: 'true' }),
        this.rpcRequest({ action: 'account_history', account, count: String(this.limit) }),
      ]).then(([info, history]) => {
        if (info && info.error === 'Account not found') {
          /* An unopened account can still have XNO waiting for it: account_balance reports it */
          return this.rpcRequest({ action: 'account_balance', account })
            .catch(() => null)
            .then((waiting) => this.processData(info, history, waiting));
        }
        return this.processData(info, history);
      }).catch(() => {});
    },
    formatAmount(raw) {
      return `${rawToXno(raw, this.decimals)} XNO`;
    },
    processData(info, history, waiting = null) {
      const notOpened = info && info.error === 'Account not found';
      if (info && info.error && !notOpened) {
        this.error(`Nano node returned an error: ${info.error}`);
        return;
      }
      const lastModified = notOpened ? null : Number(info.modified_timestamp) * 1000;
      this.balances = {
        current: this.formatAmount(notOpened ? '0' : info.balance),
        receivable: this.formatAmount(notOpened
          ? ((waiting && !waiting.error && (waiting.receivable || waiting.pending)) || '0')
          : (info.receivable || info.pending)),
        blockCount: notOpened ? 0 : Number(info.block_count),
        lastActivity: lastModified ? getTimeAgo(lastModified) : 'Not opened yet',
      };
      const blocks = (history && Array.isArray(history.history)) ? history.history : [];
      this.transactions = blocks.slice(0, this.limit).map((block) => {
        const timestamp = Number(block.local_timestamp) * 1000;
        return {
          hash: block.hash,
          amount: this.formatAmount(block.amount),
          date: timestamp ? timestampToDate(timestamp) : '',
          time: timestamp ? timestampToTime(timestamp) : '',
          height: block.height,
          counterparty: block.account,
          incoming: block.type === 'receive',
          url: `https://nanexplorer.com/nano/block/${block.hash}`,
        };
      });
    },
    makeTransactionTooltip(transaction) {
      return this.tooltip(
        `At ${transaction.time}<br>`
        + `<b>Height:</b> ${transaction.height}<br>`
        + `<b>${transaction.incoming ? 'From' : 'To'}:</b> ${transaction.counterparty}`,
        true,
      );
    },
  },
};
</script>

<style scoped lang="scss">
.nano-wallet-wrapper {
  max-width: 30rem;
  margin: 0 auto;
  a.wallet-address {
    display: block;
    margin: 0.5rem 0;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: var(--dimming-factor);
    color: var(--widget-text-color);
    font-family: var(--font-monospace);
  }
  .balance-inner {
    display: flex;
    justify-content: space-around;
    img.wallet-qr {
      max-width: 7rem;
      margin: 0.5rem 0;
      border-radius: var(--curve-factor);
    }
    .balances-section {
      p {
        color: var(--widget-text-color);
        font-family: var(--font-monospace);
        cursor: default;
        margin: 0.5rem;
      }
      p.main-balance {
        font-size: 1.5rem;
      }
      .balance-info .balance-info-row {
        opacity: var(--dimming-factor);
        color: var(--widget-text-color);
        display: flex;
        justify-content: space-between;
        font-size: 0.8rem;
        margin: 0.2rem 0.5rem;
        span.amount {
          font-family: var(--font-monospace);
        }
      }
    }
  }
  p.wallet-title, p.transactions-title {
    color: var(--widget-text-color);
    margin: 0.5rem 0 0.25rem;
    font-size: 1.2rem;
    font-weight: bold;
  }
  .transactions .transaction-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0;
    text-decoration: none;
    span {
      color: var(--widget-text-color);
      font-family: var(--font-monospace);
    }
    span.amount {
      &.in { color: var(--success); }
      &.out { color: var(--danger); }
    }
    &:not(:last-child) { border-bottom: 1px dashed var(--widget-text-color); }
  }
}
</style>
