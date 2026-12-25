<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import {
  EditPencil,
  NavArrowLeft,
  NavArrowRight,
  Plus,
  Trash
} from '../../components/icons/icons.js';
import { locale, t } from '../../i18n.js';
import { localDay } from '../../utils/reading-history.js';
import { deleteSchedule, listSchedule, saveSchedule } from '../../utils/schedule.js';
import { durationText } from './reading-format.js';

const props = defineProps({
  now: {
    type: Date,
    required: true
  },
  daily: {
    type: Map,
    required: true
  }
});
const editor = ref(null);
const today = computed(() => localDay(props.now));
const displayedMonth = ref(new Date(props.now.getFullYear(), props.now.getMonth(), 1));
const selectedDay = ref(props.now.getDate());
const events = ref([]);
const editingId = ref(null);
const draft = ref('');
const error = ref('');
const showEditor = ref(false);

const dateKey = (day) =>
  localDay(new Date(displayedMonth.value.getFullYear(), displayedMonth.value.getMonth(), day));
const selectedDate = computed(() => dateKey(selectedDay.value));
const dateFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      month: 'long',
      day: 'numeric'
    })
);
const dateLabel = (day) =>
  dateFormatter.value.format(
    new Date(displayedMonth.value.getFullYear(), displayedMonth.value.getMonth(), day)
  );

function goToday() {
  displayedMonth.value = new Date(props.now.getFullYear(), props.now.getMonth(), 1);
  selectDay(props.now.getDate());
}
watch(today, (_, previous) => {
  if (previous === selectedDate.value && !showEditor.value) {
    goToday();
  }
});
const selectedEvents = computed(() =>
  events.value.filter((event) => event.date === selectedDate.value)
);
const eventDays = computed(() => new Set(events.value.map((event) => event.date)));

function changeMonth(delta) {
  const current = displayedMonth.value;
  displayedMonth.value = new Date(current.getFullYear(), current.getMonth() + delta, 1);
  selectedDay.value = 1;
  showEditor.value = false;
}

function selectDay(day) {
  selectedDay.value = day;
  showEditor.value = false;
}

async function reloadEvents() {
  try {
    events.value = await listSchedule();
    error.value = '';
  } catch {
    error.value = t('无法读取日程，请稍后重试。');
  }
}

function editEvent(event) {
  editingId.value = event?.id ?? null;
  draft.value = event?.title ?? '';
  showEditor.value = true;
  nextTick(() => editor.value?.focus());
}

async function submitEvent() {
  const title = draft.value.trim();
  if (!title) {
    return;
  }
  const existing = events.value.find((event) => event.id === editingId.value);
  try {
    await saveSchedule({
      id: editingId.value || crypto.randomUUID(),
      date: selectedDate.value,
      title,
      completed: existing?.completed || false
    });
    showEditor.value = false;
    await reloadEvents();
  } catch {
    error.value = t('保存日程失败，请重试。');
  }
}

async function toggleEvent(event) {
  try {
    await saveSchedule({
      ...event,
      completed: !event.completed
    });
    await reloadEvents();
  } catch {
    error.value = t('更新日程失败，请重试。');
  }
}

async function removeEvent(id) {
  try {
    await deleteSchedule(id);
    if (editingId.value === id) {
      showEditor.value = false;
    }
    await reloadEvents();
  } catch {
    error.value = t('删除日程失败，请重试。');
  }
}
const weekdays = computed(() =>
  Array.from(
    {
      length: 7
    },
    (_, index) =>
      new Intl.DateTimeFormat(locale.value, {
        weekday: 'narrow'
      }).format(new Date(2024, 0, 1 + index))
  )
);
const solarFestivals = {
  '1-1': '元旦',
  '3-8': '妇女节',
  '5-1': '劳动节',
  '5-4': '青年节',
  '6-1': '儿童节',
  '7-1': '建党节',
  '8-1': '建军节',
  '9-10': '教师节',
  '10-1': '国庆节'
};
const lunarFestivals = {
  '正月-1': '春节',
  '正月-15': '元宵节',
  '五月-5': '端午节',
  '七月-7': '七夕节',
  '八月-15': '中秋节',
  '九月-9': '重阳节',
  '腊月-8': '腊八节'
};
const lunarFormatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
  month: 'long',
  day: 'numeric'
});
const solarTerms = [
  '小寒',
  '大寒',
  '立春',
  '雨水',
  '惊蛰',
  '春分',
  '清明',
  '谷雨',
  '立夏',
  '小满',
  '芒种',
  '夏至',
  '小暑',
  '大暑',
  '立秋',
  '处暑',
  '白露',
  '秋分',
  '寒露',
  '霜降',
  '立冬',
  '小雪',
  '大雪',
  '冬至'
];
const chinaDayFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  day: 'numeric'
});

