<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue';

import {
  Archive,
  Book,
  Folder,
  Journal,
  NavArrowDown,
  NavArrowRight,
  NavArrowUp,
  Page,
  Plus,
  Trash,
  Upload
} from '../../components/icons/icons.js';
import { t } from '../../i18n.js';

const props = defineProps({
  nodes: {
    type: Array,
    required: true
  },
  directory: {
    type: Object,
    default: null
  },
  groupId: {
    type: String,
    required: true
  },
  bookTitle: {
    type: String,
    default: ''
  },
  contentsTitle: {
    type: String,
    default: ''
  },
  showOnline: Boolean,
  selectedKey: {
    type: String,
    default: ''
  },
  listLoading: {
    type: Object,
    required: true
  },
  listErrors: {
    type: Object,
    required: true
  },
  busy: Boolean
});
const emit = defineEmits([
  'select-group',
  'select',
  'expand',
  'refresh',
  'add',
  'remove',
  'move',
  'import',
  'archive'
]);
const menu = ref('');
const expanded = ref(new Set(['group:local']));
const scrollTop = ref(0);
const menuOffset = ref(0);
const menuFont = ref('');
const topbar = ref(null);
const menuBar = ref(null);
const popup = ref(null);
const trigger = ref(null);
const menuId = useId();
const rowHeight = 30;
const indentWidth = 16;
const disclosureWidth = 30;
const actionWidth = 23;
const pageRows = 12;
const overscan = 4;
const groups = computed(() =>
  props.nodes.filter((node) => props.showOnline || node.id === 'local')
);
const currentGroup = computed(
  () => groups.value.find((node) => node.id === props.groupId) || groups.value[0]
);
const triggers = computed(() => [
  {
    id: 'type',
    label: t(currentGroup.value?.label || '图书类型')
  },
  {
    id: 'books',
    label: props.bookTitle || t('图书与版本')
  },
  {
    id: 'contents',
    label: props.contentsTitle || t('章节与小节'),
    disabled: !props.directory
  }
]);

function keyOf(node) {
  return `${node.type}:${node.id}`;
}

function expand(type, id) {
  const key = `${type}:${id}`;
  if (!expanded.value.has(key)) {
    expanded.value = new Set(expanded.value).add(key);
  }
}

function toggle(node) {
  const key = keyOf(node);
  if (expanded.value.has(key)) {
    const next = new Set(expanded.value);
    next.delete(key);
    expanded.value = next;
  } else {
    expand(node.type, node.id);
    emit('expand', node);
  }
}

const menuRoot = computed(() => {
  if (menu.value === 'books') {
    return currentGroup.value;
  }
  if (menu.value === 'contents') {
    return props.directory;
  }
  return null;
});

const rows = computed(() => {
  const books = menu.value === 'books';
  const children = menuRoot.value?.children || [];
  const roots = books ? children : children.filter((node) => node.type === 'chapter');
  const result = [];
  if (books && currentGroup.value) {
    const id = currentGroup.value.id === 'archived' ? 'online' : currentGroup.value.id;
    const error = props.listErrors[id];
    const loading = props.listLoading[id];
    if (error || loading || !roots.length) {
      result.push({
        key: 'books:status',
        error,
        text: error || t(loading ? '加载中...' : '暂无内容')
      });
    }
  }
  if (menu.value === 'contents' && !roots.length) {
    result.push({
      key: 'contents:empty',
      text: t('暂无内容')
    });
  }
  function append(nodes, depth) {
    for (const [index, original] of nodes.entries()) {
      const key = keyOf(original);
      let children = original.children;
      if (books && original.type === 'lecture') {
        const versions = children?.filter((child) => child.type === 'version');
        children = versions?.length ? versions : undefined;
      } else if (books && original.type === 'version') {
        children = undefined;
      }
      const open = expanded.value.has(key);
      const node = {
        ...original,
        children,
        expanded: open
      };
      result.push({
        key,
        node,
        depth,
        index,
        siblingCount: nodes.length
      });
      if (!open || !children) {
        continue;
      }
      append(children, depth + 1);
      if (!children.length) {
        result.push({
          key: `${key}:empty`,
          text: t(original.loading ? '加载中...' : '暂无内容')
        });
      }
    }
  }
  append(roots, 0);
  return result;
});
const start = computed(() =>
  Math.max(
    0,
    Math.min(Math.floor(scrollTop.value / rowHeight), rows.value.length - pageRows) - overscan
  )
);
const visibleRows = computed(() =>
  rows.value.slice(start.value, start.value + pageRows + overscan * 2)
);

