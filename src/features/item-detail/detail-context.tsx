import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Item } from '@/types';

interface DetailContextValue {
  item: Item | null;
  isOpen: boolean;
  openDetail: (item: Item) => void;
  closeDetail: () => void;
}

const DetailContext = createContext<DetailContextValue | null>(null);

export function DetailProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openDetail = useCallback((next: Item) => {
    setItem(next);
    setIsOpen(true);
  }, []);

  const closeDetail = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo(
    () => ({ item, isOpen, openDetail, closeDetail }),
    [item, isOpen, openDetail, closeDetail],
  );

  return <DetailContext.Provider value={value}>{children}</DetailContext.Provider>;
}

export function useDetail(): DetailContextValue {
  const context = useContext(DetailContext);
  if (!context) throw new Error('useDetail must be used inside <DetailProvider>');
  return context;
}
