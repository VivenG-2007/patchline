import type { ComponentType } from 'react';

export interface CrystalizedBallProps {
  theme?: 'dark' | 'light';
  paused?: boolean;
  interactive?: boolean;
  className?: string;
}

declare const CrystalizedBall: ComponentType<CrystalizedBallProps>;
export default CrystalizedBall;