function solarTermDay(year, month, index) {
  const target = (285 + (month * 2 + index) * 15) % 360;
  let time = Date.UTC(year, month, index === 0 ? 6 : 21, 12);
  for (let step = 0; step < 5; step++) {
    const t = (time / 86400000 + 2440587.5 - 2451545) / 36525;
    const meanLongitude = 280.46646 + t * (36000.76983 + t * 0.0003032);
    const anomaly = ((357.52911 + t * (35999.05029 - 0.0001537 * t)) * Math.PI) / 180;
    const center =
      (1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(anomaly) +
      (0.019993 - 0.000101 * t) * Math.sin(2 * anomaly) +
      0.000289 * Math.sin(3 * anomaly);
    const omega = ((125.04 - 1934.136 * t) * Math.PI) / 180;
    const longitude = meanLongitude + center - 0.00569 - 0.00478 * Math.sin(omega);
    const difference = ((((longitude - target) % 360) + 540) % 360) - 180;
    time -= (difference / 0.98564736) * 86400000;
  }
  return Number(
    chinaDayFormatter.formatToParts(new Date(time)).find((part) => part.type === 'day')?.value
  );
}

const monthLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    year: 'numeric',
    month: 'long'
  }).format(displayedMonth.value)
);
const days = computed(() => {
  const year = displayedMonth.value.getFullYear();
  const month = displayedMonth.value.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [
    ...Array(offset).fill(null),
    ...Array.from(
      {
        length: count
      },
      (_, index) => index + 1
    )
  ];
});
const festivals = computed(() => {
  const year = displayedMonth.value.getFullYear();
  const month = displayedMonth.value.getMonth();
  const count = new Date(year, month + 1, 0).getDate();
  const result = {};
  const terms = [0, 1].map((index) => ({
    day: solarTermDay(year, month, index),
    name: solarTerms[month * 2 + index]
  }));
  for (let day = 1; day <= count; day++) {
    const date = new Date(year, month, day, 12);
    const parts = lunarFormatter.formatToParts(date);
    const lunarMonth = parts.find((part) => part.type === 'month')?.value;
    const lunarDay = parts.find((part) => part.type === 'day')?.value;
    const names = [
      solarFestivals[`${month + 1}-${day}`],
      lunarFestivals[`${lunarMonth}-${lunarDay}`],
      ...terms.filter((term) => term.day === day).map((term) => term.name)
    ].filter(Boolean);
    if (names.length) {
      result[day] = names.join('、');
    }
  }
  return result;
});

onMounted(() => {
  reloadEvents();
  window.addEventListener('focus', reloadEvents);
});
onUnmounted(() => window.removeEventListener('focus', reloadEvents));
</script>

<template>
  <aside class="agenda">
    <section
      class="calendar"
      :aria-label="t('本月日历')"
    >
      <div class="card-heading">
        <h2>{{ monthLabel }}</h2>
        <div class="month-actions">
          <button
            class="back-today"
            type="button"
            @click="goToday"
          >
            {{ t('今天') }}
          </button>
          <button
            class="icon-button"
            type="button"
            :aria-label="t('上个月')"
            @click="changeMonth(-1)"
          >
            <NavArrowLeft
              width="16"
              height="16"
            />
          </button>
          <button
            class="icon-button"
            type="button"
            :aria-label="t('下个月')"
            @click="changeMonth(1)"
          >
            <NavArrowRight
              width="16"
              height="16"
            />
          </button>
        </div>
      </div>

      <div class="calendar-grid">
        <span
          v-for="(weekday, index) in weekdays"
          :key="index"
          class="weekday"
          >{{ weekday }}</span
        >
        <template
          v-for="(day, index) in days"
          :key="index"
        >
          <button
            v-if="day"
            type="button"
            class="calendar-day"
            :class="{
              'is-today': dateKey(day) === today,
              'is-selected': day === selectedDay,
              'has-event': eventDays.has(dateKey(day)),
              'has-reading': daily.has(dateKey(day))
            }"
            :aria-pressed="day === selectedDay"
            :aria-current="dateKey(day) === today ? 'date' : undefined"
            :title="
              [festivals[day], daily.has(dateKey(day)) && durationText(daily.get(dateKey(day)))]
                .filter(Boolean)
                .join(' · ') || undefined
            "
            :aria-label="
              [dateLabel(day), festivals[day], durationText(daily.get(dateKey(day)))]
                .filter(Boolean)
                .join(' · ')
            "
            @click="selectDay(day)"
          >
            {{ day }}
          </button>
          <span
            v-else
            aria-hidden="true"
          ></span>
        </template>
      </div>
    </section>
    <section class="schedule">
      <div class="schedule-heading">
        <h2>
          {{
            selectedDate === today
              ? t('今日日程')
              : t('{date}的日程', {
                  date: dateLabel(selectedDay)
                })
          }}
        </h2>
        <span
          v-if="daily.has(selectedDate)"
          class="day-total"
          >{{ t('阅读时长') }} {{ durationText(daily.get(selectedDate)) }}</span
        >
        <button
          class="icon-button"
          type="button"
          v-if="selectedEvents.length && !showEditor"
          :title="t('添加日程')"
          :aria-label="t('添加日程')"
          @click="editEvent(null)"
        >
          <Plus
            width="16"
            height="16"
          />
        </button>
      </div>
      <p
        v-if="error"
        class="schedule-error"
        role="alert"
      >
        {{ error }}
      </p>
      <button
        v-if="!selectedEvents.length && !showEditor && !error"
        type="button"
        class="schedule-empty"
        @click="editEvent(null)"
      >
        <Plus
          width="14"
          height="14"
        />{{ t('添加日程') }}
      </button>
      <ul
        v-if="selectedEvents.length"
        class="schedule-list"
      >
        <li
          v-for="event in selectedEvents"
          :key="event.id"
          class="schedule-item"
        >
          <input
            type="checkbox"
            :checked="event.completed"
            :aria-label="
              t('完成{name}', {
                name: event.title
              })
            "
            @change="toggleEvent(event)"
          />
          <span
            :class="{
              completed: event.completed
            }"
            >{{ event.title }}</span
          >
          <button
            class="icon-button"
            type="button"
            :aria-label="
              t('编辑{name}', {
                name: event.title
              })
            "
            @click="editEvent(event)"
          >
            <EditPencil
              width="15"
              height="15"
            />
          </button>
          <button
            class="icon-button"
            type="button"
            :aria-label="
              t('删除{name}', {
                name: event.title
              })
            "
            @click="removeEvent(event.id)"
          >
            <Trash
              width="15"
              height="15"
            />
          </button>
        </li>
      </ul>
      <form
        v-if="showEditor"
        class="schedule-editor"
        @submit.prevent="submitEvent"
      >
        <input
          ref="editor"
          v-model="draft"
          @keydown.esc="showEditor = false"
          maxlength="120"
          :aria-label="t('日程内容')"
          :placeholder="t('输入日程内容')"
          required
        />
        <div class="editor-actions">
          <button
            type="button"
            @click="showEditor = false"
          >
            {{ t('取消') }}</button
          ><button type="submit">{{ t('保存') }}</button>
        </div>
      </form>
    </section>
  </aside>
