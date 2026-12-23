import React, { createContext, useContext } from 'react';
import { useDisclosure } from '@chakra-ui/react';

const MobileNavContext = createContext(null);

export function MobileNavProvider({ children }) {
  const existing = useContext(MobileNavContext);
  const disclosure = useDisclosure();

  if (existing) {
    return children;
  }

  return (
    <MobileNavContext.Provider value={disclosure}>
      {children}
    </MobileNavContext.Provider>
  );
}

export function useMobileNav() {
  return useContext(MobileNavContext);
}
