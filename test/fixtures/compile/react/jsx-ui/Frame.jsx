import PropTypes from 'prop-types';
import { forwardRef } from 'react';

/** A framed area. */
export const Frame = forwardRef(function Frame({ level = 1, children }, ref) {
  return (
    <section ref={ref} data-level={level}>
      {children}
    </section>
  );
});

Frame.propTypes = {
  level: PropTypes.number,
};
