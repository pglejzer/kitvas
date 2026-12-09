<script lang="ts">
// Two root elements: a heading and its note.
export default {
  name: 'AcmePair',
  props: {
    heading: { type: String, required: true },
    note: { type: String, required: true },
  },
};
</script>

<template>
  <h3 class="heading">{{ heading }}</h3>
  <p class="note">{{ note }}</p>
</template>

<style lang="scss" scoped>
.heading {
  margin: 0 0 4px;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 18px;
  line-height: 24px;
  color: #1a2233;
}

.note {
  margin: 0;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 14px;
  line-height: 20px;
  color: #4a5670;
}
</style>
