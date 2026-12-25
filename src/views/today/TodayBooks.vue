<script setup>
import { computed, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { bookApi } from '../../api/books.js';
import MLectureCover from '../../components/book/MLectureCover.vue';
import MDataView from '../../components/feedback/MDataView.vue';
import { notify } from '../../components/feedback/MNotice.vue';
import { Book, NavArrowRight, QuestionBank } from '../../components/icons/icons.js';
import { readingScope } from '../../composables/useReadingProgress.js';
import { t } from '../../i18n.js';
import { authStatus } from '../../utils/auth.js';
import { lectureLocation } from '../../utils/lecture-route.js';
import { validateLocalLectureSlug } from '../../utils/local-lectures.js';
import { durationText, readingDate } from './reading-format.js';

const props = defineProps({
  recent: {
    type: Array,
    required: true
  },
  local: {
    type: Array,
    required: true
  },
  now: {
    type: Date,
    required: true
  }
});

const router = useRouter();
const tabs = computed(() =>
  [
    {
      id: 'recent',
      label: t('最近阅读'),
      show: props.recent.length
    },
    {
      id: 'local',
      label: t('本地图书'),
      show: props.local.length
    },
    {
      id: 'recommended',
      label: t('图书推荐'),
      show: true
    },
    {
      id: 'owned',
      label: t('我的创作'),
      show: authStatus.value === 'authenticated'
    }
  ].filter((item) => item.show)
);
const selected = ref('');
const tab = computed(
  () => tabs.value.find((item) => item.id === selected.value)?.id || tabs.value[0].id
);
const books = shallowRef(null);
const owned = shallowRef(null);
const error = ref(false);
const loading = ref(false);
const limit = ref(5);
const retry = ref(0);

function normalizeOwned(book) {
  const versions = Array.isArray(book.versions) ? book.versions : [];
  const drafts = versions.filter((version) => version.kind === 'working_draft');
  const entries = versions.map((version) => {
    const draft = version.kind === 'working_draft';
    const invalid =
      !book.slug ||
      !version.revision_id ||
      (draft
        ? version.status !== 'draft' || drafts.length !== 1
        : version.kind !== 'snapshot' || version.status === 'draft') ||
      (version.is_public && (draft || version.status !== 'approved'));
    return {
      ...version,
      invalid
    };
  });
  return {
    ...book,
    title: drafts[0]?.title || entries[0]?.title || t('未命名图书'),
    versions: entries.sort((a, b) => Number(Boolean(b.is_public)) - Number(Boolean(a.is_public)))
  };
}

function versionLabel(version) {
  if (version.kind === 'working_draft') {
    return t('草稿版本');
  }
  const state = version.is_public
    ? '当前公开'
    : {
        pending: '审核中',
        approved: '已通过',
        rejected: '已驳回'
      }[version.status];
  return [
    version.revision_no == null ? t('版本号未提供') : `V${version.revision_no}`,
    t(state || '状态未知')
  ].join(' · ');
}

watch(readingScope, () => {
  selected.value = '';
  owned.value = null;
  books.value = null;
});

watch(
  [tab, readingScope, retry],
  async ([view], _, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    error.value = false;
    limit.value = 5;
    const mine = view === 'owned';
    const result = mine ? owned : books;
    loading.value = false;
    if ((!mine && view !== 'recommended') || result.value) {
      return;
    }
    loading.value = true;
    try {
      const items = mine ? await bookApi.owned() : await bookApi.list();
      if (!active) {
        return;
      }
      const available = items.filter(
        (book) => book.slug && ['lecture', 'workbook'].includes(book.kind)
      );
      result.value = mine
        ? available.map(normalizeOwned)
        : available.sort(
            (a, b) => Number(Boolean(b.is_recommended)) - Number(Boolean(a.is_recommended))
          );
    } catch {
      if (active) {
        error.value = true;
      }
    } finally {
      if (active) {
        loading.value = false;
      }
    }
  },
  {
    immediate: true
  }
);

function openBook(book) {
  const source = tab.value === 'local' ? 'local' : 'online';
  if (source === 'local') {
    try {
      validateLocalLectureSlug(book.slug);
    } catch {
      notify(t('本地讲义标识无效，请在讲义工作台修改'), 'warn');
      return;
    }
    if (props.local.filter((item) => item.slug === book.slug).length !== 1) {
      notify(t('本地讲义标识重复，请在讲义工作台修改'), 'warn');
      return;
    }
  }
  router.push(
    lectureLocation({
      source,
      slug: book.slug,
      kind: book.kind,
      origin: 'today'
    })
  );
}
</script>

<template>
  <section class="books">
    <div class="top">
      <div class="tabs">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          :class="{
            selected: tab === item.id
          }"
          :aria-pressed="tab === item.id"
          @click="selected = item.id"
        >
          {{ item.label }}
        </button>
      </div>
      <RouterLink
        v-if="tab === 'recommended'"
        to="/recom-lecture"
        class="more"
      >
        {{ t('查看全部')
        }}<NavArrowRight
          width="14"
          height="14"
        />
      </RouterLink>
    </div>
    <MDataView
      :loading="loading"
      :content-key="tab"
    >
      <p
        v-if="error"
        class="message"
        role="alert"
      >
        {{ t('图书加载失败') }}
        <button
          type="button"
          @click="retry++"
        >
          {{ t('重试') }}
        </button>
      </p>
      <template v-else-if="tab === 'recent'">
        <RouterLink
          v-for="entry in recent.slice(0, limit)"
          :key="JSON.stringify(entry.id)"
          class="row"
          :to="
            lectureLocation({
              ...entry,
              origin: 'today'
            })
          "
        >
          <component
            :is="entry.kind === 'workbook' ? QuestionBank : Book"
            width="18"
            height="18"
            :class="entry.kind"
          />
          <span class="text">
            <strong>{{ entry.sectionTitle }}</strong>
            <span>{{
              [entry.title, entry.chapterTitle, entry.source === 'local' && t('本地版本')]
                .filter(Boolean)
                .join(' / ')
            }}</span>
          </span>
          <span class="meta">
            <span
              v-if="entry.milliseconds >= 1000"
              :title="t('本节阅读时长')"
              >{{ durationText(entry.milliseconds) }}</span
            >
            <time>{{ readingDate(entry.updatedAt, now) }}</time>
          </span>
          <NavArrowRight
            width="16"
            height="16"
          />
        </RouterLink>
        <button
          v-if="recent.length > limit"
          type="button"
          class="show-more"
          @click="limit += 10"
        >
          {{ t('查看更多') }}
        </button>
      </template>
      <template v-else-if="tab === 'owned'">
        <p
          v-if="!owned?.length"
          class="message"
        >
          {{ t('暂无创作') }}
        </p>
        <details
          v-for="book in owned"
          :key="book.id"
        >
          <summary>{{ book.title }}</summary>
          <p
            v-if="!book.versions.length"
            class="message"
          >
            {{ t('暂无可查看版本') }}
          </p>
          <template
            v-for="version in book.versions"
            :key="version.revision_id"
          >
            <p
              v-if="version.invalid"
              class="message"
            >
              {{ t('版本记录异常，请联系管理员处理') }}
            </p>
            <RouterLink
              v-else
              class="row"
              :to="
                lectureLocation({
                  slug: book.slug,
                  kind: book.kind,
                  revisionId: version.is_public ? '' : version.revision_id,
                  origin: 'today'
                })
              "
            >
              <span class="text">{{ version.title || book.title }}</span>
              <span>{{ versionLabel(version) }}</span
              ><NavArrowRight
                width="16"
                height="16"
              />
            </RouterLink>
          </template>
        </details>
      </template>
      <div
        v-else-if="tab === 'local' || books?.length"
        class="covers"
      >
        <div
          v-for="book in tab === 'local' ? local : books.slice(0, 4)"
          :key="book.id"
        >
          <MLectureCover
            :title="book.title || t('未命名图书')"
            :image="tab === 'local' ? book.cover || '' : ''"
            :cover-revision-id="book.revision_id"
            :has-cover="Boolean(book.has_cover)"
            :cover-hash="book.cover_hash || ''"
            :show-caption="false"
            @click="openBook(book)"
          />
          <button
            type="button"
            class="caption"
            @click="openBook(book)"
          >
            {{ book.title || t('未命名图书') }}
          </button>
        </div>
      </div>
      <p
        v-else
        class="message"
      >
        {{ t('暂无图书') }}
      </p>
    </MDataView>
  </section>
