import { useCallback, useEffect, useRef, useState } from 'react';
import { errMsg } from '../services/api.js';

/** Loads data from an async function; returns { data, loading, error, reload, setData }. */
export default function useFetch(fn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const alive = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fnRef.current();
      if (alive.current) setData(result);
    } catch (err) {
      if (alive.current) setError(errMsg(err));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload: load, setData };
}
