// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SessionProvider } from './app/session';
import { ToastProvider } from './app/toast';

/**
 * Tests de interfaz: la app entera en modo demo, como la usa una persona (botones y textos
 * visibles, sin mirar el estado interno). IndexedDB es fake-indexeddb y sin red.
 */

beforeAll(() => {
  // jsdom no implementa <dialog>.showModal().
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  window.scrollTo = () => undefined;
});

beforeEach(() => {
  // Sin red: los precios no se descargan y se usan los de la última operación.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('sin red'))),
  );
  history.replaceState(null, '', '/');
  sessionStorage.clear();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openDemo() {
  const user = userEvent.setup();
  render(
    <SessionProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SessionProvider>,
  );
  await user.click(await screen.findByRole('button', { name: 'Probar la demo' }));
  await screen.findByText(/Gastado en/, {}, { timeout: 5000 });
  return user;
}

describe('App (modo demo)', () => {
  it('muestra el resumen del mes con ingresos, ahorro y lo que puedes gastar', async () => {
    await openDemo();
    expect(await screen.findByText(/Ingresos 2\.150,00 €/)).toBeTruthy();
    expect(await screen.findByText(/Puedes gastar|Te has comido/)).toBeTruthy();
  });

  it('apunta un gasto en tres pasos: importe, categoría y guardar', async () => {
    const user = await openDemo();
    await user.click(screen.getByRole('button', { name: 'Añadir gasto' }));
    await user.type(await screen.findByLabelText(/Importe/), '12,34');
    await user.click(screen.getByRole('button', { name: /Cafés/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(/Gasto guardado/)).toBeTruthy();
    expect(await screen.findAllByText('12,34 €')).not.toHaveLength(0);
  });

  it('busca gastos en todos los meses', async () => {
    const user = await openDemo();
    await user.type(screen.getByLabelText('Buscar gastos'), 'mercadona');
    expect(await screen.findByText(/\d+ resultados/)).toBeTruthy();
    await user.clear(screen.getByLabelText('Buscar gastos'));
    await user.type(screen.getByLabelText('Buscar gastos'), 'zzzz');
    expect(await screen.findByText(/Ningún gasto coincide/)).toBeTruthy();
  });

  it('enseña la cartera de inversiones y el detalle de un fondo', async () => {
    const user = await openDemo();
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    await user.click(within(nav).getByRole('link', { name: 'Inversiones' }));
    expect(await screen.findByText('Valor de tu cartera')).toBeTruthy();
    expect(screen.getByText(/Proyección/)).toBeTruthy();
    await user.click(await screen.findByText('WisdomTree Physical Bitcoin'));
    expect(await screen.findByText('GB00BJYDH287')).toBeTruthy();
    expect(screen.getAllByText(/Compra ·/).length).toBe(18);
  });

  it('el botón + de Recurrentes abre el formulario sin bajar por la lista', async () => {
    const user = await openDemo();
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    await user.click(within(nav).getByRole('link', { name: 'Recurrentes' }));
    expect(await screen.findByText(/Pagas .* al año/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Añadir recurrente' }));
    expect(await screen.findByRole('heading', { name: 'Nuevo recurrente' })).toBeTruthy();
  });
});