</template>

<style scoped>
.agenda {
  min-width: 0;
}
.card-heading,
.schedule-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--border-subtle);
}
.card-heading {
  justify-content: space-between;
}
h2 {
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-semibold);
}
.month-actions,
.schedule-item,
.editor-actions {
  display: flex;
  align-items: center;
}
.icon-button,
.back-today {
  width: 30px;
  height: 30px;
  color: var(--text-secondary);
  border-radius: var(--radius);
}
.back-today {
  font-size: var(--font-size-smallest);
  width: auto;
  padding: 0 10px;
}
.icon-button:hover,
.back-today:hover,
.calendar-day:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px 0;
  margin: 10px 0 21px;
}
.weekday {
  text-align: center;
  font-size: var(--font-size-smallest);
  color: var(--text-muted);
  padding: 6px 0;
}
.calendar-day {
  position: relative;
  justify-self: center;
  width: min(100%, 36px);
  height: 33px;
  color: var(--text-secondary);
  border-radius: var(--radius);
  font-size: var(--font-size-smaller);
}
.is-today {
  color: var(--tag-blue);
  font-weight: var(--font-weight-semibold);
}
.is-selected,
.is-selected:hover {
  background: var(--accent-muted);
  color: var(--tag-blue);
}
.has-event::before,
.has-reading::after {
  content: '';
  position: absolute;
  bottom: 3px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--tag-orange);
}
.has-reading::after {
  background: var(--tag-blue);
}
.has-event.has-reading::before {
  transform: translateX(-4px);
}
.has-event.has-reading::after {
  transform: translateX(4px);
}
.schedule-heading .icon-button {
  margin-left: auto;
  flex: none;
}
.day-total {
  font-size: var(--font-size-smallest);
  color: var(--text-muted);
}
.schedule-empty {
  margin-top: 12px;
  gap: 6px;
  padding: 7px 0;
  font-size: var(--font-size-smaller);
  color: var(--text-muted);
}
.schedule-empty:hover {
  color: var(--text-primary);
}
.schedule-error {
  padding-top: 10px;
  font-size: var(--font-size-smaller);
  color: var(--tag-red);
}
.schedule-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 10px 0 0;
  list-style: none;
}
.schedule-item {
  gap: 6px;
}
.schedule-item input {
  width: 15px;
  height: 15px;
  cursor: pointer;
  accent-color: var(--accent-primary);
}
.schedule-item span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--text-primary);
  font-size: var(--font-size-smaller);
}
.schedule-item span.completed {
  color: var(--text-muted);
  text-decoration: line-through;
}
.schedule-editor {
  margin-top: 12px;
}
.schedule-editor input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  background: var(--bg-surface);
  color: var(--text-primary);
  font: inherit;
}
.editor-actions {
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.editor-actions button {
  padding: 5px 10px;
  border: 0;
  border-radius: var(--radius);
  background: var(--bg-hover);
  color: var(--text-primary);
  cursor: pointer;
}
.editor-actions button[type='submit'] {
  background: var(--accent-primary);
  color: var(--color-on-solid);
}

.schedule-editor input:focus {
  border-color: var(--border-focus);
}
</style>
