<script setup>
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';

import { getCourseSectionContent, toChapters } from '../../api/courses.js';
import MDataView from '../../components/feedback/MDataView.vue';
import { notify } from '../../components/feedback/MNotice.vue';
import MButton from '../../components/form/MButton.vue';
import { List } from '../../components/icons/icons.js';
import MDrawer from '../../components/overlay/MDrawer.vue';
import TypstDoc from '../../components/typst-renderer/TypstDoc.vue';
import { readingScope } from '../../composables/useReadingProgress.js';
import { t } from '../../i18n.js';
import { authStatus, currentUser } from '../../utils/auth.js';
import { lectureLocation, lectureNavigationOrigin } from '../../utils/lecture-route.js';
import { readPosition } from '../../utils/reading-history.js';
import { fetchShelfLectureTree } from '../../utils/shelf-lecture.js';
import ChapterNav from './ChapterNav.vue';
import DocFooterNav from './DocFooterNav.vue';
import OutlineNav from './OutlineNav.vue';
import { prepareReadingReferences } from './prepare-reading-references.js';
import { trackReading } from './reading-session.js';
import SectionAnimation from './SectionAnimation.vue';
import { useReadingOutline } from './useReadingOutline.js';

const route = useRoute();
const router = useRouter();
const source = computed(() => (route.name === 'local-lecture-doc' ? 'local' : 'online'));
const slug = computed(() => route.params.lectureSlug);
const chapterSlug = computed(() => String(route.params.chapterSlug || ''));
const sectionSlug = computed(() => String(route.params.sectionSlug || ''));
const revisionId = computed(() => route.query.revision_id ?? '');
const chapters = ref([]);
const content = ref(null);
const readingReferences = shallowRef(null);
provide('typstReadingReferences', readingReferences);
const loading = ref(true);
const error = ref('');
const retryKey = ref(0);
const drawerOpen = ref(false);
const readingViewport = ref(null);
const outlineContent = ref(null);
const outlineIdentity = computed(
  () =>
    `${source.value}:${slug.value}:${revisionId.value}:${chapterSlug.value}:${sectionSlug.value}`
);
const {
  items: outlineItems,
  activeKey: activeOutline,
  select: selectOutline
} = useReadingOutline(readingViewport, outlineContent, outlineIdentity);
let sequence = 0;
let stopReading;
let storageWarning = false;

function finishReading() {
  stopReading?.();
  stopReading = null;
}

// 离开阅读页时应在布局移除面包屑、改变视口高度前记录位置。
onBeforeRouteLeave(finishReading);

function warnAboutProgress() {
  if (!storageWarning) {
    storageWarning = true;
    notify(t('无法保存阅读记录，请检查浏览器存储设置'), 'warn');
  }
}

const sections = computed(() =>
  chapters.value.flatMap((chapter) =>
    chapter.sections.map((section) => ({
      ...section,
      chapterSlug: chapter.slug,
      chapterTag: chapter.tag,
      chapterTitle: chapter.title
    }))
  )
);
const currentIndex = computed(() =>
  sections.value.findIndex((section) => String(section.id) === String(content.value?.id))
);
const previous = computed(() =>
  currentIndex.value > 0 ? sections.value[currentIndex.value - 1] : null
);
const next = computed(() =>
  currentIndex.value >= 0 ? sections.value[currentIndex.value + 1] || null : null
);

function selectSection(section) {
  if (!section?.id) {
    return;
  }
  drawerOpen.value = false;
  const chapter = chapters.value.find((item) =>
    item.sections.some((entry) => entry.id === section.id)
  );
  if (!chapter) {
    return;
  }
  router.push(
    lectureLocation({
      source: source.value,
      slug: slug.value,
      chapterSlug: chapter.slug,
      sectionSlug: section.slug,
      revisionId: revisionId.value,
      origin: lectureNavigationOrigin()
    })
  );
}

watch(
  [
    slug,
    chapterSlug,
    sectionSlug,
    source,
    revisionId,
    retryKey,
    authStatus,
    () => currentUser.value?.id
  ],
  async ([lectureSlug, selectedChapter, selectedSection]) => {
    const current = ++sequence;
    finishReading();
    loading.value = true;
    error.value = '';
    content.value = null;
    readingReferences.value = null;
    chapters.value = [];
    try {
      const tree = await fetchShelfLectureTree(lectureSlug, source.value, revisionId.value);
      if (current !== sequence) {
        return;
      }
      const items = toChapters(tree);
      const chapter = items.find((item) => item.slug === selectedChapter);
      const section = chapter?.sections.find((item) => item.slug === selectedSection);
      if (!section) {
        const failure = new Error('讲义小节不存在或已更新');
        failure.status = 404;
        throw failure;
      }
      chapters.value = items;
      const scope = readingScope.value;
      const book = {
        bookId: String(tree.id),
        kind: tree.kind,
        slug: lectureSlug,
        source: source.value,
        revisionId: String(revisionId.value),
        title: tree.title,
        chapterSlug: selectedChapter,
        chapterTitle: chapter.title,
        sectionSlug: selectedSection,
        sectionTitle: section.title,
        coverRevisionId: tree.revision_id || '',
        coverHash: tree.cover_hash || '',
        hasCover: Boolean(tree.has_cover)
      };
      const [loaded, saved] = await Promise.all([
        getCourseSectionContent(lectureSlug, section.id, tree),
        scope ? readPosition(scope, book).catch(warnAboutProgress) : null
      ]);
      if (current !== sequence) {
        return;
      }
      const references = await prepareReadingReferences(loaded.source || '', () => {
        if (current !== sequence) {
          throw new Error('阅读内容已切换');
        }
      });
      if (current !== sequence) {
        return;
      }
      readingReferences.value = references;
      content.value = loaded;
      loading.value = false;
      await nextTick();
      if (current === sequence && scope && (loaded.source || loaded.animationSource)) {
        stopReading = trackReading({
          viewport: readingViewport.value,
          root: outlineContent.value,
          scope,
          book,
          saved,
          onError: warnAboutProgress
        });
      }
    } catch (failure) {
      if (current === sequence) {
        error.value =
          failure.status === 404
            ? '讲义或小节不存在、无权访问或已更新，请返回列表刷新'
            : failure.status === 409
              ? '讲义内容已更新，请重试以重新加载目录和正文'
              : failure.message || '讲义加载失败，请重试';
      }
    } finally {
      if (current === sequence) {
        loading.value = false;
      }
    }
  },
  {
    immediate: true
  }
);
onBeforeUnmount(() => {
  sequence++;
  finishReading();
});
</script>

