<template>
<div class="grades-reviews-wrapper">
  <div class="summary" v-if="averageRating !== null">
    <span class="average">{{ averageText }}</span>
    <span class="stars" :aria-label="`${averageText} / 5`">{{ stars(averageRating) }}</span>
    <span class="count" v-if="reviewCount !== null">
      {{ formatCount(reviewCount) }} {{ $t('widgets.grades-reviews.reviews') }}
    </span>
  </div>
  <div class="review" v-for="review in reviews" :key="review.id">
    <div class="review-head">
      <span class="stars">{{ stars(review.rating) }}</span>
      <span class="when" v-if="review.publishedAt">{{ timeAgo(review.publishedAt) }}</span>
    </div>
    <p class="text">{{ review.text }}</p>
    <p class="meta">{{ [review.author, review.site].filter(Boolean).join(' · ') }}</p>
  </div>
  <p class="none" v-if="loaded && limit > 0 && reviews.length === 0">
    {{ $t('widgets.grades-reviews.no-reviews') }}
  </p>
  <p class="via" v-if="loaded">{{ $t('widgets.grades-reviews.via') }}</p>
</div>
</template>

<script>
/**
 * Average star rating, review count and latest customer reviews of one business,
 * read-only, from the Grades.com Reviews API (https://app.grades.com/openapi.json)
 */
import WidgetMixin from '@/mixins/WidgetMixin';
import { widgetApiEndpoints } from '@/utils/config/defaults';
import { getTimeAgo, putCommasInBigNum } from '@/utils/MiscHelpers';

const isNum = (value) => typeof value === 'number' && Number.isFinite(value);

export default {
  mixins: [WidgetMixin],
  data() {
    return {
      averageRating: null,
      reviewCount: null,
      reviews: [],
      loaded: false,
      // The Grades.com API sends no CORS headers, so requests always go through Dashy's proxy
      overrideProxyChoice: true,
    };
  },
  computed: {
    /* Secret key, ideally an env var name (DASHY_GRADES_API_KEY), filled in by the proxy */
    apiKey() {
      if (!this.options.apiKey) this.error('An apiKey is required');
      return this.parseAsEnvVar(this.options.apiKey);
    },
    businessId() {
      if (!this.options.businessId) this.error('A businessId is required');
      return this.parseAsEnvVar(this.options.businessId);
    },
    /* How many of the latest reviews to list, 0 to 10 */
    limit() {
      const limit = this.options.limit;
      if (limit === undefined || limit === null) return 3;
      return Math.min(10, Math.max(0, Number.parseInt(limit, 10) || 0));
    },
    baseUrl() {
      const host = this.options.hostname || widgetApiEndpoints.gradesReviews;
      return `${host}/companies/${encodeURIComponent(this.businessId)}`;
    },
    headers() {
      return { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' };
    },
    /* One decimal, never rounded up: 4.66 reads 4.6 */
    averageText() {
      return (Math.floor(this.averageRating * 10) / 10).toFixed(1);
    },
  },
  methods: {
    fetchData() {
      if (!this.options.apiKey || !this.options.businessId) {
        this.error('The Grades.com widget needs both apiKey and businessId');
        this.finishLoading();
        return;
      }
      const requests = [this.makeRequest(`${this.baseUrl}/stats`, this.headers)];
      if (this.limit > 0) {
        // Ask for extra rows, so hidden or text-less reviews don't leave the list short
        const fetchLimit = Math.max(10, this.limit * 4);
        requests.push(this.makeRequest(
          `${this.baseUrl}/reviews?sort=newest&kind=customer&limit=${fetchLimit}`,
          this.headers,
        ));
      }
      Promise.all(requests)
        .then(([stats, reviews]) => this.processData(stats, reviews))
        .catch(() => {}); // makeRequest has already shown the error
    },
    processData(statsResponse, reviewsResponse) {
      const stats = (statsResponse && statsResponse.data) || {};
      this.averageRating = isNum(stats.average_rating) ? stats.average_rating : null;
      if (isNum(stats.reviews_total)) this.reviewCount = stats.reviews_total;
      else this.reviewCount = isNum(stats.total) ? stats.total : null;
      const rows = reviewsResponse && Array.isArray(reviewsResponse.data)
        ? reviewsResponse.data : [];
      this.reviews = rows
        .filter((row) => row && typeof row === 'object' && row.hidden !== true)
        .filter((row) => !row.kind || row.kind === 'customer')
        .filter((row) => row.text_policy !== 'aggregate' && isNum(row.rating))
        .filter((row) => typeof row.text === 'string' && row.text.trim() !== '')
        .slice(0, this.limit)
        .map((row) => ({
          id: row.uuid,
          rating: row.rating,
          text: row.text.replace(/\s+/g, ' ').trim(),
          author: row.author || '',
          site: row.site_name || row.source_name || '',
          publishedAt: row.published_at || null,
        }));
      this.loaded = true;
    },
    stars(rating) {
      const full = Math.max(0, Math.min(5, Math.round(rating)));
      return '★'.repeat(full) + '☆'.repeat(5 - full);
    },
    formatCount(count) {
      return putCommasInBigNum(count);
    },
    timeAgo(date) {
      return getTimeAgo(date);
    },
  },
};
</script>

<style scoped lang="scss">
.grades-reviews-wrapper {
  color: var(--widget-text-color);
  .summary {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    .average {
      font-size: 2rem;
      font-weight: bold;
    }
    .count {
      opacity: var(--dimming-factor);
    }
  }
  .stars {
    color: var(--warning);
    letter-spacing: 1px;
  }
  .review {
    padding: 0.5rem 0;
    border-top: 1px dashed var(--widget-text-color);
    .review-head {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      .when {
        opacity: var(--dimming-factor);
      }
    }
    p.text {
      margin: 0.25rem 0;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    p.meta {
      margin: 0;
      font-size: 0.8rem;
      opacity: var(--dimming-factor);
    }
  }
  p.none, p.via {
    margin: 0.25rem 0 0;
    font-size: 0.8rem;
    opacity: var(--dimming-factor);
  }
}
</style>
