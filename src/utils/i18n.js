import { createI18n } from 'vue-i18n';
import { messages, languages } from '@/utils/languages';
import { language as defaultLanguage } from '@/utils/config/defaults';

// Pre-register every code so `$i18n.availableLocales` lists the full set
// before each locale JSON has been fetched; empty locales fall back to English
const registered = { ...messages };
languages.forEach(({ code }) => {
  if (!registered[code]) registered[code] = {};
});

// East Slavic plurals ("one | few | many"), e.g. 1 файл, 2 файлы, 5 файлаў.
// Strings with fewer forms keep vue-i18n's default choice.
const eastSlavicPlural = (choice, choicesLength) => {
  const n = Math.abs(choice);
  if (choicesLength < 3) {
    if (choicesLength === 2) return n ? (n > 1 ? 1 : 0) : 1;
    return 0;
  }
  if (n % 10 === 1 && n % 100 !== 11) return 0;
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) return 1;
  return 2;
};

const i18n = createI18n({
  legacy: false,
  pluralRules: { be: eastSlavicPlural },
  globalInjection: true,
  locale: defaultLanguage,
  fallbackLocale: defaultLanguage,
  messages: registered,
});

export default i18n;
