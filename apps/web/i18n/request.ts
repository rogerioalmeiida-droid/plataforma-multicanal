import { getRequestConfig } from 'next-intl/server';

/**
 * PT-BR é o único idioma por enquanto. Para adicionar outro, crie messages/<locale>.json
 * e escolha o locale aqui (cookie de preferência ou Accept-Language).
 */
export default getRequestConfig(async () => {
  const locale = 'pt-BR';
  return {
    locale,
    timeZone: 'America/Sao_Paulo',
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
