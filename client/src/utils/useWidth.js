import { useState, useLayoutEffect, useRef } from 'react';

// How wide an element is on the screen right now, in pixels.
//   const [boxRef, width] = useWidth();
//   <div ref={boxRef}> ... </div>
//
// The graphs need it: they place every bar themselves, so they must know how much room there is.
// width is 0 for the very first draw (the element isn't on the page yet).
const useWidth = () => {
    const ref = useRef(null);
    const [width, setWidth] = useState(0);

    // useLayoutEffect is useEffect, but BEFORE the screen is painted: the graph appears
    // at the right size at once, with no flash of an empty box.
    useLayoutEffect(() => {
        const element = ref.current;
        const measure = () => setWidth(element.clientWidth);
        measure();
        // ResizeObserver: the browser calls measure() whenever the element changes size
        // (the phone is turned, the side menu opens...)
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return [ref, width];
};

export default useWidth;
