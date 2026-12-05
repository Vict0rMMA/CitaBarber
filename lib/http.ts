import { NextResponse } from 'next/server';

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (error: string, status = 400) => json({ error }, status);
export const readJson = (req: Request) => req.json().catch(() => null) as Promise<Record<string, unknown> | null>;

export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    return fail('Error del servidor', 500);
  }
}
