<script setup>
import MSelect from '../../components/form/MSelect.vue';
import {
  Copy,
  EditPencil,
  NavArrowLeft,
  NavArrowRight,
  Plus,
  Trash
} from '../../components/icons/icons.js';

defineProps({
  conversations: {
    type: Array,
    default: () => []
  },
  activeId: {
    type: String,
    default: ''
  },
  collapsed: {
    type: Boolean,
    default: false
  }
});

defineEmits(['select', 'new', 'update:collapsed', 'rename', 'copy', 'delete']);
const actions = [
  {
    value: 'rename',
    label: '重命名',
    icon: EditPencil
  },
  {
    value: 'copy',
    label: '复制对话',
    icon: Copy
  },
  {
    value: 'delete',
    label: '删除',
    icon: Trash,
    danger: true
  }
];
</script>

<template>
  <aside
    class="conversation-list"
    :class="{
      'is-collapsed': collapsed
    }"
    aria-label="对话列表"
  >
    <header class="conversation-head">
      <button
        type="button"
        class="conversation-toggle"
        :title="collapsed ? '展开对话列表' : '收起对话列表'"
        :aria-label="collapsed ? '展开对话列表' : '收起对话列表'"
        :aria-expanded="!collapsed"
        aria-controls="ai-conversation-list"
        @click="$emit('update:collapsed', !collapsed)"
      >
        <component
          :is="collapsed ? NavArrowRight : NavArrowLeft"
          width="18"
          height="18"
          aria-hidden="true"
        />
      </button>
      <span class="conversation-title font-mono">对话列表</span>
      <button
        type="button"
        class="conversation-new"
        title="新建对话"
        @click="$emit('new')"
        aria-label="新建对话"
      >
        <Plus
          width="18"
          height="18"
          aria-hidden="true"
        />
      </button>
    </header>
    <div
      id="ai-conversation-list"
      class="conversation-body"
      :inert="collapsed"
      :aria-hidden="collapsed"
    >
      <div
        v-if="!conversations.length"
        class="conversation-empty"
      >
        <span aria-hidden="true">（・_・）</span>
        <p>暂无对话</p>
      </div>
      <nav
        v-else
        class="conversation-items"
        aria-label="对话列表"
      >
        <div
          v-for="conversation in conversations"
          :key="conversation.id"
          class="conversation-row"
          :class="{
            'is-active': conversation.id === activeId
          }"
        >
          <button
            type="button"
            class="conversation-item"
            :aria-current="conversation.id === activeId ? 'page' : undefined"
            @click="$emit('select', conversation.id)"
          >
            {{ conversation.title }}
          </button>
          <MSelect
            class="conversation-menu-trigger"
            :options="actions"
            :aria-label="`${conversation.title} 的菜单`"
            :disabled="collapsed"
            variant="ghost"
            icon-only
            action-menu
            @update:model-value="$emit($event, conversation.id)"
          >
            <template #icon>⋯</template>
          </MSelect>
        </div>
      </nav>
    </div>
  </aside>
</template>

<style scoped>
.conversation-list {
  --conversation-expanded-width: 240px;
  position: absolute;
  z-index: 2;
  top: 0;
  bottom: 0;
  left: 0;
  display: flex;
  width: var(--conversation-expanded-width);
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-right: 1px solid var(--border-subtle);
  background: var(--bg-sidebar);
  transition: width 220ms var(--ease-layout);
}
.conversation-list.is-collapsed {
  bottom: auto;
  width: 48px;
  border-right: 0;
  background: transparent;
}
.conversation-head {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex: 0 0 48px;
  min-width: 0;
  gap: 8px;
  padding: 4px 8px 0 10px;
  border-bottom: 1px solid var(--border-subtle);
}
.conversation-list.is-collapsed .conversation-head {
  flex: 0 0 auto;
  flex-direction: column;
  gap: 4px;
  padding: 8px 0;
  border-bottom: 0;
}
.conversation-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 1px;
  white-space: nowrap;
  transition: opacity 220ms var(--ease-layout);
}
.conversation-list.is-collapsed .conversation-title {
  display: none;
}
.conversation-toggle,
.conversation-new {
  display: inline-flex;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--text-secondary);
}
.conversation-list.is-collapsed :is(.conversation-toggle, .conversation-new) {
  flex-basis: 34px;
  width: 34px;
  height: 34px;
}
.conversation-toggle:hover,
.conversation-new:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.conversation-new:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.conversation-toggle:focus-visible,
.conversation-new:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: -2px;
}
.conversation-body {
  flex: 1;
  width: calc(var(--conversation-expanded-width) - 1px);
  min-height: 0;
  overflow-y: auto;
  padding: 8px 8px 24px;
  transition: opacity 220ms var(--ease-layout);
}
.conversation-list.is-collapsed .conversation-body {
  display: none;
}
.conversation-empty {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
}
.conversation-empty span {
  font-size: 24px;
}
.conversation-empty p {
  margin: 0;
}
.conversation-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 0;
  overflow-y: auto;
}
.conversation-row {
  display: flex;
  align-items: center;
  border-radius: var(--radius);
  min-width: 0;
}
.conversation-row:hover,
.conversation-row.is-active {
  background: var(--bg-hover);
}
.conversation-item {
  display: block;
  flex: 1;
  min-width: 0;
  padding: 10px 8px;
  overflow: hidden;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conversation-item:hover,
.conversation-row.is-active .conversation-item {
  color: var(--text-primary);
}
.conversation-menu-trigger {
  flex: none;
}
.conversation-menu-trigger :deep(.select-trigger.is-icon-only) {
  width: 30px;
  min-width: 30px;
  height: 32px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--text-muted);
  font-size: 20px;
  opacity: 0;
}
.conversation-row:hover .conversation-menu-trigger :deep(.select-trigger),
.conversation-row:focus-within .conversation-menu-trigger :deep(.select-trigger),
.conversation-menu-trigger :deep(.select-trigger[aria-expanded='true']) {
  opacity: 1;
}
.conversation-menu-trigger :deep(.select-trigger:hover) {
  background: var(--bg-elevated);
  color: var(--text-primary);
}
@media (hover: none) {
  .conversation-menu-trigger :deep(.select-trigger) {
    opacity: 1;
  }
}
.conversation-item:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: -2px;
}
@media (max-width: 767px) {
  .conversation-list {
    --conversation-expanded-width: min(70vw, 240px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .conversation-list,
  .conversation-title,
  .conversation-body {
    transition: none;
  }
}
</style>
