import React from 'react';
import { V3App as V3_1App } from './v3_1/V3App';
import { V3_2App } from './v3_2/V3_2App';
import { V3_3App } from './v3_3/V3_3App';
import { V3_4App } from './v3_4/V3_4App';

export type V3Iteration = 'v3.1' | 'v3.2' | 'v3.3' | 'v3.4';

export interface V3AppProps {
  iteration?: V3Iteration;
}

// Active V3 entry point: defaults to v3.4 (The Ascent), preserves rollback to v3.3, v3.2, and v3.1
export const V3App: React.FC<V3AppProps> = ({ iteration = 'v3.4' }) => {
  if (iteration === 'v3.1') {
    return <V3_1App />;
  }
  if (iteration === 'v3.2') {
    return <V3_2App />;
  }
  if (iteration === 'v3.3') {
    return <V3_3App />;
  }
  return <V3_4App />;
};

export default V3App;
