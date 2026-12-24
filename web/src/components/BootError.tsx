// Boot-failure screen shown when the Relate WASM engine cannot start.
import { WarningCircle } from '@phosphor-icons/react';

export function BootError({ message }: { message: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-card boot-error" role="alert">
        <WarningCircle size={36} weight="duotone" aria-hidden="true" />
        <h1>MedClash could not start</h1>
        <p>The medicine checker runs inside your browser. Please reload the page, or try a current version of Chrome, Edge, Firefox or Safari.</p>
        <pre>{message}</pre>
      </div>
    </div>
  );
}
