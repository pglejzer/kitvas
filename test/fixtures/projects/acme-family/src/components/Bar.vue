<script lang="ts">
import BarAction from './Action.vue';
import BarMark from './BarMark.vue';

export default {
  name: 'AcmeBar',
  components: { BarAction, BarMark },
  props: {
    title: { type: String, required: true },
    action: { type: String, required: true },
  },
};
</script>

<template>
  <div class="bar">
    <BarMark />
    <span class="title">{{ title }}</span>
    <BarAction>{{ action }}</BarAction>
  </div>
</template>

<style lang="scss" scoped>
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 16px;
  background: #ffffff;
  border-bottom: 1px solid #c3cde0;
  font-family: Arial, Helvetica, sans-serif;
  color: #1a2233;

  .title {
    font-size: 16px;
    font-weight: 700;
  }

  > .action {
    margin-left: auto;
    background: #e8eefb;
  }
}
</style>
