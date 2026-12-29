import { describe, it, expect } from 'vitest';
import { parseRssFeed } from '@/utils/RssParser';

const atom = (links) => `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Feed</title>
  ${links}
  <entry>
    <title>Post</title>
    ${links}
  </entry>
</feed>`;

describe('RssParser - Atom links', () => {
  it('treats a link without rel as the alternate link', () => {
    const feed = parseRssFeed(atom(`
      <link rel="self" href="https://example.com/feed.xml"/>
      <link href="https://example.com/"/>`));
    expect(feed.link).toBe('https://example.com/');
    expect(feed.items[0].link).toBe('https://example.com/');
  });

  it('prefers an explicit rel="alternate" link', () => {
    const feed = parseRssFeed(atom(`
      <link rel="edit" href="https://example.com/edit"/>
      <link rel="alternate" href="https://example.com/post"/>`));
    expect(feed.items[0].link).toBe('https://example.com/post');
  });

  it('falls back to the first link when there is no alternate', () => {
    const feed = parseRssFeed(atom('<link rel="related" href="https://example.com/related"/>'));
    expect(feed.items[0].link).toBe('https://example.com/related');
  });
});
