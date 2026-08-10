import { useRef } from 'react';
import useScrollProgress from '../hooks/useScrollProgress';

export default function ScrollProgress() {
  const ref = useRef(null);
  useScrollProgress(ref);

  return <div className="scroll-progress" ref={ref}></div>;
}
