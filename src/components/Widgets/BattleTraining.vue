<template>
<div class="battle-training-wrapper">
  <!-- battle.training Ladder -->
  <div class="bots-wrapper" v-if="bots.length">
    <div
      class="bot-row"
      v-for="bot in bots"
      :key="bot.bot"
      :class="{ 'is-tracked': isTracked(bot) }"
    >
      <span class="bot-rank">{{ bot.rank }}</span>
      <a class="bot-main" :href="botUrl(bot)" target="_blank" rel="noopener noreferrer">
        <span class="bot-name">{{ bot.bot }}</span>
        <span class="bot-meta" v-if="bot.agent || bot.model">
          {{ [bot.agent, bot.model].filter(Boolean).join(' / ') }}
        </span>
      </a>
      <span class="bot-stats">
        <span class="bot-score">{{ bot.score }}</span>
        <span class="bot-record">{{ bot.wins }}W {{ bot.losses }}L {{ bot.draws }}D</span>
      </span>
    </div>
    <p class="attribution">
      Source:
      <a href="https://battle.training/data" target="_blank" rel="noopener noreferrer">
        battle.training</a> (CC BY 4.0)
    </p>
  </div>
  <p class="no-data" v-else-if="loaded">No bots on the ladder yet.</p>
</div>
</template>

<script>
import WidgetMixin from '@/mixins/WidgetMixin';
import { widgetApiEndpoints } from '@/utils/config/defaults';

export default {
  mixins: [WidgetMixin],
  data() {
    return {
      rows: [],
      loaded: false,
    };
  },
  computed: {
    /* How many of the top bots to show (1-25, default 5) */
    limit() {
      const limit = parseInt(this.options.limit, 10);
      if (Number.isNaN(limit)) return 5;
      return Math.min(Math.max(limit, 1), 25);
    },
    /* Optional: name of your own bot, always shown and highlighted */
    trackedBot() {
      return typeof this.options.bot === 'string' ? this.options.bot.trim() : '';
    },
    /* Top `limit` bots, plus the tracked bot appended if it ranks lower */
    bots() {
      const top = this.rows.slice(0, this.limit);
      if (!this.trackedBot || top.some((bot) => this.isTracked(bot))) return top;
      const tracked = this.rows.find((bot) => this.isTracked(bot));
      return tracked ? [...top, tracked] : top;
    },
  },
  methods: {
    fetchData() {
      this.makeRequest(widgetApiEndpoints.battleTraining)
        .then((data) => {
          this.rows = Array.isArray(data?.rows) ? data.rows : [];
          this.loaded = true;
          if (this.trackedBot && !this.rows.some((bot) => this.isTracked(bot))) {
            this.error(`Bot "${this.trackedBot}" is not on the battle.training ladder`, null, true);
          }
        })
        .catch(() => { this.loaded = true; });
    },
    isTracked(bot) {
      return !!this.trackedBot && bot.bot === this.trackedBot;
    },
    botUrl(bot) {
      return `https://battle.training/bots/${encodeURIComponent(bot.bot)}`;
    },
  },
};
</script>

<style scoped lang="scss">
.battle-training-wrapper {
  .bot-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border-top: 1px dashed var(--widget-text-color);
    padding: 0.4rem 0.25rem;
    color: var(--widget-text-color);
    &.is-tracked {
      background: var(--widget-accent-color, rgba(127, 127, 127, 0.15));
      border-radius: 0.25rem;
    }
    .bot-rank {
      min-width: 1.5rem;
      text-align: right;
      font-weight: bold;
      opacity: var(--dimming-factor);
    }
    .bot-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      text-decoration: none;
      color: var(--widget-text-color);
      .bot-name {
        font-weight: bold;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .bot-meta {
        font-size: 0.75rem;
        opacity: var(--dimming-factor);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
    .bot-stats {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      .bot-score {
        font-weight: bold;
      }
      .bot-record {
        font-size: 0.75rem;
        opacity: var(--dimming-factor);
        white-space: nowrap;
      }
    }
  }
  .attribution, .no-data {
    font-size: 0.75rem;
    margin: 0.4rem 0 0;
    opacity: var(--dimming-factor);
    color: var(--widget-text-color);
    a {
      color: var(--widget-text-color);
    }
  }
}
</style>
