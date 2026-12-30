import { type ReactNode } from 'react';

export interface UserWorkspaceBoundaryProps {
  userId: string;
  children: ReactNode;
}

/**
 * UserWorkspaceBoundary establishes an authoritative React isolation boundary.
 * By keying on the authenticated user.id, React's reconciliation engine
 * synchronously unmounts the previous user's entire component tree upon identity change.
 */
export function UserWorkspaceBoundary({ userId, children }: UserWorkspaceBoundaryProps) {
  return (
    <div key={userId} data-testid={`user-workspace-${userId}`} className="w-full h-full">
      {children}
    </div>
  );
}
