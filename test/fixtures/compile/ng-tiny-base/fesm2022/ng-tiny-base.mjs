import * as i0 from '@angular/core';
import { inject, ViewContainerRef, booleanAttribute, numberAttribute } from '@angular/core';

class TinyBase {
  elevation = 1;
  outlined = false;
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyBase,
    isStandalone: true,
    inputs: {
      elevation: ["elevation", "elevation", numberAttribute],
      outlined: ["outlined", "outlined", booleanAttribute]
    },
    ngImport: i0
  });
}

class TinyCellHost {
  _viewContainer = inject(ViewContainerRef);
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyCellHost,
    isStandalone: true,
    selector: "[tinyCellHost]",
    ngImport: i0
  });
}

export { TinyBase, TinyCellHost };
