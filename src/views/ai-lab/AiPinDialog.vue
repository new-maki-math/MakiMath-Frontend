<script setup>
import { computed, onMounted, ref, watch } from 'vue';

import { notify } from '../../components/feedback/MNotice.vue';
import MButton from '../../components/form/MButton.vue';
import MModal from '../../components/overlay/MModal.vue';
import {
  aiPinLock,
  clearAiPinCredential,
  refreshAiPinLock,
  unlockAiPinCredential
} from '../../utils/ai-credentials.js';

const props = defineProps({
  setup: Boolean,
  open: Boolean,
  saving: Boolean
});
const emit = defineEmits(['close', 'save']);
const pin = ref('');
const pinInput = ref(null);
const firstPin = ref('');
const error = ref('');
const clearing = ref(false);
const busy = ref(false);
const now = ref(Date.now());
const visible = computed(() => (props.setup ? props.open : Boolean(aiPinLock.value)));
const pinLabel = computed(() =>
  props.setup && firstPin.value ? '再次输入 PIN' : '输入 6 位数字 PIN'
);
const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const waitSeconds = computed(() =>
  Math.max(0, Math.ceil(((aiPinLock.value?.retryAt || 0) - now.value) / 1000))
);

const entryDisabled = computed(
  () => busy.value || props.saving || (!props.setup && waitSeconds.value > 0)
);
const instruction = computed(() => {
  if (props.saving) {
    return '正在加密保存…';
  }
  if (busy.value) {
    return '正在解锁…';
  }
  if (!props.setup && waitSeconds.value) {
    return `${waitSeconds.value} 秒后重试`;
  }
  return pinLabel.value;
});

watch(
  [pinInput, entryDisabled],
  ([input, disabled]) => {
    if (!disabled) {
      input?.focus({ preventScroll: true });
    }
  },
  { flush: 'post' }
);

watch(
  visible,
  (open, _previous, onCleanup) => {
    pin.value = '';
    firstPin.value = '';
    error.value = '';
    clearing.value = false;
    if (open && !props.setup) {
      now.value = Date.now();
      const timer = setInterval(() => {
        now.value = Date.now();
      }, 250);
      onCleanup(() => clearInterval(timer));
    }
  },
  {
    immediate: true
  }
);

onMounted(async () => {
  if (!props.setup) {
    try {
      await refreshAiPinLock();
    } catch {
      notify('无法读取本地 AI 凭证', 'error');
    }
  }
});

function filterPin(value) {
  return value.replace(/[^0-9]/g, '').slice(0, 6);
}

function setPin(value) {
  if (entryDisabled.value) {
    return;
  }
  pin.value = filterPin(value);
  error.value = '';
  if (pin.value.length === 6) {
    submit();
  }
}

function onPinInput(event) {
  setPin(event.target.value);
  event.target.value = pin.value;
}

function restartSetup() {
  firstPin.value = '';
  pin.value = '';
  error.value = '';
  pinInput.value?.focus({ preventScroll: true });
}

async function submit() {
  if (!/^[0-9]{6}$/.test(pin.value) || entryDisabled.value) {
    return;
  }
  if (props.setup) {
    const entered = pin.value;
    pin.value = '';
    if (!firstPin.value) {
      firstPin.value = entered;
      return;
    }
    if (entered !== firstPin.value) {
      error.value = 'PIN 不一致，请再输入一次';
      return;
    }
    firstPin.value = '';
    emit('save', entered);
    return;
  }
  if (!aiPinLock.value) {
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await unlockAiPinCredential(pin.value, aiPinLock.value.revision);
  } catch (issue) {
    const revision = aiPinLock.value?.revision;
    await refreshAiPinLock().catch(() => {});
    if (aiPinLock.value?.revision === revision) {
      error.value = issue.message;
    }
  } finally {
    busy.value = false;
    pin.value = '';
    now.value = Date.now();
  }
}

function startClear() {
  pin.value = '';
  error.value = '';
  clearing.value = true;
}

