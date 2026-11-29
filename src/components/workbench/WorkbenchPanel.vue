<script setup>
import { computed, inject } from 'vue';

import { locale, t } from '../../i18n.js';
import MButton from '../form/MButton.vue';

const props = defineProps({
  kind: {
    type: String,
    default: ''
  },
  title: {
    type: String,
    default: ''
  },
  meta: {
    type: String,
    default: ''
  },
  hideHeading: {
    type: Boolean,
    default: false
  },
  dirty: {
    type: Boolean,
    default: false
  },
  saving: {
    type: Boolean,
    default: false
  },
  saveLabel: {
    type: String,
    default: '保存'
  },
  canSave: {
    type: Boolean,
    default: true
  },
  editable: {
    type: Boolean,
    default: true
  },
  readOnlyMessage: {
    type: String,
    default: ''
  },
  submittedAt: {
    type: String,
    default: ''
  },
  reviewStatus: {
    type: String,
    default: ''
  },
  reviewedAt: {
    type: String,
    default: ''
  }
});

defineEmits(['save', 'reset']);
const actionsTarget = inject('workbenchActionsTarget', null);

function formatDate(value) {
  if (!value) {
    return t('未提供');
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return t('未提供');
  }
  return date.toLocaleString(locale.value, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}
const submittedDate = computed(() => formatDate(props.submittedAt));
const reviewedDate = computed(() => formatDate(props.reviewedAt));
</script>

<template>
  <section
    class="workbench-panel"
    :aria-label="hideHeading ? title : undefined"
  >
    <header
      v-show="!hideHeading || !actionsTarget"
      class="panel-head"
    >
      <div class="head-main">
        <div class="head-title-row">
          <span
            v-if="kind"
            class="head-kind font-mono"
            >{{ kind }}</span
          >
          <h2 class="head-title">{{ title }}</h2>
          <span
            v-if="dirty"
            class="dirty-dot"
            :title="t('有未保存的改动')"
          ></span>
        </div>
        <p
          v-if="meta"
          class="head-meta font-mono"
        >
          {{ meta }}
        </p>
      </div>

      <Teleport
        :to="actionsTarget || 'body'"
        :disabled="!actionsTarget"
      >
        <div class="head-actions">
          <slot name="actions" />
          <MButton
            v-if="dirty && editable"
            variant="ghost"
            size="sm"
            :mono="true"
            :disabled="saving"
            @click="$emit('reset')"
          >
            {{ t('放弃') }}
          </MButton>
          <MButton
            v-if="editable"
            variant="primary"
            size="sm"
            :mono="true"
            :disabled="saving || !canSave"
            @click="$emit('save')"
          >
            {{ saving ? t('保存中...') : t(saveLabel) }}
          </MButton>
        </div>
      </Teleport>
    </header>

    <div
      class="panel-body"
      :inert="saving"
    >
      <div
        v-if="!editable && readOnlyMessage"
        class="readonly-notice"
        :class="`status-${reviewStatus}`"
      >
        <template v-if="reviewStatus === 'pending'">
          <strong>{{ t('课程讲义正在审核中...') }}</strong>
          <p>{{ readOnlyMessage }}</p>
          <div class="notice-details">
            <span>{{
              t('提交日期：{date}', {
                date: submittedDate
              })
            }}</span
            ><span>{{ t('提交用户：未提供') }}</span>
          </div>
        </template>
        <template v-else-if="reviewStatus === 'rejected'">
          <strong>{{ t('课程讲义被驳回了！') }}</strong>
          <p>
            {{
              t('驳回原因：未提供；{message}', {
                message: readOnlyMessage
              })
            }}
          </p>
          <div class="notice-details">
            <span>{{
              t('提交日期：{date}', {
                date: submittedDate
              })
            }}</span
            ><span>{{ t('提交用户：未提供') }}</span
            ><span>{{
              t('驳回时间：{date}', {
                date: reviewedDate
              })
            }}</span>
          </div>
        </template>
        <template v-else-if="reviewStatus === 'approved'">
          <strong>{{ t('课程讲义审核通过！') }}</strong>
          <p>{{ t('恭喜你🎉讲义审核通过') }}</p>
          <p>{{ readOnlyMessage }}</p>
        </template>
        <template v-else
          ><p>{{ readOnlyMessage }}</p></template
        >
      </div>
      <slot />
    </div>
  </section>
</template>

<style scoped>
.workbench-panel {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-head {
  flex-shrink: 0;
  min-height: 64px;
  padding: 12px 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--border-subtle);
}

.head-main {
  min-width: 0;
}

.head-title-row {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.head-kind {
  flex-shrink: 0;
  font-size: var(--font-size-smaller);
  color: var(--text-secondary);
  letter-spacing: 0.6px;
}

.head-title {
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dirty-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--tag-amber);
}

.head-meta {
  margin-top: 4px;
  font-size: var(--font-size-smaller);
  color: var(--text-muted);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 26px 80px;
}

.readonly-notice {
  margin-bottom: 20px;
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--tag-blue-bg);
  color: var(--text-primary);
  font-size: var(--font-size-smaller);
}
.readonly-notice.status-rejected {
  background: var(--tag-red-bg);
}
.readonly-notice.status-approved {
  background: var(--tag-teal-bg);
}
.readonly-notice strong {
  display: block;
}
.readonly-notice p {
  margin: 8px 0 0;
}
.readonly-notice p:first-child {
  margin-top: 0;
}
.notice-details {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-top: 12px;
  color: var(--text-secondary);
}
</style>
