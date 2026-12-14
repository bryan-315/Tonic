import { createContext, useContext, useState, useCallback } from 'react';

const SidebarContext = createContext();

export const SidebarProvider = ({ children }) => {
    const [isOpen, setIsOpen] = useState(false);

    // close() is wrapped in useCallback so it stays the same function on every render.
    // The Sidebar uses it inside a useEffect; if it were a new function each time,
    // that effect would run again on every render instead of only on page changes.
    const close = useCallback(() => setIsOpen(false), []);

    return (
        <SidebarContext.Provider value={{ isOpen, toggle: () => setIsOpen(open => !open), close }}>
            {children}
        </SidebarContext.Provider>
    )
}

export const useSidebar = () => useContext(SidebarContext);
