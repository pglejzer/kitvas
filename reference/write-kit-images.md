# Rules for writing a kit: references, images and Figma

Read by the `tailor` agent beside `write-kit.md`.

## References

- W23: Every example gets a `reference` (in a `code` kit only when a scan crop or a cut shows it; its `original` is the comparison, W51), a kit path to an image: a scan crop (`source/web/1-1280/crops/button-0.png`), a cut from `kit crop` (`source/refs/Button.1.png`) or a file under `source/images/`. Pick the crop that shows the same variant as the example.
- W24: Mobile examples use the narrow scan (`source/web/1-390/crops/...`). Use it only for an example that is written for a narrow screen. The path says which width `look` uses.
- W25: Write the example so it looks like its reference at the reference's size: same text, same variant, same width when the reference is wide. A rendering far from its reference is a finding.
- W26: A component with no reference in any source (no candidate, no crop) keeps its examples without one. Say which in the report: `look` lists them.
- W27: A reference must exist. Never write a path you did not see in a listing.

## Images and Figma

- W28: Images: you read the files under `source/images/`. To cut components out of them, write `source/images/boxes.json`: `[{ "image": "source/images/home.png", "box": [x, y, width, height], "scale": 1, "name": "Button.1" }]`. Pixels are the image's own. Names are unique across the kit. The skill runs `kit crop`, which writes `source/refs/<name>.png`.
- W29: Figma: read `source/figma/metadata.xml` for names, variants and structure, `variables.json` for tokens and `sheet-<n>.png` for the look. The skill wrote `source/figma/boxes.json`; use its `name` values as reference paths: `source/refs/<name>.png`. When a font weight in those files disagrees with the weight in the text style's name (`Semibold`, `Bold`), the name wins.
- W30: Never download or copy fonts, images or logos from any source. A logo or an icon you cannot draw with CSS goes to `gaps` with `unsupported`.
