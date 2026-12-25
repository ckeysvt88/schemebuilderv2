import { useEffect, useState } from 'react';
import { loadDiagrams } from './diagram.js';

// null while loading, false when the file could not be fetched.
export default function useDiagrams() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    loadDiagrams().then(value => live && setData(value), () => live && setData(false));
    return () => { live = false; };
  }, []);
  return data;
}
