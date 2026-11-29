import { settingsCopy } from '@/content/copy';

/** Shown instead of a settings form to members whose role may not change it. */
export function OwnerOnly({ title }: { title: string }) {
  return (
    <div className="grid gap-2">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p
        role="status"
        className="rounded-lg border p-6 text-sm text-muted-foreground"
        data-testid="owner-only"
      >
        {settingsCopy.ownerOnly}
      </p>
    </div>
  );
}
