<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import MLectureCover from '../../components/book/MLectureCover.vue';
import MButton from '../../components/form/MButton.vue';
import { ArrowRight, BookmarkSolid } from '../../components/icons/icons.js';
import { t } from '../../i18n.js';
import { lectureLocation } from '../../utils/lecture-route.js';
import { readingDate } from './reading-format.js';

const props = defineProps({
  entry: {
    type: Object,
    default: null
  },
  now: {
    type: Date,
    required: true
  },
  loading: Boolean
});

const progress = computed(() => Math.round((props.entry?.progress || 0) * 100));
const details = computed(
  () =>
    props.entry &&
    lectureLocation({
      slug: props.entry.slug,
      kind: props.entry.kind,
      source: props.entry.source,
      revisionId: props.entry.revisionId,
      origin: 'today'
    })
);
const resume = computed(
  () =>
    props.entry &&
    lectureLocation({
      ...props.entry,
      origin: 'today'
    })
);

// 单位圆上一点的纵坐标与正弦曲线的对应关系。
const sine = Array.from(
  {
    length: 121
  },
  (_, i) => `${148 + i * 1.7},${98 - 54 * Math.sin((i * Math.PI) / 60)}`
).join(' ');
</script>

<template>
  <section
    class="start"
    :aria-busy="loading"
  >
    <div
      v-if="loading"
      class="loading"
    >
      {{ t('正在加载阅读记录…') }}
    </div>
    <template v-else-if="entry">
      <MLectureCover
        class="last-cover"
        :title="entry.title"
        :image="entry.cover || ''"
        :cover-revision-id="entry.coverRevisionId"
        :cover-hash="entry.coverHash"
        :has-cover="entry.hasCover"
        :show-caption="false"
        @click="$router.push(details)"
      />
      <div class="copy">
        <div class="last">
          <BookmarkSolid
            width="15"
            height="15"
          />
          <span>{{ t('上次读到') }}</span>
          <time>{{ readingDate(entry.updatedAt, now) }}</time>
        </div>
        <h2>
          <RouterLink :to="resume">{{ entry.sectionTitle }}</RouterLink>
        </h2>
        <RouterLink
          class="context"
          :to="details"
          :title="[entry.title, entry.chapterTitle].filter(Boolean).join(' / ')"
        >
          {{ entry.title
          }}<template v-if="entry.chapterTitle"> / {{ entry.chapterTitle }}</template>
        </RouterLink>
        <div
          v-if="entry.scrollable"
          class="position"
        >
          <div
            class="progress"
            role="progressbar"
            :aria-label="t('本节进度')"
            :aria-valuenow="progress"
          >
            <span
              :style="{
                transform: `scaleX(${entry.progress})`
              }"
            ></span>
          </div>
          <span>{{ t('本节进度') }} {{ progress }}%</span>
        </div>
        <div class="actions">
          <MButton
            variant="primary"
            @click="$router.push(resume)"
            >{{ t('继续阅读')
            }}<ArrowRight
              width="16"
              height="16"
          /></MButton>
          <RouterLink
            class="quiet"
            :to="details"
            >{{ t('图书详情') }}</RouterLink
          >
        </div>
      </div>
    </template>
    <template v-else>
      <div class="intro">
        <h2>{{ t('开始阅读') }}</h2>
        <p>{{ t('读过的讲义和题目册会在这里保留进度。') }}</p>
        <div class="actions">
          <MButton
            variant="primary"
            @click="$router.push('/recom-lecture')"
            >{{ t('浏览图书')
            }}<ArrowRight
              width="16"
              height="16"
          /></MButton>
          <RouterLink
            class="quiet"
            to="/knowledge"
            >{{ t('知识库') }}</RouterLink
          >
        </div>
      </div>
      <svg
        class="construction"
        aria-hidden="true"
        viewBox="0 0 380 196"
        fill="none"
        stroke="currentColor"
      >
        <g class="guides">
          <path d="M6 98H371m-5-4 5 4-5 4M72 19v157m76-157v157M18 44h335M18 152h335" />
          <path
            d="M199 44v108m51-108v108m51-108v108m51-108v108"
            stroke-dasharray="3 5"
          />
        </g>
        <g
          class="labels"
          fill="currentColor"
          stroke="none"
        >
          <text
            x="238"
            y="122"
          >
            π
          </text>
          <text
            x="344"
            y="124"
          >
            2π
          </text>
          <text
            x="370"
            y="115"
          >
            x
          </text>
          <text
            x="136"
            y="36"
          >
            1
          </text>
          <text
            x="127"
            y="166"
          >
            −1
          </text>
          <text
            x="259"
            y="34"
          >
            y = sin x
          </text>
        </g>
        <circle
          cx="72"
          cy="98"
          r="54"
          stroke-width="1.4"
        />
        <path
          d="M72 98 99 51.235V98Z"
          stroke="none"
          fill="currentColor"
          opacity=".1"
        />
        <path
          d="M72 98 99 51.235M86 98a14 14 0 0 0-7-12.124"
          stroke-width="1.6"
        />
        <path
          d="M99 98V51.235H182V98"
          stroke-dasharray="4 4"
        />
        <polyline
          :points="sine"
          stroke-width="2.2"
          pathLength="1"
        />
        <g fill="currentColor">
          <circle
            cx="99"
            cy="51.235"
            r="3.6"
          />
          <circle
            cx="182"
            cy="51.235"
            r="3.6"
          />
        </g>
      </svg>
    </template>
  </section>
