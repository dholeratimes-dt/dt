const options = {
    autoConfig: true,
    debug: false,
  };
  
  export const initFacebookPixel = (pixelId) => {
    if (typeof window !== 'undefined') {
      import('react-facebook-pixel').then((ReactPixel) => {
        ReactPixel.default.init(pixelId, {}, options);
      });
    }
  };
  
  export const trackPageView = () => {
    // GTM owns pixel initialization. Use its SDK directly rather than fetching
    // a second wrapper during hydration just to call the same global function.
    if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }
  };
  
  export const trackEvent = (event, data = {}) => {
    if (typeof window !== 'undefined') {
      import('react-facebook-pixel').then((ReactPixel) => {
        ReactPixel.default.track(event, data);
      });
    }
  };
