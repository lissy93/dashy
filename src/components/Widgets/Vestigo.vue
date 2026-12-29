<template>
<div class="vestigo-wrapper" v-if="stats">
  <div class="stats">
    <div v-for="stat in stats" :key="stat.label" class="stat">
      <span class="stat-value">{{ stat.value }}</span>
      <span class="stat-label">{{ stat.label }}</span>
    </div>
  </div>
  <a
    v-for="game in games"
    :key="game.id"
    :href="game.url"
    class="game"
    target="_blank"
    rel="noopener noreferrer"
  >
    <img v-if="game.cover && !hideCovers" :src="game.cover" class="game-cover" alt="" />
    <span class="game-title">{{ game.title }}</span>
    <span v-if="game.live" class="game-live">{{ $t('widgets.vestigo.playing-now') }}</span>
    <span v-else class="game-time">{{ game.time }}</span>
  </a>
</div>
</template>

<script>
import WidgetMixin from '@/mixins/WidgetMixin';

export default {
  mixins: [WidgetMixin],
  data() {
    return {
      stats: null,
      games: [],
    };
  },
  computed: {
    host() {
      return (this.parseAsEnvVar(this.options.host) || '').replace(/\/+$/, '');
    },
    /* Only needed when the server has a password */
    authHeaders() {
      const apiKey = this.parseAsEnvVar(this.options.apiKey);
      return apiKey ? { Authorization: `Bearer ${apiKey}` } : null;
    },
    /* Number of recent games to list, Vestigo returns up to 12 */
    limit() {
      return this.options.limit ?? 5;
    },
    hideCovers() {
      return this.options.hideCovers || false;
    },
  },
  methods: {
    fetchData() {
      if (!this.host) {
        this.error('A host is required, please see the docs for more info');
        this.finishLoading();
        return;
      }
      this.makeRequest(`${this.host}/api/v1/glance`, this.authHeaders)
        .then(this.processData)
        .catch(() => {}); // Already reported by makeRequest
    },
    processData(data) {
      if (!data?.lifetime || !Array.isArray(data.games)) {
        this.error('Unexpected response, please check that host is your Vestigo server');
        return;
      }
      this.stats = [
        { label: this.$t('widgets.vestigo.today'), value: this.formatTime(data.today.minutes) },
        { label: this.$t('widgets.vestigo.last-7-days'), value: this.formatTime(data.week.minutes) },
        { label: this.$t('widgets.vestigo.day-streak'), value: data.streak.current },
        { label: this.$t('widgets.vestigo.all-time'), value: this.formatTime(data.lifetime.minutes) },
      ];
      const liveGame = data.playing?.live ? data.playing.game_id : null;
      this.games = data.games.slice(0, this.limit).map((game) => ({
        id: game.game_id,
        title: game.title,
        cover: game.cover,
        time: this.formatTime(game.total_minutes),
        live: game.game_id === liveGame,
        url: `${this.host}/game/${game.game_id}`,
      }));
    },
    /* 45 --> 45m, 90 --> 1.5h, 100000 --> 1,667h */
    formatTime(minutes) {
      if (minutes < 60) return `${minutes}m`;
      const hours = minutes / 60;
      return `${hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours).toLocaleString()}h`;
    },
  },
};
</script>

<style scoped lang="scss">
.vestigo-wrapper {
  color: var(--widget-text-color);
  .stats {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.25rem 0 0.5rem;
  }
  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .stat-value {
    font-size: 1.2rem;
    font-weight: bold;
  }
  .stat-label {
    font-size: 0.8rem;
    opacity: var(--dimming-factor);
  }
  .game {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0;
    color: var(--widget-text-color);
    text-decoration: none;
    border-top: 1px dashed var(--widget-text-color);
    &:hover .game-title { text-decoration: underline; }
  }
  .game-cover {
    width: 1.5rem;
    height: 2rem;
    object-fit: cover;
    border-radius: var(--curve-factor);
  }
  .game-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .game-time { opacity: var(--dimming-factor); }
  .game-live { color: var(--success); }
}
</style>