</template>

<style scoped>
.start {
  container-type: inline-size;
  display: flex;
  position: relative;
  align-items: center;
  gap: clamp(18px, 2vw, 30px);
  padding: clamp(20px, 2vw, 30px);
  min-height: 230px;
  min-width: 0;
  overflow: hidden;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
}
.loading {
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
}
.copy {
  min-width: 0;
  flex: 1;
}
.last {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--tag-blue);
  font-size: var(--font-size-smaller);
}
.last time {
  margin-inline-start: 4px;
  color: var(--text-muted);
  font-size: var(--font-size-smallest);
}
.last-cover {
  flex: none;
  width: clamp(92px, 21cqw, 126px);
}
h2 {
  font-size: clamp(19px, 3.5cqw, 24px);
  line-height: 1.4;
  font-weight: var(--font-weight-semibold);
  text-wrap: pretty;
  overflow-wrap: anywhere;
}
.copy h2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 9px 0 3px;
}
h2 a {
  color: inherit;
}
.context,
.intro p,
.quiet {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.context {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a:hover {
  color: var(--tag-blue);
}
.position {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  color: var(--text-secondary);
  font-size: var(--font-size-smallest);
}
.progress {
  flex: 1;
  max-width: 250px;
  border-radius: 2px;
  background: var(--border-hover);
  overflow: hidden;
}
.progress span {
  display: block;
  height: 4px;
  background: var(--accent-primary);
  transform-origin: left;
}
.actions {
  margin-top: 17px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 20px;
}
.actions :deep(.btn-content) {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.intro {
  width: 48%;
  position: relative;
  z-index: 1;
}
.intro h2 {
  font-size: clamp(22px, 4cqw, 26px);
}
.intro p {
  max-width: 21em;
  margin-top: 8px;
  line-height: 1.75;
  text-wrap: pretty;
}
.intro .actions {
  margin-top: 25px;
}
.construction {
  position: absolute;
  width: 49%;
  right: 3%;
  max-height: 95%;
  color: var(--tag-blue);
}
.guides {
  color: var(--text-muted);
  opacity: 0.54;
}
.labels {
  fill: var(--text-secondary);
  font:
    italic 15px Georgia,
    serif;
}
@container (max-width: 420px) {
  .last-cover {
    display: none;
  }
  .intro {
    width: 70%;
  }
  .intro p {
    max-width: 13em;
  }
  .construction {
    width: 78%;
    right: -46%;
    clip-path: inset(0 65% 0 0);
  }
}
@container (max-width: 310px) {
  .intro {
    width: 100%;
  }
  .construction {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .construction polyline {
    stroke-dasharray: 1;
    animation: trace 680ms var(--ease-smooth);
  }
  .progress span {
    animation: fill 360ms var(--ease-emphasized);
  }
  .actions svg {
    transition: transform 180ms var(--ease-layout);
  }
  .actions button:hover svg {
    transform: translateX(3px);
  }
}
@keyframes trace {
  from {
    stroke-dashoffset: 1;
  }
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
}
</style>
