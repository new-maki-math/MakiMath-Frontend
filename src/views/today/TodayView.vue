<script setup>
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';

import { readingScope } from '../../composables/useReadingProgress.js';
import { locale, t } from '../../i18n.js';
import { listLocalLectures } from '../../utils/local-lectures.js';
import { readDays, readPositions } from '../../utils/reading-history.js';
import ReadingStart from './ReadingStart.vue';
import ReadingTime from './ReadingTime.vue';
import TodayAgenda from './TodayAgenda.vue';
import TodayBooks from './TodayBooks.vue';

const buildVersion = import.meta.env.VITE_BUILD_VERSION;
const buildRunUrl = import.meta.env.VITE_BUILD_RUN_URL;
const now = ref(new Date());
const positions = shallowRef([]);
const daily = shallowRef(new Map());
const local = shallowRef([]);
const loading = ref(true);
const historyError = ref(false);
const localError = ref(false);
let sequence = 0;
let timer;

const dateLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(now.value)
);
const weekday = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    weekday: 'long'
  }).format(now.value)
);

async function loadLocalBooks() {
  const books = await listLocalLectures();
  // 首页只需要目录和封面，释放本地正文、动画等大字段。
  return books.map(({ id, slug, kind, revision, cover, chapters }) => ({
    id,
    slug,
    kind: kind ?? revision.kind ?? 'lecture',
    title: revision.title,
    cover,
    chapters: chapters.map((chapter) => ({
      slug: chapter.slug,
      title: chapter.title,
      sections: chapter.sections.map(({ slug, title }) => ({
        slug,
        title
      }))
    }))
  }));
}

const recent = computed(() => {
  const byId = new Map(local.value.map((book) => [String(book.id), book]));
  return positions.value.flatMap((entry) => {
    if (entry.source !== 'local') {
      return [entry];
    }
    const book = byId.get(entry.bookId);
    const chapter = book?.chapters.find((item) => item.slug === entry.chapterSlug);
    const section = chapter?.sections.find((item) => item.slug === entry.sectionSlug);
    // 本地图书改名或删除后，不再显示失效的旧链接。
    return section
      ? [
          {
            ...entry,
            slug: book.slug,
            title: book.title,
            chapterTitle: chapter.title,
            sectionTitle: section.title,
            cover: book.cover
          }
        ]
      : [];
  });
});

async function updateReading() {
  const scope = readingScope.value;
  const current = ++sequence;
  now.value = new Date();
  if (!scope) {
    return;
  }
  const [history, days, books] = await Promise.allSettled([
    readPositions(scope),
    readDays(scope),
    loadLocalBooks()
  ]);
  if (current !== sequence) {
    return;
  }
  historyError.value = history.status === 'rejected' || days.status === 'rejected';
  localError.value = books.status === 'rejected';
  positions.value = history.value || [];
  daily.value = days.value || new Map();
  local.value = books.value || [];
  loading.value = false;
}

watch(
  readingScope,
  () => {
    positions.value = [];
    daily.value = new Map();
    loading.value = true;
    updateReading();
  },
  {
    immediate: true
  }
);

onMounted(() => {
  window.addEventListener('focus', updateReading);
  timer = setInterval(() => {
    now.value = new Date();
  }, 60_000);
});
onUnmounted(() => {
  sequence++;
  window.removeEventListener('focus', updateReading);
  clearInterval(timer);
});
</script>

<template>
  <div class="today">
    <header class="today-header">
      <h1>Today</h1>
      <time>{{ dateLabel }} · {{ weekday }}</time>
    </header>
    <p
      v-if="historyError || localError"
      class="read-error"
      role="alert"
    >
      {{ t(historyError ? '无法读取阅读记录' : '本地讲义加载失败') }}
      <button
        type="button"
        @click="updateReading"
      >
        {{ t('重试') }}
      </button>
    </p>
    <div class="layout">
      <ReadingStart
        :loading="loading"
        :entry="recent[0]"
        :now="now"
      />
      <ReadingTime
        :now="now"
        :daily="daily"
      />
      <TodayBooks
        v-if="!loading"
        :recent="recent"
        :local="local"
        :now="now"
      />
      <div
        v-else
        aria-hidden="true"
      ></div>
      <TodayAgenda
        :now="now"
        :daily="daily"
      />
    </div>
    <footer class="today-footer">
      <a
        href="https://beian.miit.gov.cn/"
        target="_blank"
        rel="noopener noreferrer"
        >沪ICP备2022010774号</a
      >
      <a
        href="https://github.com/new-maki-math/MakiMath-Frontend"
        target="_blank"
        rel="noopener noreferrer"
        >GitHub</a
      >
      <a
        href="https://github.com/new-maki-math/MakiMath-Frontend/blob/main/LICENSE"
        target="_blank"
        rel="noopener noreferrer"
        >AGPL-3.0</a
      >
      <a
        v-if="buildVersion && buildRunUrl"
        :href="buildRunUrl"
        target="_blank"
        rel="noopener noreferrer"
        >{{
          t('构建 {version}', {
            version: buildVersion
          })
        }}</a
      >
    </footer>
  </div>
</template>

<style scoped>
.today {
  container-type: inline-size;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  align-self: center;
  width: min(100%, 1260px);
  min-width: 0;
  padding: clamp(24px, 3vw, 44px) clamp(24px, 3.7vw, 54px) 20px;
}
.today-header {
  display: flex;
  align-items: baseline;
  gap: 18px;
  margin-bottom: 23px;
}
h1 {
  font-size: 28px;
  font-weight: var(--font-weight-semibold);
  letter-spacing: -0.035em;
  line-height: 1.25;
}
time {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(305px, 1fr);
  gap: 34px clamp(24px, 3cqw, 40px);
}
.read-error {
  color: var(--tag-orange);
  margin-bottom: 16px;
}
.read-error button {
  margin-left: 12px;
  color: var(--text-secondary);
}
.today-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: auto;
  padding-top: 42px;
  font-size: var(--font-size-smallest);
}
.today-footer a {
  color: var(--text-muted);
}
.today-footer a:hover {
  color: var(--text-primary);
}
@container (max-width: 700px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}
@media (max-width: 767px) {
  .today {
    padding: 18px 16px 26px;
  }
  .today-header {
    margin-bottom: 18px;
  }
  h1 {
    font-size: 25px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .layout > * {
    animation: arrive 320ms var(--ease-emphasized) backwards;
  }
  .layout > :nth-child(n + 3) {
    animation-delay: 55ms;
  }
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
}
</style>
