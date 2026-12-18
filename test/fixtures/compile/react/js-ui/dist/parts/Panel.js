"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var _react = _interopRequireDefault(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** A panel that opens. */
class Panel extends _react.default.Component {
  render() {
    return /*#__PURE__*/_react.default.createElement("section", {
      hidden: !this.props.open
    }, this.props.title);
  }
}
Panel.propTypes = {
  open: _propTypes.default.bool
};
var _default = exports.default = Panel;
