<template>
<div class="glances-alerts-wrapper" v-if="alerts">
  <div class="alert-row" v-for="(alert, index) in alerts" :key="index">
    <p class="time" v-tooltip="tooltip(`${alert.timeAgo}<br>Lasted: ${alert.lasted}`, true)">
      {{ alert.time }}
      <span v-if="alert.ongoing" class="ongoing">Ongoing</span>
    </p>
    <div class="alert-info" v-tooltip="tooltip(alert.minMax, true)">
      <span class="category">{{ alert.category }}</span>
      <template v-if="alert.value !== undefined">
        - <span class="value">{{ alert.value }}%</span>
      </template>
    </div>
    <p :class="`severity ${alert.severity.toLowerCase()}`">{{ alert.severity }}</p>
  </div>
</div>
<div v-else-if="noResults" class="no-alerts">
  <p class="no-alert-title">System is Healthy</p>
  <p class="no-alert-info">There are no active alerts</p>
</div>
</template>

<script>
import WidgetMixin from '@/mixins/WidgetMixin';
import GlancesMixin from '@/mixins/GlancesMixin';
import { timestampToDateTime, getTimeAgo, getTimeDifference } from '@/utils/MiscHelpers';

export default {
  mixins: [WidgetMixin, GlancesMixin],
  data() {
    return {
      alerts: null,
      noResults: false,
    };
  },
  computed: {
    endpoint() {
      return this.makeGlancesUrl(this.isLegacyApi ? 'alert' : 'alert/incidents');
    },
  },
  methods: {
    processData(alertData) {
      const alerts = this.isLegacyApi
        ? alertData.map(this.fromAlert)
        : alertData.incidents.map(this.fromIncident);
      this.noResults = alerts.length === 0;
      this.alerts = this.noResults ? null : alerts;
    },
    fromAlert(alert) {
      const round = (num) => ((num && typeof num === 'number') ? Math.round(num) : num);
      const begin = alert.begin * 1000;
      const ongoing = alert.end === -1;
      return {
        time: timestampToDateTime(begin),
        ongoing,
        timeAgo: getTimeAgo(begin),
        lasted: ongoing ? 'Ongoing' : getTimeDifference(begin, alert.end * 1000),
        severity: alert.state,
        category: alert.type,
        value: round(alert.sum),
        minMax: `Min: ${round(alert.min)}%<br>Avg: `
          + `${round(alert.avg)}%<br>Max: ${round(alert.max)}%`,
      };
    },
    /* Glances 5 incidents don't include the alert's values */
    fromIncident(incident) {
      const { begin, ongoing } = incident;
      const category = [incident.plugin.toUpperCase(), incident.key, incident.field];
      return {
        time: begin ? timestampToDateTime(begin) : '',
        ongoing,
        timeAgo: begin ? getTimeAgo(begin) : '',
        lasted: ongoing ? 'Ongoing' : (incident.duration || 'Unknown'),
        severity: incident.level.toUpperCase(),
        category: category.filter(Boolean).join(' '),
      };
    },
  },
};
</script>

<style scoped lang="scss">
.glances-alerts-wrapper {
  .alert-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--widget-text-color);
    .time {
      max-width: 25%;
      margin: 0.25rem 0;
      span.ongoing {
        display: block;
        padding: 0.25rem;
        margin: 0.2rem 0;
        font-weight: bold;
        font-size: 0.85rem;
        width: fit-content;
        color: var(--error);
        border: 1px solid var(--error);
        border-radius: var(--curve-factor);
      }
    }
    .alert-info {
      .category {}
      .value {
        font-family: var(--font-monospace);
        font-weight: bold;
      }
    }
    .severity {
      padding: 0.25rem;
      font-size: 0.85rem;
      border-radius: var(--curve-factor);
      color: var(--black);
      font-weight: bold;
      cursor: default;
      border: 1px solid var(--widget-text-color);
      &.warning { color: var(--warning); border-color: var(--warning); }
      &.critical { color: var(--danger); border-color: var(--danger); }
    }
    &:not(:last-child) {
      border-bottom: 1px dashed var(--widget-text-color);
    }
  }
}
p.no-alert-title {
  margin: 0.5rem 0;
  font-weight: bold;
  text-align: center;
  color: var(--success);
 }
p.no-alert-info {
  margin: 0.5rem 0;
  font-style: italic;
  text-align: center;
  opacity: var(--dimming-factor);
  color: var(--widget-text-color);
}
</style>
