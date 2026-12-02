import * as i0 from '@angular/core';
import { InjectionToken, inject, ElementRef, ViewContainerRef, signal, booleanAttribute } from '@angular/core';
import { TinyBase, TinyCellHost } from 'ng-tiny-base';

const TINY_GROUP = new InjectionToken('tiny-group');
const TINY_IDS = new InjectionToken('tiny-ids');
const TINY_STEP = 4;

class TinyGroupItem {
  _group = inject(TINY_GROUP, {
    optional: true
  });
  _inert;
  constructor() {
    const group = inject(TINY_GROUP, {
      optional: true
    });
    this._inert = group?.inert ?? false;
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyGroupItem,
    isStandalone: true,
    selector: "tiny-group-item",
    host: {
      properties: {
        "class.tiny-group-item-inert": "_inert",
        "class.tiny-group-item-grouped": "!!_group"
      },
      classAttribute: "tiny-group-item"
    },
    ngImport: i0,
    template: "<ng-content></ng-content>",
    isInline: true,
    styles: [".tiny-group-item {\n  display: flex;\n}\n.tiny-group-item-inert {\n  opacity: 0.5;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyLink {
  _isAnchor;
  constructor() {
    const element = inject(ElementRef).nativeElement;
    this._isAnchor = element.tagName === 'A';
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "17.0.0",
    version: "22.3.0",
    type: TinyLink,
    isStandalone: true,
    selector: "a[tiny-link], button[tiny-link]",
    host: {
      properties: {
        "class.tiny-link-anchor": "_isAnchor"
      },
      classAttribute: "tiny-link"
    },
    ngImport: i0,
    template: "<span class=\"tiny-link-label\"><ng-content></ng-content></span>",
    styles: [".tiny-link {\n  color: blue;\n}\n.tiny-link-anchor {\n  text-decoration: underline;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyRipple {
  trigger;
  centered = false;
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyRipple,
    isStandalone: true,
    selector: "[tiny-ripple], [tinyRipple]",
    inputs: {
      trigger: ["tinyRippleTrigger", "trigger"],
      centered: ["tinyRippleCentered", "centered"]
    },
    host: {
      properties: {
        "class.tiny-ripple-centered": "centered"
      },
      classAttribute: "tiny-ripple"
    },
    exportAs: ["tinyRipple"],
    ngImport: i0
  });
}

class TinyToggle {
  checked = false;
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "17.0.0",
    version: "22.3.0",
    type: TinyToggle,
    isStandalone: true,
    selector: "tiny-toggle",
    inputs: {
      checked: ["checked", "checked", booleanAttribute]
    },
    outputs: {
      checkedChange: "checkedChange"
    },
    ngImport: i0,
    template: "<button class=\"tiny-toggle-track\" type=\"button\" [attr.aria-checked]=\"checked\">\n  <span class=\"tiny-toggle-ripple\" tiny-ripple [tinyRippleTrigger]=\"null\" [tinyRippleCentered]=\"checked\"></span>\n</button>\n",
    styles: [".tiny-toggle-track {\n  width: 32px;\n  height: 16px;\n}\n"],
    dependencies: [{
      kind: "directive",
      type: TinyRipple,
      selector: "[tiny-ripple], [tinyRipple]",
      inputs: ["tinyRippleTrigger", "tinyRippleCentered"],
      exportAs: ["tinyRipple"]
    }],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyMenu {
  _open = false;
  toggle() {
    this._open = !this._open;
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyMenu,
    isStandalone: true,
    selector: "tiny-menu",
    ngImport: i0,
    template: "<div class=\"tiny-menu-panel\" [class.tiny-menu-open]=\"_open\"><ng-content></ng-content></div>",
    styles: [".tiny-menu-panel {\n  display: none;\n}\n.tiny-menu-open {\n  display: block;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyField {
  _focused = signal(false);
  _onFocus() {
    this._focused.set(true);
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "17.0.0",
    version: "22.3.0",
    type: TinyField,
    isStandalone: true,
    selector: "tiny-field",
    ngImport: i0,
    template: "<label class=\"tiny-field-label\"><ng-content></ng-content></label>\n<span class=\"tiny-field-line\" [class.tiny-field-focused]=\"_focused()\"></span>\n",
    styles: [".tiny-field-line {\n  height: 1px;\n  background-color: gray;\n}\n.tiny-field-focused {\n  background-color: blue;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyTab {
  label = '';
  _activeId;
  _body;
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyTab,
    isStandalone: true,
    selector: "tiny-tab",
    inputs: {
      label: "label"
    },
    viewQueries: [{
      propertyName: "_body",
      first: true,
      predicate: ["body"],
      descendants: true
    }],
    ngImport: i0,
    template: "<div #body class=\"tiny-tab\" [class.tiny-tab-active]=\"_activeId === label\">{{ label }}</div>",
    styles: [".tiny-tab-active {\n  font-weight: bold;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyRow {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyRow,
    isStandalone: true,
    selector: "tiny-row",
    host: {
      classAttribute: "tiny-row"
    },
    ngImport: i0,
    template: "<ng-container tinyCellHost></ng-container>",
    isInline: true,
    styles: [".tiny-row {\n  display: flex;\n}\n"],
    dependencies: [{
      kind: "directive",
      type: TinyCellHost,
      selector: "[tinyCellHost]"
    }],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyPortalOutlet {
  _viewContainer = inject(ViewContainerRef);
  portal = null;
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyPortalOutlet,
    isStandalone: true,
    selector: "[tinyPortalOutlet]",
    inputs: {
      portal: ["tinyPortalOutlet", "portal"]
    },
    exportAs: ["tinyPortalOutlet"],
    ngImport: i0
  });
}

class TinyFooterOutlet {
  _element = inject(ElementRef);
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyFooterOutlet,
    isStandalone: true,
    selector: "[tinyFooterOutlet]",
    ngImport: i0
  });
}

class TinyPanel {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyPanel,
    isStandalone: true,
    selector: "tiny-panel",
    ngImport: i0,
    template: "<div class=\"tiny-panel\">\n  <ng-template [tinyPortalOutlet]=\"null\"></ng-template>\n  <ng-container tinyFooterOutlet></ng-container>\n</div>\n",
    styles: [".tiny-panel {\n  padding: 8px;\n}\n"],
    dependencies: [{
      kind: "directive",
      type: TinyPortalOutlet,
      selector: "[tinyPortalOutlet]",
      inputs: ["tinyPortalOutlet"],
      exportAs: ["tinyPortalOutlet"]
    }, {
      kind: "directive",
      type: TinyFooterOutlet,
      selector: "[tinyFooterOutlet]"
    }],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyBar {
  _since = 0;
  _level = 0;
  _isMoving() {
    const now = Date.now();
    return now - this._since < 200;
  }
  _isWarn() {
    const level = this._level;
    return level > 0.9;
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyBar,
    isStandalone: true,
    selector: "tiny-bar",
    host: {
      classAttribute: "tiny-bar"
    },
    ngImport: i0,
    template: "<div class=\"tiny-bar-fill\" [class.tiny-bar-moving]=\"_isMoving()\" [class.tiny-bar-warn]=\"_isWarn()\"></div>",
    styles: [".tiny-bar {\n  display: block;\n  height: 4px;\n}\n.tiny-bar-moving {\n  transition: width 200ms linear;\n  animation: tiny-bar-pulse 1s infinite;\n}\n.tiny-bar-warn {\n  color: orange;\n}\n@keyframes tiny-bar-pulse {\n  from {\n    opacity: 0.5;\n  }\n  to {\n    opacity: 1;\n  }\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyInput {
  _uniqueId;
  constructor() {
    this._uniqueId = inject(TINY_IDS).next('tiny-input-');
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyInput,
    isStandalone: true,
    selector: "tiny-input",
    ngImport: i0,
    template: "<input class=\"tiny-input-control\" [id]=\"_uniqueId\">",
    styles: [".tiny-input-control {\n  border: 1px solid gray;\n  padding: 4px;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyTag {
  _dotId;
  constructor() {
    this._dotId = inject(TINY_IDS).next('tiny-tag-dot-');
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyTag,
    isStandalone: true,
    selector: "tiny-tag",
    ngImport: i0,
    template: "<span class=\"tiny-tag-dot\" [id]=\"_dotId\"></span><ng-content></ng-content>",
    styles: [".tiny-tag-dot[id] {\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinySpinner {
  _quiet() {
    const mode = this._mode;
    return mode === 'quiet';
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinySpinner,
    isStandalone: true,
    selector: "tiny-spinner",
    ngImport: i0,
    template: "<svg class=\"tiny-spinner-svg\" viewBox=\"0 0 10 10\"><circle class=\"tiny-spinner-arc\" cx=\"5\" cy=\"5\" r=\"4\" [class.tiny-quiet]=\"_quiet()\"></circle></svg>",
    styles: [".tiny-spinner-svg {\n  width: 20px;\n  height: 20px;\n}\n.tiny-quiet {\n  stroke-dasharray: 10;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyButton {
  _quiet() {
    const mode = this._mode;
    return mode === 'quiet';
  }
  _ringed() {
    const origin = this._focusOrigin;
    return origin === 'keyboard';
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyButton,
    isStandalone: true,
    selector: "button[tiny-button]",
    host: {
      properties: {
        "class.tiny-quiet": "_quiet()",
        "class.tiny-focus-ring": "_ringed()"
      },
      classAttribute: "tiny-button"
    },
    ngImport: i0,
    template: "<span class=\"tiny-button-label\"><ng-content></ng-content></span>",
    styles: [".tiny-button {\n  padding: 4px 8px;\n  border-radius: 4px;\n}\n.tiny-button-label {\n  font-weight: 500;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyIcon {
  name = '';
  _path() {
    const name = this.name;
    return name === 'close' ? 'M1 1L9 9M9 1L1 9' : 'M1 5H9';
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyIcon,
    isStandalone: true,
    selector: "tiny-icon",
    inputs: {
      name: "name"
    },
    ngImport: i0,
    template: "<svg class=\"tiny-icon-svg\" viewBox=\"0 0 10 10\"><path [attr.d]=\"_path()\"></path></svg>",
    styles: [".tiny-icon-svg {\n  width: 1em;\n  height: 1em;\n  fill: currentColor;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyCard extends TinyBase {
  title = '';
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyCard,
    isStandalone: true,
    selector: "tiny-card",
    inputs: {
      title: "title"
    },
    host: {
      properties: {
        "class.tiny-card-outlined": "outlined"
      },
      classAttribute: "tiny-card"
    },
    usesInheritance: true,
    ngImport: i0,
    template: "<h3 class=\"tiny-card-title\">{{ title }}</h3>\n<ng-content></ng-content>\n",
    styles: [".tiny-card {\n  display: block;\n}\n.tiny-card-outlined {\n  border: 1px solid gray;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyChart {
  values = [];
  _summary() {
    const total = this.values.reduce((sum, each) => sum + each, 0);
    return this.values.length + ' values, ' + total + ' in all';
  }
  _points() {
    const values = this.values;
    const most = Math.max(1, ...values);
    const step = 100 / Math.max(1, values.length - 1);
    const points = [];
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      const x = index * step;
      const y = 100 - (value / most) * 100;
      points.push([x, y]);
    }
    if (points.length === 0) {
      return '';
    }
    if (points.length === 1) {
      const only = points[0];
      return '0,' + only[1] + ' 100,' + only[1];
    }
    const rounded = points.map((point) => [Math.round(point[0] * 10) / 10, Math.round(point[1] * 10) / 10]);
    const first = rounded[0];
    const last = rounded[rounded.length - 1];
    const lowest = rounded.reduce((low, point) => Math.max(low, point[1]), 0);
    const highest = rounded.reduce((high, point) => Math.min(high, point[1]), 100);
    const middle = (lowest + highest) / 2;
    const parts = [];
    parts.push(first[0] + ',' + first[1]);
    for (let index = 1; index < rounded.length - 1; index += 1) {
      const point = rounded[index];
      const near = Math.abs(point[1] - middle) < 0.5;
      if (near) {
        parts.push(point[0] + ',' + middle);
      } else {
        parts.push(point[0] + ',' + point[1]);
      }
    }
    parts.push(last[0] + ',' + last[1]);
    const text = parts.join(' ');
    if (text.length > 2000) {
      return text.slice(0, 2000);
    }
    return text;
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyChart,
    isStandalone: true,
    selector: "tiny-chart",
    inputs: {
      values: "values"
    },
    ngImport: i0,
    template: "<svg class=\"tiny-chart-svg\" viewBox=\"0 0 100 100\"><polyline fill=\"none\" stroke=\"currentColor\" [attr.points]=\"_points()\"></polyline></svg>\n<p class=\"tiny-chart-summary\">{{ _summary() }}</p>\n",
    styles: [".tiny-chart-svg {\n  width: 100%;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyDial {
  size;
  shape;
  radius = 10;
  constructor() {
    this.shape = inject(TINY_IDS).shape || 'round';
  }
  _wake() {
    this.size = 'large';
  }
  get _big() {
    return this.radius > 5;
  }
  _tone() {
    if (this.size === 'large') {
      return 'L';
    }
    return 'S';
  }
  _inset() {
    return this.radius - TINY_STEP;
  }
  _arc() {
    return 2 * Math.PI * this.radius;
  }
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyDial,
    isStandalone: true,
    selector: "tiny-dial",
    inputs: {
      size: "size",
      shape: "shape"
    },
    ngImport: i0,
    template: "<svg class=\"tiny-dial-svg\" viewBox=\"0 0 10 10\"><circle class=\"tiny-dial-arc\" [attr.r]=\"_inset()\" [attr.stroke-dasharray]=\"_arc()\" [class.tiny-dial-big]=\"_big\"></circle></svg>",
    styles: [".tiny-dial-svg {\n  width: 20px;\n}\n.tiny-dial-big {\n  stroke-width: 2px;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class _TinyCommonStyles {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: _TinyCommonStyles,
    isStandalone: true,
    selector: "tiny-common-styles",
    ngImport: i0,
    template: '',
    isInline: true,
    styles: [".tiny-focus-ring {\n  outline: 2px solid currentColor;\n  outline-offset: 2px;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyFuture {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "23.0.0",
    version: "23.1.0",
    type: TinyFuture,
    isStandalone: true,
    selector: "tiny-future",
    ngImport: i0,
    template: "<span class=\"tiny-future\">Soon</span>",
    styles: [".tiny-future {\n  color: purple;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class TinyBroken {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: TinyBroken,
    isStandalone: true,
    selector: "tiny-broken",
    ngImport: i0,
    template: "<div class=\"tiny-broken\"></span>",
    styles: [".tiny-broken {\n  color: red;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

class _TinyHidden {
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: "14.0.0",
    version: "22.3.0",
    type: _TinyHidden,
    isStandalone: true,
    selector: "tiny-hidden",
    ngImport: i0,
    template: "<span class=\"tiny-hidden\"><ng-content></ng-content></span>",
    styles: [".tiny-hidden {\n  display: none;\n}\n"],
    encapsulation: i0.ViewEncapsulation.None
  });
}

export { TINY_GROUP, TinyBar, TinyBroken, TinyButton, TinyCard, TinyChart, TinyDial, TinyField, TinyFooterOutlet, TinyFuture, TinyGroupItem, TinyIcon, TinyInput, TinyLink, TinyMenu, TinyPanel, TinyPortalOutlet, TinyRipple, TinyRow, TinySpinner, TinyTab, TinyTag, TinyToggle, _TinyCommonStyles };
