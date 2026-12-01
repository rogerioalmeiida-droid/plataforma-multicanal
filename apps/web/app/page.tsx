import { FieldType } from '@app/types';

export default function Home() {
  return (
    <main style={{ padding: 32, maxWidth: 720 }}>
      <h1>Plataforma de E-mail Marketing e Automação Multicanal</h1>
      <p>Estrutura inicial. O painel (design system, onboarding de SMTP/DNS e cadastros) entra nos sprints 1 e 2.</p>
      <p>Tipos de campo dinâmico suportados: {FieldType.options.join(', ')}.</p>
    </main>
  );
}
