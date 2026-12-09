<script lang="ts">
// The control of a field: it reads the field's name from the field that holds it.
import { inject } from 'vue';

export default {
  name: 'AcmeControl',
  setup() {
    return { field: inject('field') };
  },
};
</script>

<template>
  <input class="control" type="text" :id="field.name" :name="field.name" />
</template>

<style lang="scss" scoped>
.control {
  box-sizing: border-box;
  width: 240px;
  padding: 8px 12px;
  border: 1px solid #c3cde0;
  border-radius: 6px;
  background: #ffffff;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 14px;
  line-height: 20px;
  color: #1a2233;
}
</style>
