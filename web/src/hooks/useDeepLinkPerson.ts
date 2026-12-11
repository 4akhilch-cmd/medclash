// Deep link to a household member: `#country=in&person=Mom` opens that cabinet with its real doses.
import { useEffect, useRef } from 'react';
import type { PersonItem } from '../types';
import type { MedClashWorkerClient } from '../workerClient';

export function useDeepLinkPerson(
  db: MedClashWorkerClient | null,
  people: PersonItem[],
  selectPerson: (name: string) => void
): void {
  const doneRef = useRef(false);
  useEffect(() => {
    if (!db || doneRef.current) return;
    doneRef.current = true;
    const person = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('person');
    if (person && people.some((p) => p.name === person)) selectPerson(person);
  }, [db, people, selectPerson]);
}
