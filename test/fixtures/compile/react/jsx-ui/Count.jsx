import { memo } from 'react';

/** A counted value. */
export const Count = memo(function Count({ value, children }) {
  return (
    <output>
      {children}
      {value}
    </output>
  );
});
