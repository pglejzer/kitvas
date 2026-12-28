import { createElementBlock, defineComponent, onMounted, openBlock, ref } from 'vue';

/** What it shows is drawn on a canvas once it is on the page: its markup says nothing of it. */
export const TinySpectrum = /*@__PURE__*/ defineComponent({
  name: 'TinySpectrum',
  setup() {
    const canvas = ref(null);
    onMounted(() => {
      const pen = canvas.value.getContext('2d');
      const shades = pen.createLinearGradient(0, 0, 160, 0);
      shades.addColorStop(0, 'red');
      shades.addColorStop(1, 'blue');
      pen.fillStyle = shades;
      pen.fillRect(0, 0, 160, 40);
    });
    return () => (
      openBlock(),
      createElementBlock(
        'canvas',
        { ref: canvas, width: 160, height: 40, style: { display: 'block' } },
        null,
        512,
      )
    );
  },
});
