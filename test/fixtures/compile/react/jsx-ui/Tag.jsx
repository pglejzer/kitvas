import PropTypes from 'prop-types';

/** A short tag of text. */
export function Tag({ size, tone = 'warm', onPick, kind }) {
  return (
    <span data-size={size} data-tone={tone} data-kind={kind} onClick={onPick}>
      {tone}
    </span>
  );
}

Tag.propTypes = {
  /** The size. */
  size: PropTypes.oneOf(['s', 'm']).isRequired,
  onPick: PropTypes.func,
  kind: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};
