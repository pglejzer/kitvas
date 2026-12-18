"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var _react = _interopRequireDefault(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** A small chip with a label. */
function Chip(_ref) {
  var tone = _ref.tone,
    label = _ref.label;
  return /*#__PURE__*/_react.default.createElement("span", {
    "data-tone": tone
  }, label);
}
Chip.propTypes = process.env.NODE_ENV !== "production" ? {
  tone: _propTypes.default.oneOf(["warm", "cool"]),
  label: _propTypes.default.string.isRequired
} : {};
Chip.defaultProps = {
  tone: "warm"
};
var _default = exports.default = Chip;
