// TypeScript ambient declarations for Supabase Edge Functions (Deno runtime)
// when edited in a standard Node/VS Code TypeScript workspace.

declare namespace Deno {
  export const env: {
    get(key: string): string | undefined;
  };
  export function serve(
    handler: (req: Request) => Response | Promise<Response>
  ): void;
}

declare module 'https://esm.sh/@supabase/supabase-js@2' {
  export * from '../../node_modules/@supabase/supabase-js';
}
