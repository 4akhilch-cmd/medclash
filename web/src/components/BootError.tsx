// Boot-failure screen shown when the Relate WASM engine cannot start.
import { AlertCircle } from 'lucide-react';

export function BootError({ message }: { message: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-card boot-error" role="alert">
        <AlertCircle size={32} aria-hidden="true" />
        <h1>Could not start Relate WASM</h1>
        <p>MedClash runs an in-browser Relate graph database. Please reload or check console logs.</p>
        <pre>{message}</pre>
      </div>
    </div>
  );
}
