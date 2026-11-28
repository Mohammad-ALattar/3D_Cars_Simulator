import { commonCopy } from '@/content/copy';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 p-6 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold">{commonCopy.notFoundTitle}</h1>
      <p className="text-muted-foreground">{commonCopy.notFoundBody}</p>
    </main>
  );
}
