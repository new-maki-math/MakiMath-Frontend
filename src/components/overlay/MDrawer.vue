<script setup>
import { computed, onBeforeUnmount, watch } from 'vue';

import { t } from '../../i18n.js';
import { NavArrowLeft, NavArrowRight } from '../icons/icons.js';
import MBackdrop from './MBackdrop.vue';

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  placement: {
    type: String,
    default: 'left',
    validator: (v) => ['left', 'right'].includes(v)
  },
  title: {
    type: String,
    default: ''
  },
  width: {
    type: String,
    default: '280px'
  },
  teleport: {
    type: [Boolean, String],
    default: false
  },
  fixed: {
    type: Boolean,
    default: false
  },
  zIndex: {
    type: [Number, String],
    default: 50
  },
  showClose: {
    type: Boolean,
    default: true
  },
  modal: {
    type: Boolean,
    default: true
  },
  closeOnClickBackdrop: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['close']);

const drawerWidth = computed(() => {
  if (!props.width) {
    return '280px';
  }
  return props.width;
});

const transitionName = computed(() => {
  return props.placement === 'right' ? 'drawer-slide-right' : 'drawer-slide-left';
});

const backdropZIndex = computed(() => {
  return Number(props.zIndex) - 2;
});

const panelZIndex = computed(() => {
  return Number(props.zIndex);
});

const handleClose = () => {
  emit('close');
};

const handleKeyDown = (e) => {
  if (e.key === 'Escape' && props.open) {
    handleClose();
  }
};

watch(
  () => props.open,
  (val) => {
    if (val) {
      window.addEventListener('keydown', handleKeyDown);
    } else {
      window.removeEventListener('keydown', handleKeyDown);
    }
  },
  {
    immediate: true
  }
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div
    class="m-drawer-container"
    :class="[
      fixed ? 'is-fixed' : 'is-absolute',
      {
        'is-open': open,
        'is-modal': modal
      }
    ]"
    :style="{
      zIndex: panelZIndex
    }"
  >
    <!-- 压暗遮罩（仅限容器内容区或全局） -->
    <MBackdrop
      v-if="modal"
      :open="open"
      :teleport="teleport"
      :fixed="fixed"
      :z-index="backdropZIndex"
      :close-on-click="closeOnClickBackdrop"
      @close="handleClose"
    />

    <!-- 浮动抽屉主体 -->
    <Transition
      :name="transitionName"
      appear
    >
      <aside
        v-if="open"
        class="m-drawer-panel"
        :class="[`placement-${placement}`, fixed ? 'is-fixed' : 'is-absolute']"
        :style="{
          width: drawerWidth,
          maxWidth: '85vw',
          zIndex: panelZIndex
        }"
        aria-label="浮动抽屉面板"
        @click.stop
      >
        <!-- 抽屉头部 -->
        <header
          v-if="$slots.header || title || showClose"
          class="drawer-header"
        >
          <slot name="header">
            <div class="drawer-title font-mono">
              <span>{{ title }}</span>
            </div>
            <button
              v-if="showClose"
              type="button"
              class="drawer-toggle-btn"
              :title="placement === 'right' ? '收起面板' : t('收起章节目录')"
              @click="handleClose"
            >
              <NavArrowRight
                v-if="placement === 'right'"
                width="18"
                height="18"
              />
              <NavArrowLeft
                v-else
                width="18"
                height="18"
              />
            </button>
          </slot>
        </header>

        <!-- 抽屉正文内容插槽 -->
        <div class="drawer-body">
          <slot />
        </div>

        <!-- 抽屉底部扩展插槽 -->
        <footer
          v-if="$slots.footer"
          class="drawer-footer"
        >
          <slot name="footer" />
        </footer>
      </aside>
    </Transition>
  </div>
</template>

<style scoped>
.m-drawer-container {
  pointer-events: none;
}

.m-drawer-container.is-absolute {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.m-drawer-container.is-fixed {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
}

.m-drawer-container.is-open.is-modal {
  pointer-events: auto;
}

/* 抽屉面板 */
.m-drawer-panel {
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  overflow: hidden;
  user-select: none;
  pointer-events: auto;
}

.m-drawer-panel.is-absolute {
  position: absolute;
  top: 0;
  bottom: 0;
  height: 100%;
}

.m-drawer-panel.is-fixed {
  position: fixed;
  top: 0;
  bottom: 0;
  height: 100vh;
  height: 100dvh;
}
@media (max-width: 767px) {
  .m-drawer-panel {
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}

/* 左侧展开（边界在右） */
.m-drawer-panel.placement-left {
  left: 0;
  border-right: 1px solid var(--border-subtle);
  box-shadow: 4px 0 24px var(--shadow-color-strong);
}

/* 右侧展开（边界在左） */
.m-drawer-panel.placement-right {
  right: 0;
  border-left: 1px solid var(--border-subtle);
  box-shadow: -4px 0 24px var(--shadow-color-strong);
}

/* 抽屉头部 */
.drawer-header {
  display: flex;
  align-items: center;
  flex: 0 0 48px;
  gap: 8px;
  padding: 4px 8px 0 10px;
  border-bottom: 1px solid var(--border-subtle);
}

.drawer-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--font-size-smaller);
  font-weight: var(--font-weight-semibold, 600);
  letter-spacing: 1px;
  color: var(--text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drawer-toggle-btn {
  display: inline-flex;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius);
  background: transparent;
  border: 0;
  color: var(--text-secondary);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}

.placement-left .drawer-toggle-btn {
  order: -1;
}

.drawer-toggle-btn:hover {
  background-color: var(--bg-hover);
  color: var(--text-primary);
}

.drawer-toggle-btn:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: -2px;
}

/* 抽屉正文滚动区 */
.drawer-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
}

/* 抽屉底部 */
.drawer-footer {
  padding: 10px 14px;
  border-top: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

/* 左展开平移动效 */
.drawer-slide-left-enter-active,
.drawer-slide-left-leave-active {
  transition:
    transform 220ms var(--ease-emphasized),
    opacity 180ms ease;
}

.drawer-slide-left-enter-from,
.drawer-slide-left-leave-to {
  transform: translate3d(-100%, 0, 0);
  opacity: 0.8;
}

/* 右展开平移动效 */
.drawer-slide-right-enter-active,
.drawer-slide-right-leave-active {
  transition:
    transform 220ms var(--ease-emphasized),
    opacity 180ms ease;
}

.drawer-slide-right-enter-from,
.drawer-slide-right-leave-to {
  transform: translate3d(100%, 0, 0);
  opacity: 0.8;
}
</style>
