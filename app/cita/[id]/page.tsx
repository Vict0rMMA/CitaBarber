'use client';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Brand } from '@/components/Brand';
import { api } from '@/lib/api';

type Info = { clientName: string; clientPhone: string; when: string; past: boolean; status: 'pending' | 'confirmed' | 'cancelled' };
type Done = { ok: boolean; title: string; text: string } | null;

function Action() {
  const { id } = useParams<{ id: string }>();
  const q = useSearchParams();
  const action = q.get('a') === 'cancel' ? 'cancel' : 'confirm';
  const k = q.get('k') ?? '';
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done>(null);

  useEffect(() => {
    api<Info>(`/api/appointments/${id}/act?a=${action}&k=${encodeURIComponent(k)}`)
      .then(setInfo)
      .catch((e) => setError(e.message));
  }, [id, action, k]);

  async function run() {
    setBusy(true);
    try {
      await api(`/api/appointments/${id}/act`, { method: 'POST', body: JSON.stringify({ action, k, reason }) });
      setDone(
        action === 'confirm'
          ? { ok: true, title: '¡Cita confirmada!', text: 'Le avisamos al cliente. Ya queda en tu agenda.' }
          : { ok: true, title: 'Cita cancelada', text: 'El turno quedó libre otra vez y le avisamos al cliente.' },
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const state = info?.status === 'cancelled' ? 'Esta cita ya fue cancelada.' : info?.past ? 'Esta cita ya pasó.' : info?.status === 'confirmed' && action === 'confirm' ? 'Esta cita ya estaba confirmada.' : '';

  return (
    <main className="wrap center">
      <section className="card auth">
        {done ? (
          <>
            <h1>{done.title}</h1>
            <p className="muted">{done.text}</p>
            <a className="btn block" style={{ display: 'grid', placeItems: 'center' }} href="/barbero">Abrir mi panel</a>
          </>
        ) : error ? (
          <>
            <h1>No se pudo</h1>
            <p className="notice err" style={{ cursor: 'default' }}><span className="notice-body"><strong>Ups</strong><p>{error}</p></span></p>
            <a className="btn ghost block" style={{ display: 'grid', placeItems: 'center' }} href="/barbero">Ir a mi panel</a>
          </>
        ) : !info ? (
          <p className="muted">Cargando…</p>
        ) : (
          <>
            <p className="eyebrow">{action === 'confirm' ? 'Confirmar cita' : 'Cancelar cita'}</p>
            <h1>{info.clientName}</h1>
            <div>
              <div className="row"><span className="grow muted">Cuándo</span><strong>{info.when}</strong></div>
              <div className="row"><span className="grow muted">Celular</span><strong>{info.clientPhone}</strong></div>
            </div>
            {state ? (
              <p className="muted">{state}</p>
            ) : action === 'confirm' ? (
              <button className="btn block" disabled={busy} onClick={run}>{busy ? 'Confirmando…' : 'Confirmar cita'}</button>
            ) : (
              <>
                <input placeholder="Motivo de la cancelación" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
                <button className="btn danger block" disabled={busy || reason.trim().length < 3} onClick={run}>{busy ? 'Cancelando…' : 'Cancelar cita'}</button>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <>
      <nav className="nav"><Brand /></nav>
      <Suspense fallback={null}><Action /></Suspense>
    </>
  );
}
