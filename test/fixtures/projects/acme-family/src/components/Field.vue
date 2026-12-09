<script lang="ts">
// The field gives its control the name and the label; its script adds the class `lit` to the
// field while focus is inside it.
import { provide } from 'vue';
import FieldControl from './Control.vue';

export default {
  name: 'AcmeField',
  components: { FieldControl },
  props: {
    label: { type: String, required: true },
    name: { type: String, required: true },
  },
  setup(props) {
    provide('field', { name: props.name });
  },
  methods: {
    focusIn(event) {
      event.currentTarget.classList.add('lit');
    },
    focusOut(event) {
      event.currentTarget.classList.remove('lit');
    },
  },
};
</script>

<template>
  <div class="field" @focusin="focusIn" @focusout="focusOut">
    <label class="caption" :for="name">{{ label }}</label>
    <FieldControl />
  </div>
</template>

<style lang="scss" scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-family: Arial, Helvetica, sans-serif;
  color: #1a2233;

  &.lit {
    outline: 2px solid #1f5fd0;
  }

  .caption {
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
  }
}
</style>