<template>
  <div class="lecture-doc-view">
    <MDrawer
      class="chapter-drawer"
      :open="drawerOpen"
      placement="left"
      :title="t('目录')"
      width="min(70vw, 240px)"
      @close="drawerOpen = false"
    >
      <ChapterNav
        :chapters="chapters"
        :current-section-id="String(content?.id || '')"
        @select-section="selectSection"
      />
    </MDrawer>
    <main
      ref="readingViewport"
      class="reading-viewport"
      :class="{
        'has-outline': outlineItems.length > 0
      }"
    >
      <div class="chapter-toggle-overlay">
        <button
          class="drawer-open-btn"
          type="button"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = true"
        >
          <List
            width="14"
            height="14"
          /><span>{{ t('目录') }}</span>
        </button>
      </div>
      <div
        v-if="outlineItems.length"
        class="outline-overlay"
      >
        <OutlineNav
          :items="outlineItems"
          :active-key="activeOutline"
          @select="selectOutline"
        />
      </div>
      <div
        class="reading-content-wrap"
        :class="{
          'is-loading': loading
        }"
      >
        <MDataView
          v-if="loading"
          class="reading-loading"
          :loading="true"
          :spinner-size="32"
          :text="t('正在加载内容和引用…')"
        />
        <div
          v-else-if="error"
          class="reading-note"
        >
          <p>{{ error }}</p>
          <MButton
            size="sm"
            @click="retryKey++"
            >重试</MButton
          >
        </div>
        <template v-else-if="content">
          <header class="doc-header">
            <h1>{{ content.title }}</h1>
            <p v-if="content.lead">{{ content.lead }}</p>
          </header>
          <SectionAnimation
            v-if="content.animationSource"
            :key="outlineIdentity"
            :source="content.animationSource"
            :base="content.animationBase"
            :load-base="content.loadAnimationBase"
          />
          <div
            v-if="content.source"
            ref="outlineContent"
          >
            <TypstDoc :source="content.source" />
          </div>
          <p
            v-else
            class="reading-note"
          >
            {{ t('暂无源码') }}
          </p>
        </template>
        <p
          v-else
          class="reading-note"
        >
          {{ t('暂无讲义小节') }}
        </p>
        <DocFooterNav
          v-if="!loading && !error"
          :prev-section="previous"
          :next-section="next"
          @select-section="selectSection"
        />
      </div>
    </main>
  </div>
</template>

<style scoped>
.lecture-doc-view {
  display: flex;
  flex: 1;
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.chapter-drawer :deep(.m-drawer-panel) {
  box-shadow: none;
}
.chapter-toggle-overlay {
  position: sticky;
  top: 0;
  z-index: 3;
  width: max-content;
  height: 0;
  margin-inline-start: calc(16px - var(--reading-left-gutter));
}
.drawer-open-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  padding: 8px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  background: var(--bg-surface);
  box-shadow: 0 2px 8px var(--shadow-color-soft);
  color: var(--text-secondary);
  cursor: pointer;
}
.drawer-open-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.drawer-open-btn:focus-visible {
  outline: 2px solid var(--accent-primary);
}
.reading-viewport {
  --reading-left-gutter: 0px;
  flex: 1;
  min-width: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
}
.outline-overlay {
  position: sticky;
  top: 36px;
  z-index: 2;
  height: 0;
  width: 194px;
  margin-left: auto;
  margin-right: -180px;
}
@media (min-width: 1201px) {
  .reading-viewport.has-outline {
    --reading-left-gutter: 100px;
    box-sizing: border-box;
    padding-inline-start: var(--reading-left-gutter);
    padding-right: 218px;
  }
}
.reading-content-wrap {
  box-sizing: border-box;
  max-width: 920px;
  margin: 0 auto;
  padding: 32px clamp(20px, 5vw, 48px) 64px;
}
.reading-content-wrap :deep(.mm-box) {
  margin: 0.6em 0;
}
.reading-content-wrap.is-loading {
  display: flex;
  min-height: 100%;
}
.reading-loading :deep(.data-loading) {
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  font-size: var(--font-size);
}
.doc-header {
  margin-bottom: 24px;
}
.doc-header h1 {
  color: var(--text-primary);
  font-size: var(--font-size-largest);
}
.doc-header p,
.reading-note {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
  line-height: 1.6;
}
@media (max-width: 768px) {
  .reading-content-wrap {
    padding-top: 64px;
  }
}
@media (max-width: 1200px) {
  .outline-overlay {
    display: none;
  }
}
</style>
