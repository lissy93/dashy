<template>
  <div class="minecraft-wrapper">
    <a class="minecraft-link" :href="serverLinkEndpoint">
      <h3 class="minecraft-title">{{ title }}</h3>
    </a>
    <div class="minecraft-icon-wrapper">
      <img :src="icon" alt="server-icon" class="minecraft-icon" />
    </div>
    <div class="minecraft-content-wrapper">
      <StatusIndicator class="status-indicator" :statusSuccess="status ? online : undefined"
        :statusText="status ? statusTooltip : undefined" />
      <span v-if="title != server" class="minecraft-server">{{ server }}<br /></span>
      <span v-if="!online" class="minecraft-status">Server Offline</span>
      <span v-if="online" class="minecraft-version">
        {{ software || (bedrock ? "Bedrock" : "Minecraft") }} {{ version }}
      </span>
      <span v-if="showLatency" class="minecraft-latency"
        title="Measured from the status API's server, not from your network">Latency: {{ latency }} ms</span>
      <ul v-if="online" class="minecraft-motd">
        <li v-for="(line, idx) in motd" :key="idx">{{ line }}</li>
      </ul>
      <div v-if="showPlayers" class="player-list">
        <span>{{ onlinePlayers }}/{{ maxPlayers }} Players</span>
        <ul>
          <li v-for="({ name, uuid }, idx) in players" :key="idx">
            <a v-if="uuid" :href="playerLinkEndpoint(uuid)">
              <img :src="playerIconEndpoint(uuid)" :alt="`${name}'s Head'`"/>{{ name }}
            </a>
            <template v-else>{{ name }}</template>
          </li>
        </ul>
      </div>
      <div v-if="showMods" class="mod-list">
        <span>{{ mods.length }} Mods</span>
        <ul>
          <li v-for="{ name, version: modVersion } in mods" :key="name">
            {{ modVersion ? `${name}=${modVersion}` : name }}
          </li>
        </ul>
      </div>
      <div v-if="showPlugins" class="plugin-list">
        <span>{{ plugins.length }} Plugins</span>
        <ul>
          <li v-for="{ name, version: pluginVersion } in plugins" :key="name">
            {{ pluginVersion ? `${name}=${pluginVersion}` : name }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import WidgetMixin from '@/mixins/WidgetMixin';
import { widgetApiEndpoints } from '@/utils/config/defaults';
import StatusIndicator from '@/components/LinkItems/StatusIndicator.vue';

/* Servers can fill the player sample with custom text lines, which all carry this ID */
const EMPTY_UUID = '00000000-0000-0000-0000-000000000000';

export default {
  mixins: [WidgetMixin],
  components: {
    StatusIndicator,
  },
  data() {
    return {
      status: false,
      online: false,
      ip: '',
      port: 0,
      hostname: '',
      iconData: null,
      motd: null,
      version: null,
      software: null,
      gamemode: null,
      mods: [],
      plugins: [],
      players: [],
      onlinePlayers: null,
      maxPlayers: null,
      latency: null,
    };
  },
  computed: {
    title() {
      return this.options.title || this.options.server || this.error('options.server not set');
    },
    alt() {
      return this.title;
    },
    icon() {
      if (this.useMcApi) {
        return this.iconData || `${widgetApiEndpoints.mcApi}icon/dynamic?address=${encodeURIComponent(this.server)}`;
      }
      return `https://api.mcsrvstat.us/icon/${this.server}`;
    },
    server() {
      return this.options.server || this.error('options.server not set');
    },
    bedrock() {
      return this.options.bedrock === true;
    },
    /* Which status API to use, either mcsrvstat (default) or mcapi */
    useMcApi() {
      return this.options.provider === 'mcapi';
    },
    showLatency() {
      return this.options.showLatency === true && this.online && Number.isFinite(this.latency);
    },
    statusTooltip() {
      if (!this.status) {
        return 'Loading...';
      }
      if (!this.online) {
        return `${this.server} Offline`;
      }
      return `${this.onlinePlayers}/${this.maxPlayers} Online`;
    },
    showPlayers() {
      return this.options.showPlayers && this.players.length > 0;
    },
    showMods() {
      return this.options.showMods && this.mods.length > 0;
    },
    showPlugins() {
      return this.options.showPlugins && this.plugins.length > 0;
    },
    endpoint() {
      if (this.useMcApi) {
        const params = new URLSearchParams({ bedrock: this.bedrock });
        if (this.options.showPlugins) params.set('query', 'true');
        return `${widgetApiEndpoints.mcApi}status/${encodeURIComponent(this.server)}?${params}`;
      }
      return `${widgetApiEndpoints.minecraftStatus}${this.bedrock ? 'bedrock/' : ''}3/${this.server}`;
    },
    serverLinkEndpoint() {
      if (this.useMcApi) {
        return `${widgetApiEndpoints.mcApiServerLink}${encodeURIComponent(this.server)}${this.bedrock ? '?bedrock=true' : ''}`;
      }
      return `${widgetApiEndpoints.minecraftServerLink}${this.server}`;
    },
  },
  methods: {
    playerIconEndpoint(uuid) {
      return `${widgetApiEndpoints.minecraftPlayerIcon}${uuid}/32.png`;
    },
    playerLinkEndpoint(uuid) {
      return `${widgetApiEndpoints.minecraftPlayerLink}${uuid}`;
    },
    /* Make GET request to the chosen status API's endpoint */
    fetchData() {
      this.startLoading();
      fetch(this.endpoint)
        .then(response => {
          // MCAPI.TR answers 404, with a normal JSON body, when a server is offline
          if (!response.ok && !(this.useMcApi && response.status === 404)) {
            this.error('Network response was not ok');
          }
          return response.json();
        })
        .then(data => {
          this.processData(this.useMcApi ? this.formatMcApiData(data) : data);
        })
        .catch(dataFetchError => {
          this.error('Unable to fetch data', dataFetchError);
        })
        .finally(() => {
          this.finishLoading();
        });
    },
    /* Convert a MCAPI.TR response into the McSrvStat.US format used by processData */
    formatMcApiData(data) {
      if (typeof data.online !== 'boolean') {
        throw new Error(data.error || 'Unexpected response');
      }
      const sample = data.players?.sample || [];
      return {
        online: data.online,
        ip: data.target?.ip,
        port: data.target?.port,
        hostname: data.query?.host,
        version: data.version?.name,
        icon: typeof data.favicon === 'string' && data.favicon.startsWith('data:image/')
          ? data.favicon
          : null,
        software: data.software,
        gamemode: data.gameMode,
        motd: { clean: (data.motd?.clean_lines || []).map((line) => line.trim()) },
        players: {
          online: data.players?.online,
          max: data.players?.max,
          list: sample
            .filter((player) => typeof player?.name === 'string')
            .map(({ name, id }) => ({
              name: name.replace(/§./g, ''),
              uuid: id === EMPTY_UUID ? null : id,
            })),
        },
        mods: (data.mod_details || []).map(({ id, version }) => ({ name: id, version })),
        plugins: (data.plugins || []).map((name) => ({ name })),
        latency: data.roundTripLatency,
      };
    },
    /* Assign data variables to the returned data */
    processData(data) {
      this.online = data.online;
      this.ip = data.ip;
      this.port = data.port;
      this.hostname = data.hostname;
      if (this.online) {
        this.version = data.version;
        this.iconData = data.icon;
        this.software = data.software;
        this.gamemode = data.gamemode;
        this.motd = data.motd.clean || [];
        this.players = data.players.list || [];
        this.onlinePlayers = data.players.online;
        this.maxPlayers = data.players.max;
        this.mods = data.mods || [];
        this.plugins = data.plugins || [];
        this.latency = data.latency;
      }
      this.status = true;
    },
    update() {
      this.fetchData();
    },
  },
};
</script>

<style scoped lang="scss">

.minecraft-wrapper {
  margin-top: -1em;
  display: grid;
  justify-content: center;
  grid-template-columns: 64px 1fr;
  color: var(--widget-text-color);
  padding-top: 0.5rem;

  .minecraft-link {
    grid-column:  1 / span 2;
    text-decoration: none;

    .minecraft-title {
      font-size: 1.2rem;
      margin: 0.25rem auto;
      border-bottom: 1px solid var(--widget-text-color);
      color: var(--widget-text-color);
    }
  }

  .minecraft-icon {
    display: flex;
    width: 100%;
    max-width: 64px;
    margin: 0.25rem auto 0;
    padding-top: 0.5rem;
    border-radius: var(--curve-factor);
  }

  .minecraft-content-wrapper {
    position: relative;
    padding: 0.5rem;

    /* Grows on hover, so must not span the row, or the dot would shift sideways */
    .status-indicator {
      width: fit-content;
    }

    .minecraft-latency {
      display: block;
    }

    ul.minecraft-motd {
      border-top: 1px dashed var(--widget-text-color);
      list-style-type: none;
      padding: 0.5rem 0;
      margin: 0.5rem 0 0 0;
    }

    .player-list,
    .mod-list,
    .plugin-list {
      span {
        font-size: 1.2rem;
        border-top: 1px dashed var(--widget-text-color);
        padding: 0.25rem 0;
        display: block;
      }
      ul {
        list-style-type: '- ';
        padding: 0;
        margin: 0;
        li {
          padding: 1rem 0;
          margin: 0;
        }
      }
    }

    .player-list {
      ul {
        li {
          padding: 0;
          list-style-type: none;
          img {
            width: 1rem;
            height: 1rem;
            float: left;
            position: relative;
            margin-right: 1em;
          }
        }
      }
    }
  }
}
</style>
<style lang="scss">
.minecraft-alt-tt {
  min-width: 20rem;
}
</style>