const titleWidths = new Map();
let measureContext;
let measuredFont = '';

function measureTitle(title, font) {
  if (measuredFont !== font) {
    measuredFont = font;
    titleWidths.clear();
  }
  if (!titleWidths.has(title)) {
    measureContext ??= document.createElement('canvas').getContext('2d');
    if (measureContext) {
      measureContext.font = font;
    }
    titleWidths.set(title, measureContext?.measureText(title).width ?? title.length * 14);
  }
  return titleWidths.get(title);
}

const menuWidth = computed(() => {
  const font = menuFont.value;
  if (menu.value === 'type') {
    return Math.ceil(
      groups.value.reduce(
        (width, group) => Math.max(width, measureTitle(t(group.label), font) + 55),
        160
      )
    );
  }
  return Math.ceil(
    rows.value.reduce((width, row) => {
      if (!row.node) {
        return Math.max(width, measureTitle(row.text, font) + (row.error ? 80 : 44));
      }
      const numberOfActions = actionDefinitions.reduce(
        (count, [action]) => count + Number(Boolean(row.node.actions?.[action])),
        0
      );
      // 预留展开按钮、类型图标、内边距和滚动条的宽度。
      const chrome = disclosureWidth + 15 + 6 + 12 + 8 + 18;
      const contentWidth =
        measureTitle(t(row.node.label), font) +
        row.depth * indentWidth +
        numberOfActions * actionWidth +
        chrome;
      return Math.max(width, contentWidth);
    }, 330)
  );
});

function close(restoreFocus = false) {
  if (!menu.value) {
    return;
  }
  menu.value = '';
  if (restoreFocus) {
    trigger.value?.focus();
  }
}

function handleFocusOut(event) {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
    close();
  }
}

watch(menu, (active, _, onCleanup) => {
  if (!active) {
    return;
  }
  function handleOutsidePointer(event) {
    if (!menuBar.value?.contains(event.target)) {
      close();
    }
  }
  document.addEventListener('pointerdown', handleOutsidePointer, true);
  onCleanup(() => document.removeEventListener('pointerdown', handleOutsidePointer, true));
});

function updateMenuOffset() {
  if (trigger.value && topbar.value) {
    menuOffset.value =
      trigger.value.getBoundingClientRect().left - topbar.value.getBoundingClientRect().left;
  }
}

function open(id, element) {
  if (element.disabled || menu.value === id) {
    return;
  }
  trigger.value = element;
  const style = getComputedStyle(element);
  menuFont.value = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  updateMenuOffset();
  scrollTop.value = 0;
  if (popup.value) {
    popup.value.scrollTop = 0;
  }
  menu.value = id;
}

function hover(id, event) {
  if (event.pointerType === 'mouse') {
    open(id, event.currentTarget);
  }
}

async function activate(id, event) {
  if (menu.value === id && event.pointerType !== 'mouse' && event.detail) {
    close();
    return;
  }
  open(id, event.currentTarget);
  if (!event.detail) {
    await nextTick();
    popup.value?.querySelector('button:not(:disabled)')?.focus();
  }
}

function chooseNode(node) {
  if (node.type === 'group') {
    toggle(node);
  } else {
    emit('select', node);
  }
}

const actionDefinitions = [
  ['move', NavArrowUp, '上移', -1],
  ['move', NavArrowDown, '下移', 1],
  ['add', Plus, '新建子项'],
  ['import', Upload, '导入 JSON'],
  ['archive', Archive, '归档讲义'],
  ['remove', Trash, '删除']
];
const entryIcons = {
  lecture: Book,
  version: Book,
  chapter: Journal,
  section: Page
};

function runAction(action, node, delta) {
  emit(
    action,
    action === 'move'
      ? {
          node,
          delta
        }
      : node
  );
}

watch(
  () => props.directory,
  (entry) => {
    if (!entry && menu.value === 'contents') {
      close();
    }
  }
);

defineExpose({
  expand,
  close
});
</script>

