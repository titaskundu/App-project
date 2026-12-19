import Storage from 'expo-sqlite/kv-store';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '@/features/economy/rules';

const KEY = 'mms-panda-hello';

/**
 * The panda waves the first time Home shows each day: returns that day's key from then on (null if
 * it already waved today). `ready` = Home is really showing, not sending the user to setup.
 */
export function useDailyHello(ready: boolean): string | null {
  const [hello, setHello] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      const check = () => {
        const today = dayKey(Date.now());
        if (Storage.getItemSync(KEY) === today) return;
        Storage.setItemSync(KEY, today);
        setHello(today);
      };
      check();
      const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
      return () => sub.remove();
    }, [ready]),
  );
  return hello;
}
