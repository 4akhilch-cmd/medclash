// Keeps one broken or unloaded part from blanking the whole page. The rest of the page stays usable.
import { Component, Suspense, type ReactNode } from 'react';

const TEXT = {
  en: { part: 'This part did not load. Check your connection, then reload.', button: 'Reload' },
  hi: { part: 'यह हिस्सा नहीं खुला। इंटरनेट देखें, फिर दोबारा लोड करें।', button: 'दोबारा लोड करें' },
  te: { part: 'ఈ భాగం తెరుచుకోలేదు. ఇంటర్నెట్ చూసి, మళ్లీ లోడ్ చేయండి.', button: 'మళ్లీ లోడ్ చేయండి' },
};

function textForPage(): (typeof TEXT)['en'] {
  const lang = document.documentElement.lang.slice(0, 2);
  return lang === 'hi' || lang === 'te' ? TEXT[lang] : TEXT.en;
}

export class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const text = textForPage();
    return (
      <div className="mc-crash" role="alert" data-testid="crash-guard">
        <p>{text.part}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          {text.button}
        </button>
      </div>
    );
  }
}

/** Suspense for a part that is fetched when needed: it may still be loading, or the connection may be gone. */
export function SafeSuspense({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <CrashGuard>
      <Suspense fallback={fallback}>{children}</Suspense>
    </CrashGuard>
  );
}
