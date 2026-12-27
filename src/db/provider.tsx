// Opens the on-phone database, encrypted wherever the build supports it.
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { databaseFile } from '../lib/device';
import { carryOver } from '../lib/core/ready.ts';
import { migrate } from './schema';

type Storage = {
  /** encrypted: SQLCipher. plain: Expo Go, which cannot encrypt. memory: secure storage could not be read. */
  mode: 'encrypted' | 'plain' | 'memory';
  /** Starts the app again from its saved state, after erasing or replacing it. */
  restart: () => void;
};
const Ctx = createContext<Storage>({ mode: 'plain', restart: () => {} });
export const useStorage = () => useContext(Ctx);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [file, setFile] = useState<{ name: string; key: string | null } | null>(null);
  const [mode, setMode] = useState<Storage['mode']>('plain');
  const [run, setRun] = useState(0);
  // The guides and the Emergency button must work even if the saved data cannot be opened.
  const fallBack = useCallback(() => {
    setMode('memory');
    setFile({ name: ':memory:', key: null });
  }, []);
  useEffect(() => {
    databaseFile()
      .then((f) => {
        setMode(f.key ? 'encrypted' : 'plain');
        setFile(f);
      })
      .catch(fallBack);
  }, [fallBack]);
  const init = useCallback(
    async (db: SQLiteDatabase) => {
      // Must come before anything else touches the file. The key is hex we made ourselves.
      if (file?.key) await db.execAsync(`PRAGMA key = "x'${file.key}'"`);
      await migrate(db);
      await carryOver(db);
    },
    [file],
  );
  const restart = useCallback(() => setRun((n) => n + 1), []);
  if (!file) return null;
  return (
    <Ctx.Provider value={{ mode, restart }}>
      <SQLiteProvider key={`${file.name}:${run}`} databaseName={file.name} onInit={init} onError={fallBack}>
        {children}
      </SQLiteProvider>
    </Ctx.Provider>
  );
}