<template>
  <header
    ref="topbar"
    class="workbench-topbar"
  >
    <nav
      ref="menuBar"
      class="workbench-menus"
      :aria-label="t('图书工作台')"
      @pointerleave="$event.pointerType === 'mouse' && close()"
      @focusout="handleFocusOut"
      @keydown.esc.stop="close(true)"
    >
      <div
        class="menu-triggers"
        @scroll.passive="updateMenuOffset"
      >
        <template
          v-for="(entry, index) in triggers"
          :key="entry.id"
        >
          <NavArrowRight
            v-if="index > 0"
            class="menu-separator"
            width="14"
            height="14"
            aria-hidden="true"
          />
          <button
            type="button"
            class="menu-trigger"
            :data-menu="entry.id"
            :title="entry.label"
            :disabled="entry.disabled"
            :aria-controls="menuId"
            :aria-expanded="menu === entry.id"
            @pointerenter="hover(entry.id, $event)"
            @click="activate(entry.id, $event)"
            @keydown.down.prevent="activate(entry.id, $event)"
          >
            {{ entry.label }}
          </button>
        </template>
      </div>
      <div
        v-if="menu"
        :id="menuId"
        ref="popup"
        class="menu-popup"
        tabindex="-1"
        :class="{
          'is-type': menu === 'type'
        }"
        :style="{
          '--menu-offset': `${menuOffset}px`,
          '--menu-width': `${menuWidth}px`,
          '--row-height': `${rowHeight}px`,
          '--disclosure-width': `${disclosureWidth}px`,
          '--action-width': `${actionWidth}px`
        }"
        :inert="busy"
        @scroll.passive="scrollTop = $event.currentTarget.scrollTop"
      >
        <template v-if="menu === 'type'">
          <button
            v-for="group in groups"
            :key="group.id"
            type="button"
            class="kind-option"
            :aria-pressed="currentGroup?.id === group.id"
            @click="emit('select-group', group.id)"
          >
            <Folder
              class="item-icon"
              width="15"
              height="15"
              aria-hidden="true"
            />
            {{ t(group.label) }}
          </button>
        </template>
        <div
          v-if="menuRoot?.actions?.add || menuRoot?.actions?.import"
          class="book-menu-actions"
        >
          <button
            v-if="menuRoot.actions.add"
            type="button"
            @click="emit('add', menuRoot)"
          >
            {{ t(menu === 'contents' ? '新建章节' : '新建') }}
          </button>
          <button
            v-if="menuRoot.actions.import"
            type="button"
            @click="emit('import', menuRoot)"
          >
            {{ t('导入 JSON') }}
          </button>
        </div>
        <div
          v-if="menu !== 'type'"
          class="menu-list"
          :style="{
            height: `${rows.length * rowHeight}px`
          }"
        >
          <div
            class="menu-window"
            :style="{
              transform: `translateY(${start * rowHeight}px)`
            }"
          >
            <div
              v-for="row in visibleRows"
              :key="row.key"
              class="menu-row"
            >
              <div
                v-if="row.node"
                class="menu-entry"
                :data-node-type="row.node.type"
                :class="{
                  'is-selected': row.key === selectedKey
                }"
                :style="{
                  paddingInlineStart: `${row.depth * indentWidth}px`
                }"
              >
                <button
                  v-if="row.node.children"
                  type="button"
                  class="entry-icon entry-disclosure"
                  :aria-expanded="row.node.expanded"
                  :aria-label="t(row.node.expanded ? '收起' : '展开')"
                  @click="toggle(row.node)"
                >
                  <NavArrowRight
                    width="13"
                    height="13"
                    aria-hidden="true"
                  />
                </button>
                <span
                  v-else
                  class="entry-icon entry-disclosure"
                  aria-hidden="true"
                ></span>
                <button
                  type="button"
                  class="entry-label"
                  :title="t(row.node.label)"
                  :aria-current="row.key === selectedKey ? 'true' : undefined"
                  @click="chooseNode(row.node)"
                >
                  <component
                    :is="entryIcons[row.node.type]"
                    class="item-icon"
                    width="15"
                    height="15"
                    aria-hidden="true"
                  />
                  <span class="entry-text">{{ t(row.node.label) }}</span>
                </button>
                <template v-if="row.node.actions">
                  <template
                    v-for="[action, icon, label, delta] in actionDefinitions"
                    :key="label"
                  >
                    <button
                      v-if="row.node.actions[action]"
                      type="button"
                      class="entry-icon entry-action"
                      :title="t((action === 'add' && row.node.actions.addLabel) || label)"
                      :aria-label="t((action === 'add' && row.node.actions.addLabel) || label)"
                      :disabled="
                        (action === 'move' &&
                          (delta < 0
                            ? (row.node.actions.moveUpDisabled ?? row.index === 0)
                            : (row.node.actions.moveDownDisabled ??
                              row.index === row.siblingCount - 1))) ||
                        (action === 'remove' && row.node.actions.removeDisabled)
                      "
                      @click="runAction(action, row.node, delta)"
                    >
                      <component
                        :is="icon"
                        width="14"
                        height="14"
                        aria-hidden="true"
                      />
                    </button>
                  </template>
                </template>
              </div>
              <div
                v-else
                class="menu-status"
              >
                <span :title="row.text">{{ row.text }}</span>
                <button
                  v-if="row.error"
                  type="button"
                  @click="emit('refresh')"
                >
                  {{ t('重试') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
    <slot />
  </header>
</template>

<style scoped>
.workbench-topbar {
  position: relative;
  z-index: 2;
  display: flex;
  flex: none;
  align-items: center;
  height: 48px;
  padding: 0 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.workbench-menus {
  display: flex;
  align-self: stretch;
  min-width: 0;
}
.menu-triggers {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
}
.menu-trigger {
  flex: none;
  height: 32px;
  padding: 0 8px;
  border-radius: var(--radius);
  white-space: nowrap;
}
.menu-separator {
  flex: none;
  color: var(--text-muted);
}
.menu-trigger:hover:not(:disabled),
.menu-trigger[aria-expanded='true'],
.kind-option:hover,
.kind-option[aria-pressed='true'] {
  background: var(--bg-hover);
}
.menu-trigger:disabled {
  color: var(--text-muted);
  cursor: default;
}
.menu-popup {
  position: absolute;
  top: 100%;
  left: clamp(0px, var(--menu-offset), max(0px, calc(100% - var(--menu-width))));
  width: min(var(--menu-width), 100%);
  max-height: min(360px, 55dvh);
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  background: var(--bg-sidebar);
  box-shadow: 0 8px 24px var(--shadow-color-strong);
}
.menu-popup.is-type {
  padding: 4px;
}
.kind-option {
  justify-content: start;
  gap: 6px;
  width: 100%;
  min-width: calc(var(--menu-width) - 18px);
  height: var(--row-height);
  padding: 0 8px;
  border-radius: var(--radius);
}
.menu-list {
  position: relative;
  min-width: calc(var(--menu-width) - 18px);
  margin-block: 4px;
}
.book-menu-actions {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  gap: 8px;
  padding: 0 8px;
  height: var(--row-height);
  background: var(--bg-sidebar);
  border-bottom: 1px solid var(--border-subtle);
}
.book-menu-actions button {
  padding: 0 6px;
  color: var(--accent-primary);
}
.menu-window {
  position: absolute;
  inset: 0 4px auto;
}
.menu-row {
  height: var(--row-height);
}
.menu-entry {
  display: flex;
  align-items: center;
  height: 100%;
  border-radius: var(--radius);
}
.menu-entry:hover,
.menu-entry.is-selected {
  background: var(--bg-hover);
}
.entry-label {
  display: flex;
  align-items: center;
  justify-content: start;
  gap: 6px;
  flex: 1;
  min-width: max-content;
  height: 100%;
  padding-inline: 4px 8px;
  text-align: start;
}
.entry-text {
  white-space: nowrap;
}
.item-icon {
  flex: none;
  color: var(--text-muted);
}
.kind-option .item-icon {
  color: var(--tag-purple);
}
[data-node-type='lecture'] .item-icon {
  color: var(--tag-blue);
}
[data-node-type='version'] .item-icon {
  color: var(--tag-teal);
}
[data-node-type='chapter'] .item-icon {
  color: var(--tag-orange);
}
[data-node-type='section'] .item-icon {
  color: var(--tag-green);
}
.entry-icon {
  flex: none;
  width: var(--action-width);
  height: 24px;
  border-radius: var(--radius);
  color: var(--text-secondary);
}
.entry-disclosure {
  width: var(--disclosure-width);
  height: 100%;
  border-radius: var(--radius) 4px 4px var(--radius);
}
button.entry-disclosure:hover,
button.entry-disclosure:focus-visible {
  background: color-mix(in srgb, var(--text-primary) 8%, transparent);
}
button.entry-disclosure:focus-visible {
  outline-offset: -2px;
}
.entry-icon[aria-expanded='true'] svg {
  transform: rotate(90deg);
}
.entry-icon:hover:not(:disabled) {
  color: var(--text-primary);
}
.entry-action:hover:not(:disabled) {
  background: var(--bg-elevated);
}
.entry-icon:disabled {
  opacity: 0.35;
  cursor: default;
}
.menu-status {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  padding: 0 12px;
  color: var(--text-muted);
}
.menu-status span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menu-status button {
  flex: none;
}
</style>