</template>

<style scoped>
.books {
  min-width: 0;
}
.top,
.tabs,
.more,
.row {
  display: flex;
  align-items: center;
}
.top {
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--border-subtle);
}
.tabs {
  gap: clamp(12px, 2vw, 26px);
  flex-wrap: wrap;
}
.tabs button {
  position: relative;
  min-height: 39px;
  padding: 0 0 9px;
  color: var(--text-muted);
}
.tabs button::after {
  position: absolute;
  inset: auto 0 -1px;
  height: 2px;
  background: var(--accent-primary);
  content: '';
  transform: scaleX(0);
  transition: transform 180ms var(--ease-layout);
}
.tabs button.selected {
  color: var(--text-primary);
  font-weight: var(--font-weight-semibold);
}
.tabs button.selected::after {
  transform: scaleX(1);
}
.tabs button:hover,
.more:hover,
.caption:hover,
summary:hover {
  color: var(--tag-blue);
}
.more {
  gap: 4px;
  font-size: var(--font-size-smallest);
  color: var(--text-secondary);
  padding-bottom: 9px;
}
.row {
  gap: 14px;
  min-width: 0;
  min-height: 76px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--text-muted);
  font-size: var(--font-size-smallest);
  transition: background-color 150ms ease;
}
.row:hover {
  background: var(--bg-surface);
}
.row svg {
  flex: none;
}
.lecture {
  color: var(--tag-blue);
}
.workbook {
  color: var(--tag-green);
}
.text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 5px;
}
.text strong,
.text span {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
.text strong,
summary {
  font-weight: var(--font-weight-medium);
  font-size: var(--font-size);
  color: var(--text-primary);
}
.meta {
  display: grid;
  gap: 5px;
  justify-items: end;
  color: var(--text-secondary);
}
.meta time {
  color: var(--text-muted);
}
.message,
.show-more {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
  margin: 18px 0;
}
.message button {
  color: var(--tag-blue);
}
summary {
  padding: 16px 0;
  border-bottom: 1px solid var(--border-subtle);
  cursor: pointer;
}
.covers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px clamp(12px, 1.5vw, 22px);
  padding-top: 21px;
}
.covers > div {
  min-width: 0;
}
.caption {
  display: -webkit-box;
  margin-top: 10px;
  font-size: var(--font-size-smaller);
  line-height: 1.5;
  text-align: left;
  color: var(--text-primary);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
@media (max-width: 560px) {
  .covers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .row {
    gap: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .tabs button::after {
    transition: none;
  }
}
</style>
