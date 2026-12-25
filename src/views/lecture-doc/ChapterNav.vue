<script setup>
import { ref, watch } from 'vue';

import { NavArrowRight } from '../../components/icons/icons.js';
import MCollapse from '../../components/overlay/MCollapse.vue';
import { t } from '../../i18n.js';

const props = defineProps({
  chapters: {
    type: Array,
    default: () => []
  },
  currentSectionId: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['select-section']);

// 默认展开所有章节
const expandedChapters = ref(new Set());

watch(
  () => [props.chapters, props.currentSectionId],
  ([newChaps, secId]) => {
    if (newChaps && newChaps.length > 0) {
      newChaps.forEach((c) => {
        expandedChapters.value.add(c.id);
        expandedChapters.value.add(String(c.id));
      });
      if (secId) {
        const target = String(secId).trim();
        for (const chap of newChaps) {
          if (
            chap.sections?.some(
              (s) => String(s.id) === target || (s.slug && String(s.slug) === target)
            )
          ) {
            expandedChapters.value.add(chap.id);
            expandedChapters.value.add(String(chap.id));
            break;
          }
        }
      }
    }
  },
  {
    immediate: true,
    deep: true
  }
);

const toggleChapter = (chapterId) => {
  const strId = String(chapterId);
  if (expandedChapters.value.has(chapterId) || expandedChapters.value.has(strId)) {
    expandedChapters.value.delete(chapterId);
    expandedChapters.value.delete(strId);
  } else {
    expandedChapters.value.add(chapterId);
    expandedChapters.value.add(strId);
  }
};

const handleSelect = (section) => {
  emit('select-section', section);
};

const isCurrentSection = (section) =>
  props.currentSectionId === String(section.id) ||
  Boolean(section.slug && props.currentSectionId === String(section.slug));
</script>

<template>
  <nav
    class="chapter-tree"
    :aria-label="t('课程章节目录导航')"
  >
    <div
      v-for="chap in chapters"
      :key="chap.id"
    >
      <button
        type="button"
        class="chapter-row"
        :aria-expanded="expandedChapters.has(chap.id)"
        :title="chap.prereqText ? `${chap.title} · ${chap.prereqText}` : chap.title"
        @click="toggleChapter(chap.id)"
      >
        <NavArrowRight
          width="11"
          height="11"
          class="chapter-chevron"
          aria-hidden="true"
        />
        <span class="item-title">{{ chap.title }}</span>
      </button>
      <MCollapse :open="expandedChapters.has(chap.id)">
        <div class="section-list">
          <button
            v-for="sec in chap.sections"
            :key="sec.id"
            type="button"
            class="section-row"
            :aria-current="isCurrentSection(sec) ? 'page' : undefined"
            :title="sec.desc || sec.title"
            @click="handleSelect(sec)"
          >
            <span class="item-title">{{ sec.title }}</span>
          </button>
        </div>
      </MCollapse>
    </div>
  </nav>
</template>

<style scoped>
.chapter-tree,
.section-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.chapter-tree {
  padding: 8px 8px 24px;
}
.section-list {
  padding-inline-start: 16px;
}
.chapter-row,
.section-row {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 5px;
  width: 100%;
  min-height: 36px;
  padding: 8px;
  border-radius: var(--radius);
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
  line-height: 1.4;
  text-align: start;
}
.chapter-row:hover,
.section-row:hover,
.section-row[aria-current='page'] {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.chapter-row {
  font-weight: var(--font-weight-medium);
}
.chapter-chevron {
  flex: none;
  color: var(--text-muted);
  transition: transform 160ms var(--ease-layout);
}
.chapter-row[aria-expanded='true'] .chapter-chevron {
  transform: rotate(90deg);
}
.item-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (max-width: 767px) {
  .chapter-row,
  .section-row {
    min-height: 38px;
  }
}
</style>
