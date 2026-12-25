import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import HomeMixin from '@/mixins/HomeMixin';
import Section from '@/components/LinkItems/Section.vue';
import MinimalSection from '@/components/MinimalView/MinimalSection.vue';
import SearchBar from '@/components/Settings/SearchBar.vue';
import ArrowKeyNavigation from '@/utils/ArrowKeyNavigation';

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('@/utils/auth/Auth', () => ({
  getCurrentUser: () => auth.user,
  isLoggedInAsGuest: () => false,
}));

const plex = { id: 'plex', title: 'Plex' };
const sonarr = { id: 'sonarr', title: 'Sonarr' };
const secret = { id: 'secret', title: 'Secret', displayData: { hideFromHomepage: true } };
const adminOnly = { id: 'admin', title: 'Admin', displayData: { hideForUsers: ['bob'] } };

const titles = (tiles) => tiles.map((tile) => tile.title);
const filter = (searchValue, tiles, opts) => {
  const { renderedItems, filteredItems } = HomeMixin.methods.filterTiles
    .call({ searchValue }, tiles, 'Media', opts);
  return { rendered: titles(renderedItems), filtered: titles(filteredItems) };
};

describe('HomeMixin - filterTiles', () => {
  const all = [plex, secret, sonarr];
  afterEach(() => { auth.user = null; });

  it('renders only homepage tiles when not searching', () => {
    expect(filter('', all)).toEqual({ rendered: ['Plex', 'Sonarr'], filtered: ['Plex', 'Sonarr'] });
  });

  it('keeps non-matching tiles rendered while searching', () => {
    expect(filter('plex', all)).toEqual({ rendered: ['Plex', 'Sonarr'], filtered: ['Plex'] });
  });

  it('renders hidden tiles only while they match', () => {
    expect(filter('secret', all))
      .toEqual({ rendered: ['Plex', 'Secret', 'Sonarr'], filtered: ['Secret'] });
  });

  it('renders hidden tiles when showHidden is set', () => {
    expect(filter('', all, { showHidden: true }).rendered).toEqual(['Plex', 'Secret', 'Sonarr']);
  });

  it('never renders tiles hidden from the current user', () => {
    auth.user = { user: 'bob' };
    expect(filter('admin', [plex, adminOnly])).toEqual({ rendered: ['Plex'], filtered: [] });
  });

  it('handles a missing items list', () => {
    expect(filter('', undefined)).toEqual({ rendered: [], filtered: [] });
  });
});

const mounts = [];
const ItemStub = {
  props: ['item'],
  template: '<div class="item-stub">{{ item.title }}</div>',
  mounted() { mounts.push(this.item.title); },
};

const makeStore = (state) => createStore({
  state: () => ({ editMode: false, ...state }),
  getters: {
    appConfig: () => ({ disableSmartSort: true }),
    getSectionByIndex: () => () => ({ items: [plex, sonarr] }),
  },
});

const mountWith = (component, props, state) => mount(component, {
  props: {
    groupId: 'media', index: 0, displayData: {}, items: [plex, sonarr], ...props,
  },
  global: {
    plugins: [makeStore(state)],
    mocks: { $t: (key) => key },
    stubs: { Item: ItemStub },
  },
});

const shownTitles = (wrapper) => wrapper.findAll('.item-stub')
  .filter((el) => el.element.style.display !== 'none')
  .map((el) => el.text());

beforeEach(() => { mounts.length = 0; });

describe('Section - search filtering', () => {
  const mountSection = (props, state) => mountWith(Section, { activeColCount: 1, ...props }, state);

  it('hides non-matching items without unmounting them', async () => {
    const wrapper = mountSection({ filteredItems: [plex, sonarr] });
    await wrapper.setProps({ filteredItems: [plex] });
    expect(shownTitles(wrapper)).toEqual(['Plex']);
    await wrapper.setProps({ filteredItems: [plex, sonarr] });
    expect(shownTitles(wrapper)).toEqual(['Plex', 'Sonarr']);
    expect(mounts).toEqual(['Plex', 'Sonarr']);
  });

  it('shows every item when no filtered list is given', () => {
    expect(shownTitles(mountSection())).toEqual(['Plex', 'Sonarr']);
  });

  it('only enables item drag when no items are filtered out', async () => {
    const wrapper = mountSection({ filteredItems: [plex] }, { editMode: true });
    expect(wrapper.vm.itemDragConfig.enabled).toBe(false);
    await wrapper.setProps({ filteredItems: [plex, sonarr] });
    expect(wrapper.vm.itemDragConfig.enabled).toBe(true);
  });
});

describe('MinimalSection - search filtering and tabs', () => {
  it('mounts items when their tab is first shown, then keeps them', async () => {
    const wrapper = mountWith(MinimalSection, { selected: false });
    expect(mounts).toEqual([]);
    await wrapper.setProps({ selected: true });
    await wrapper.setProps({ selected: false });
    await wrapper.setProps({ selected: true });
    expect(mounts).toEqual(['Plex', 'Sonarr']);
  });

  it('drops items that leave the list, until they are shown again', async () => {
    const wrapper = mountWith(MinimalSection, { selected: true });
    await wrapper.setProps({ selected: false, items: [plex] });
    await wrapper.setProps({ items: [plex, sonarr] });
    expect(mounts).toEqual(['Plex', 'Sonarr']);
    await wrapper.setProps({ selected: true });
    expect(mounts).toEqual(['Plex', 'Sonarr', 'Sonarr']);
  });

  it('only mounts the matching items of other tabs while searching', () => {
    const wrapper = mountWith(MinimalSection, { showAll: true, filteredItems: [plex] });
    expect(mounts).toEqual(['Plex']);
    expect(shownTitles(wrapper)).toEqual(['Plex']);
  });
});

describe('Keyboard navigation skips hidden items', () => {
  let hidden;
  let shown;

  beforeEach(() => {
    document.body.innerHTML = '<a class="item" href="#"></a>'.repeat(2);
    [hidden, shown] = document.querySelectorAll('.item');
    Object.defineProperty(hidden, 'offsetParent', { get: () => null });
    Object.defineProperty(shown, 'offsetParent', { get: () => document.body });
  });

  afterEach(() => { document.body.innerHTML = ''; });

  it('opens the first visible result on enter', () => {
    const click = vi.spyOn(shown, 'click').mockImplementation(() => {});
    SearchBar.methods.openFirstResult.call({ clearFilterInput: vi.fn() });
    expect(click).toHaveBeenCalled();
  });

  it('only moves focus between visible items', () => {
    new ArrowKeyNavigation().arrowNavigation(39);
    expect(document.activeElement).toBe(shown);
  });
});

describe('HomeMixin - checkIfResults', () => {
  it('does not count widget sections while searching', () => {
    const check = HomeMixin.methods.checkIfResults;
    const section = { widgets: [{}], filteredItems: [] };
    expect(check.call({ searchValue: '' }, [section])).toBe(false);
    expect(check.call({ searchValue: 'missing' }, [section])).toBe(true);
  });
});
