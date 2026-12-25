<script setup>
import { computed, ref } from 'vue';

import { locale, t } from '../../i18n.js';
import { localDay } from '../../utils/reading-history.js';
import { durationParts, durationText } from './reading-format.js';

const props = defineProps({
  daily: {
    type: Map,
    required: true
  },
  now: {
    type: Date,
    required: true
  }
});

const selected = ref(null);
const week = computed(() => {
  const { now, daily } = props;
  const weekday = new Intl.DateTimeFormat(locale.value, {
    weekday: 'short'
  });
  const dateLabel = new Intl.DateTimeFormat(locale.value, {
    month: 'short',
    day: 'numeric'
  });
  return Array.from(
    {
      length: 7
    },
    (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
      const day = localDay(date);
      return {
        day,
        time: daily.get(day) || 0,
        label: dateLabel.format(date),
        weekday: index === 6 ? t('今天') : weekday.format(date)
      };
    }
  );
});
const current = computed(
  () => week.value.find((entry) => entry.day === selected.value) || week.value[6]
);
const maximum = computed(() => Math.max(60_000, ...week.value.map((entry) => entry.time)));
const weekTotal = computed(() => week.value.reduce((sum, entry) => sum + entry.time, 0));
const total = computed(() => [...props.daily.values()].reduce((sum, time) => sum + time, 0));
</script>

<template>
  <section
    class="reading-time"
    :aria-label="t('阅读时长')"
  >
    <div class="summary">
      <div>
        <h2>{{ current === week[6] ? t('今日阅读') : current.label }}</h2>
        <p class="duration">
          <span
            v-for="[value, unit] in durationParts(current.time)"
            :key="unit"
            ><strong>{{ value }}</strong> {{ unit }}</span
          >
        </p>
      </div>
      <dl>
        <dt>{{ t('近 7 天') }}</dt>
        <dd>{{ durationText(weekTotal) }}</dd>
        <dt>{{ t('累计') }}</dt>
        <dd>{{ durationText(total) }}</dd>
      </dl>
    </div>
    <div
      class="week"
      @mouseleave="selected = null"
      @focusout="selected = null"
    >
      <button
        v-for="entry in week"
        :key="entry.day"
        class="day"
        :class="{
          current: entry === current
        }"
        type="button"
        :aria-label="`${entry.label} · ${durationText(entry.time)}`"
        :aria-pressed="entry === current"
        @mouseenter="selected = entry.day"
        @focus="selected = entry.day"
        @click="selected = entry.day"
      >
        <span class="track">
          <span
            class="bar"
            :class="{
              empty: !entry.time
            }"
            :style="{
              '--size': entry.time / maximum
            }"
          />
        </span>
        <span>{{ entry.weekday }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.reading-time {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 22px;
  min-width: 0;
  padding: 22px 24px 19px;
  border-radius: var(--radius);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
}
.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
h2 {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
  font-weight: var(--font-weight-medium);
}
.duration {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 7px;
  font-size: var(--font-size-smaller);
  color: var(--text-secondary);
  line-height: 1.1;
}
.duration strong {
  font-size: 27px;
  color: var(--text-primary);
  font-weight: var(--font-weight-semibold);
}
dl {
  display: grid;
  grid-template-columns: auto auto;
  gap: 5px 12px;
  font-size: var(--font-size-smallest);
  color: var(--text-muted);
}
dd {
  text-align: end;
  color: var(--text-secondary);
}
.week {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  min-height: 86px;
  margin-inline: -6px;
}
.day {
  flex-direction: column;
  justify-content: end;
  gap: 12px;
  line-height: 1.25;
  font-size: var(--font-size-smallest);
  color: var(--text-muted);
  border-radius: var(--radius);
}
.track {
  display: flex;
  flex: 1;
  align-items: end;
  width: min(44%, 17px);
  background: color-mix(in srgb, var(--text-secondary) 7%, transparent);
  border-radius: 3px;
}
.bar {
  width: 100%;
  height: max(4px, calc(var(--size) * 100%));
  background: color-mix(in srgb, var(--tag-blue) 46%, var(--bg-elevated));
  border-radius: 3px;
  transition:
    background-color 160ms ease,
    height 300ms var(--ease-layout);
  transform-origin: bottom;
}
.bar.empty {
  height: 2px;
  background: var(--border-medium);
}
.day.current {
  color: var(--tag-blue);
}
.current .bar {
  background: var(--tag-blue);
}
@media (prefers-reduced-motion: no-preference) {
  .bar:not(.empty) {
    animation: grow 420ms var(--ease-emphasized);
  }
}
@keyframes grow {
  from {
    transform: scaleY(0);
  }
}
@media (max-width: 480px) {
  .reading-time {
    padding: 17px 18px;
    gap: 16px;
  }
  .week {
    min-height: 76px;
  }
}
</style>
