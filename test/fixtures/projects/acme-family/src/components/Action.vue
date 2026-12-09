<script lang="ts">
export default {
  name: 'AcmeAction',
};
</script>

<template>
  <button class="action" type="button"><slot /></button>
</template>

<style lang="scss" scoped>
.action {
  padding: 6px 12px;
  border: 0;
  border-radius: 6px;
  background: #1f5fd0;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 14px;
  line-height: 20px;
  color: #ffffff;
}
</style>