async function clear() {
  if (busy.value || !aiPinLock.value) {
    return;
  }
  busy.value = true;
  try {
    await clearAiPinCredential(aiPinLock.value.revision);
    notify('已清空此浏览器保存的 AI Key', 'success');
  } catch (issue) {
    await refreshAiPinLock().catch(() => {});
    error.value = issue.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <MModal
    :open="visible"
    :title="setup ? '设置 AI Key 加密 PIN' : '解锁 AI Key'"
    :z-index="1100"
    :show-close="setup && !saving"
    hide-footer
    @close="setup && !saving && emit('close')"
  >
    <form
      v-if="visible"
      class="pin-form"
      @submit.prevent="submit"
    >
      <div
        v-if="!clearing"
        class="pin-entry"
      >
        <p
          class="pin-instruction"
          aria-live="polite"
        >
          {{ instruction }}
        </p>
        <p
          v-if="setup"
          class="pin-hint"
        >
          下次打开网站时，用此 PIN 解锁 API Key。
        </p>
        <div class="pin-digits">
          <input
            ref="pinInput"
            :value="pin"
            :aria-label="pinLabel"
            type="password"
            inputmode="none"
            autocomplete="off"
            maxlength="6"
            :disabled="entryDisabled"
            @input="onPinInput"
          />
          <span
            v-for="position in 6"
            :key="position"
            class="pin-dot"
            :class="{
              'is-filled': position <= pin.length
            }"
            aria-hidden="true"
          ></span>
        </div>
        <p
          class="pin-error pin-entry-error"
          role="alert"
        >
          {{ error }}
        </p>
        <div
          class="pin-keypad"
          role="group"
          aria-label="PIN 数字键盘"
        >
          <MButton
            v-for="digit in keypadDigits"
            :key="digit"
            class="pin-key"
            :class="{
              'pin-key-zero': digit === '0'
            }"
            :disabled="entryDisabled"
            @click="setPin(pin + digit)"
            >{{ digit }}</MButton
          >
          <MButton
            v-if="setup && firstPin"
            class="pin-key-restart"
            variant="ghost"
            @click="restartSetup"
            >重设</MButton
          >
          <MButton
            class="pin-key-delete"
            variant="ghost"
            aria-label="删除最后一位"
            :disabled="!pin || entryDisabled"
            @click="setPin(pin.slice(0, -1))"
            >删除</MButton
          >
        </div>
        <button
          v-if="!setup"
          type="button"
          class="pin-clear"
          :disabled="busy"
          @click="startClear"
        >
          清空 Key
        </button>
      </div>
      <template v-else>
        <p>清空后需要重新输入 API Key。服务商颁发的 Key 仍可使用。</p>
        <p
          v-if="error"
          class="pin-error"
          role="alert"
        >
          {{ error }}
        </p>
        <div class="pin-actions">
          <MButton
            variant="ghost"
            :disabled="busy"
            @click="clearing = false"
            >返回</MButton
          >
          <MButton
            variant="danger"
            :disabled="busy"
            @click="clear"
            >确认清空</MButton
          >
        </div>
      </template>
    </form>
  </MModal>
</template>

<style scoped>
.pin-form {
  display: grid;
  gap: 10px;
}
.pin-form p {
  margin: 0;
  color: var(--text-secondary);
}
.pin-form .pin-error {
  color: var(--tag-red);
}
.pin-entry {
  display: grid;
  justify-items: center;
  gap: 12px;
  text-align: center;
}
.pin-entry .pin-instruction {
  color: var(--text-primary);
}
.pin-hint {
  font-size: var(--font-size-smaller);
}
.pin-digits {
  position: relative;
  display: flex;
  gap: 14px;
  padding: 10px;
  border-radius: var(--radius);
}
.pin-digits:focus-within {
  outline: 1px solid var(--accent-primary);
}
.pin-digits input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
}
.pin-dot {
  width: 12px;
  height: 12px;
  border: 1px solid var(--text-muted);
  border-radius: 50%;
}
.pin-dot.is-filled {
  border-color: var(--accent-primary);
  background: var(--accent-primary);
}
.pin-entry-error {
  min-height: 1.5em;
  font-size: var(--font-size-smaller);
}
.pin-keypad {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  width: min(100%, 264px);
}
.pin-keypad > .m-button {
  min-height: 44px;
}
.pin-key.m-button {
  font-size: var(--font-size-largest);
  font-variant-numeric: tabular-nums;
}
.pin-key-zero {
  grid-area: 4 / 2;
}
.pin-key-restart {
  grid-area: 4 / 1;
}
.pin-key-delete {
  grid-area: 4 / 3;
}
.pin-clear {
  min-height: 32px;
  padding-inline: 8px;
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
}
.pin-clear:hover:not(:disabled) {
  color: var(--text-secondary);
  text-decoration: underline;
}
.pin-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
