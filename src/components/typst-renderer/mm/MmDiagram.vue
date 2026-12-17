<script setup>
import { computed, shallowRef, useTemplateRef, watchPostEffect } from 'vue';

const props = defineProps({
  diagram: {
    type: Object,
    required: true
  }
});

const svg = useTemplateRef('svg');
const measured = shallowRef(null);
const bounds = computed(
  () =>
    measured.value || {
      x: 0,
      y: 0,
      width: props.diagram.width,
      height: props.diagram.height
    }
);

watchPostEffect((onCleanup) => {
  const diagram = props.diagram;
  const labels = svg.value?.querySelectorAll('.mm-diagram-label > span');
  const positions = diagram.items.filter((item) => item.type === 'text');
  if (!labels?.length) {
    measured.value = null;
    return;
  }
  const measure = () => {
    let left = 0;
    let top = 0;
    let right = diagram.width;
    let bottom = diagram.height;
    labels.forEach((label, index) => {
      const { x, y } = positions[index];
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + label.offsetWidth);
      bottom = Math.max(bottom, y + label.offsetHeight);
    });
    measured.value = {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top
    };
  };
  measure();
  const observer = new ResizeObserver(measure);
  labels.forEach((label) => observer.observe(label));
  onCleanup(() => observer.disconnect());
});
</script>

<template>
  <span
    class="mm-diagram"
    :style="{
      width: `${bounds.width}pt`
    }"
  >
    <svg
      ref="svg"
      :width="bounds.width"
      :height="bounds.height"
      :viewBox="`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`"
      :role="diagram.alt ? 'img' : undefined"
      :aria-label="diagram.alt || undefined"
    >
      <g
        v-for="(item, index) in diagram.items"
        :key="index"
        :transform="`translate(${item.x} ${item.y})`"
      >
        <foreignObject
          v-if="item.type === 'text'"
          width="1"
          height="1"
          class="mm-diagram-label"
        >
          <span
            :style="{
              fontSize: `${item.size}px`,
              color: item.color
            }"
          >
            <slot
              name="label"
              :nodes="item.children"
            />
          </span>
        </foreignObject>
        <component
          :is="item.type"
          v-else
          v-bind="item.attrs"
        />
      </g>
    </svg>
  </span>
</template>

<style scoped>
.mm-diagram {
  display: inline-block;
  max-width: 100%;
  vertical-align: bottom;
}

.mm-diagram > svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.mm-diagram-label {
  overflow: visible;
}

.mm-diagram-label > span {
  display: block;
  width: max-content;
  line-height: normal;
  text-align: left;
  white-space: nowrap;
}

.mm-diagram-label :deep(.typst-math) {
  font-size: 1em;
}
</style>
