import type { Metadata, Route } from 'next';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { safeRedirectPath } from '@/config/auth';
import { authMessages } from '@/i18n/messages/auth';
import { getMessages } from '@/i18n/server';
import { getSession, isSuperAdmin } from '@/lib/guards';

import { LoginForm } from './login-form';

export async function generateMetadata(): Promise<Metadata> {
  const authCopy = await getMessages(authMessages);
  return { title: authCopy.loginTitle };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const authCopy = await getMessages(authMessages);
  const { next } = await searchParams;
  const session = await getSession();
  const fallback = isSuperAdmin(session) ? '/admin' : '/dashboard';
  const nextPath = safeRedirectPath(typeof next === 'string' ? next : null, fallback);
  if (session) redirect(nextPath as Route);

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{authCopy.loginTitle}</h1>
          </CardTitle>
          <CardDescription>{authCopy.loginSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm nextPath={typeof next === 'string' ? nextPath : null} />
          <p className="mt-4 text-center text-xs text-muted-foreground">{authCopy.inviteOnly}</p>
        </CardContent>
      </Card>
    </main>
  );
}
