import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface FiltersSheetContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setOpen: (open: boolean) => void;
}

const FiltersSheetContext = createContext<FiltersSheetContextValue | null>(null);

export function FiltersSheetProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ isOpen, open, close, setOpen: setIsOpen }), [isOpen, open, close]);
  return <FiltersSheetContext.Provider value={value}>{children}</FiltersSheetContext.Provider>;
}

export function useFiltersSheet(): FiltersSheetContextValue {
  const context = useContext(FiltersSheetContext);
  if (!context) throw new Error('useFiltersSheet must be used inside <FiltersSheetProvider>');
  return context;
}
