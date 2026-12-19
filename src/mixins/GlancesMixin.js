/** Reusable mixin for all Glances widgets */
import request from '@/utils/request';

/* Each Glances host's API version, so it's only checked once */
const apiVersions = {};

const isMetadata = (key) => key.startsWith('_') || key === 'time_since_update';

/* Turns Glances 5 history into the [time, value] pairs of earlier versions */
const historyToPairs = ({ timestamps, series = {} }) => {
  const toPairs = (values) => timestamps.map((time, index) => [time * 1000, values[index]]);
  const history = {};
  Object.entries(series).forEach(([field, values]) => {
    if (Array.isArray(values)) {
      history[field] = toPairs(values);
    } else {
      Object.entries(values).forEach(([item, itemValues]) => {
        history[`${item}_${field}`] = toPairs(itemValues);
      });
    }
  });
  return history;
};

export default {
  data: () => ({ detectedApiVersion: 4 }),
  computed: {
    /* Required, hostname (e.g. IP + port) for Glances instance */
    hostname() {
      if (!this.options.hostname) this.error('You must specify a \'hostname\' for Glances');
      return this.options.hostname?.replace(/\/$/, '');
    },
    /* Optionally specify the API version, otherwise it's detected */
    apiVersion() {
      return this.options.apiVersion || this.detectedApiVersion;
    },
    /* Glances 4 and earlier use some different endpoints */
    isLegacyApi() {
      return Number(this.apiVersion) < 5;
    },
    /* Optionally specify basic auth credentials for Glances instance */
    credentials() {
      if (this.options.username && this.options.password) {
        const stringifiedUser = `${this.options.username}:${this.options.password}`;
        return { Authorization: `Basic ${window.btoa(stringifiedUser)}` };
      }
      return null;
    },
  },
  methods: {
    /* Make the request to Glances API, and calls handler function with results
    * Requires endpoint attribute and processData method to be implemented by child */
    fetchData() {
      this.detectApiVersion()
        .then(() => this.makeRequest(this.endpoint, this.credentials))
        .then((data) => this.processData(this.normalizeGlancesData(data)))
        .catch(this.explainNotFound);
    },
    /* Glances 5 added /status, which gives its API version. Older versions return 404 */
    async detectApiVersion(host = this.hostname) {
      if (this.options.apiVersion) return this.options.apiVersion;
      apiVersions[host] ||= request(this.requestConfig(`${host}/status`))
        .then(({ data }) => data?.version || 4)
        .catch((error) => {
          if (error.response?.status !== 404) delete apiVersions[host];
          return 4;
        });
      this.detectedApiVersion = await apiVersions[host];
      return this.detectedApiVersion;
    },
    /* Request config for a Glances URL, sent via the CORS proxy if enabled */
    requestConfig(url) {
      return {
        url: this.useProxy ? this.proxyReqEndpoint : url,
        headers: this.useProxy ? this.proxyHeaders(url, this.credentials) : this.credentials,
        timeout: this.requestTimeout,
      };
    },
    /* Returns URL to Glances API endpoint */
    makeGlancesUrl(apiPath) {
      return `${this.hostname}/api/${this.apiVersion}/${apiPath}`;
    },
    /* Returns URL to the recent history of a plugin's stats */
    makeGlancesHistoryUrl(plugin, limit) {
      return this.makeGlancesUrl(this.isLegacyApi
        ? `${plugin}/history/${limit}`
        : `${plugin}/history?nb=${limit}`);
    },
    /* Converts Glances 5 responses into the format returned by earlier versions */
    normalizeGlancesData(data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
      if (Array.isArray(data.data)) return data.data;
      if (Array.isArray(data.timestamps)) return historyToPairs(data);
      const stats = Object.entries(data).filter(([key]) => !isMetadata(key));
      return Object.fromEntries(stats);
    },
    /* A 404 usually means apiVersion doesn't match the version of Glances */
    explainNotFound(error) {
      if (error?.response?.status !== 404) return;
      this.error(`Glances API v${this.apiVersion} not found. Set apiVersion to your Glances `
        + 'major version (e.g. 3 for Glances 3.x), and check the plugin is enabled');
    },
  },
};
