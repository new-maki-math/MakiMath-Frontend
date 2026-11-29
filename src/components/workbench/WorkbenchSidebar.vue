<script setup>
import { computed, ref, useId } from 'vue';

import { t } from '../../i18n.js';
import { NavArrowLeft, NavArrowRight } from '../icons/icons.js';

const collapsed = ref(false);
const contentId = useId();
const toggleLabel = computed(() => t(collapsed.value ? '展开工作台侧栏' : '收起工作台侧栏'));
</script>

<template>
  <aside
    class="workbench-sidebar"
    :class="{
      'is-collapsed': collapsed
    }"
  >
    <div
      :id="contentId"
      class="sidebar-viewport"
      :inert="collapsed"
    >
      <div class="sidebar-content">
        <slot />
      </div>
    </div>
    <button
      type="button"
      class="sidebar-toggle"
      :aria-controls="contentId"
      :aria-expanded="!collapsed"
      :aria-label="toggleLabel"
      :title="toggleLabel"
      @click="collapsed = !collapsed"
    >
      <component
        :is="collapsed ? NavArrowRight : NavArrowLeft"
        width="14"
        height="14"
        aria-hidden="true"
      />
    </button>
  </aside>
</template>

<style scoped>
.workbench-sidebar {
  --workbench-sidebar-width: 324px;
  position: relative;
  display: flex;
  flex: none;
  width: min(var(--workbench-sidebar-width), 100%);
  min-height: 0;
  border-inline-end: 1px solid var(--border-subtle);
  background: var(--bg-sidebar);
  transition: width 220ms var(--ease-layout);
}

.workbench-sidebar.is-collapsed {
  width: 20px;
}

.sidebar-viewport {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.sidebar-content {
  display: flex;
  flex: none;
  flex-direction: column;
  width: calc(var(--workbench-sidebar-width) - 1px);
  min-height: 0;
  transition: opacity 220ms var(--ease-layout);
}

.workbench-sidebar.is-collapsed .sidebar-content {
  opacity: 0;
}

.sidebar-toggle {
  position: absolute;
  z-index: 2;
  top: 50%;
  right: 0;
  transform: translate(50%, -50%);
  width: 24px;
  height: 44px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  background: var(--bg-elevated);
  color: var(--text-secondary);
}

.sidebar-toggle:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.sidebar-toggle:focus-visible {
  outline: 2px solid var(--border-focus);
}

@media (prefers-reduced-motion: reduce) {
  .workbench-sidebar,
  .sidebar-content {
    transition: none;
  }
}
</style>
