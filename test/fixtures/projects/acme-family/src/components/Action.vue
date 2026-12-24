<script lang="ts">
import CheckIcon from 'acme-icons/Check.vue';

export default {
  name: 'AcmeAction',
  components: { CheckIcon },
};
</script>

<template>
  <button class="action" type="button"><CheckIcon /> <slot /></button>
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
