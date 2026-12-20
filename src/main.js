import { createApp, ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from '../vendor/vue.esm-browser.prod.js'; // Vue 3.5.13 лежит в репозитории, без внешнего CDN
import {
  SCENARIOS, PAYMENT_STATUSES, PENDING_ITEM_LABELS,
  findScenario, stepStates, DEFAULT_SCENARIO,
} from './statuses.js';
import { formatMoney, formatQty, plural } from './format.js';

// PDF-счёт из материалов задания лежит в репозитории рядом с приложением.
// Путь относительный, чтобы работало и локально, и на GitHub Pages в подпапке.
const INVOICE_URL = 'invoice/invoice-demo.pdf';

function readScenarioFromUrl() {
  const key = new URLSearchParams(location.search).get('state');
  return findScenario(key).key;
}

// Проверка данных заявки: цена × количество = сумма строки,
// сумма строк = итог заявки. Ошибки показываем в консоли и в интерфейсе.
function validateOrder(order) {
  const problems = [];
  let sum = 0;
  for (const it of order.items) {
    if (it.status !== 'matched') continue;
    if (it.unitPriceKopecks * it.quantity !== it.lineTotalKopecks) {
      problems.push(`Позиция ${it.id}: цена × количество не равно сумме строки`);
    }
    sum += it.lineTotalKopecks;
  }
  if (sum !== order.totalKopecks) {
    problems.push(`Сумма строк (${sum}) не совпадает с итогом заявки (${order.totalKopecks})`);
  }
  const matched = order.items.filter((i) => i.status === 'matched').length;
  if (matched !== order.processedCount || order.items.length !== order.totalCount) {
    problems.push('Количество подобранных позиций не совпадает с processedCount/totalCount');
  }
  problems.forEach((p) => console.warn('[order]', p));
  return { problems, sum };
}

// Убрать экран загрузки плавно, после того как заявка отрисована.
function hideBoot() {
  const boot = document.getElementById('boot');
  if (!boot) return;
  requestAnimationFrame(() => {
    boot.classList.add('boot--hide');
    setTimeout(() => boot.remove(), 350);
  });
}

createApp({
  setup() {
    const order = ref(null);
    const loadError = ref('');
    const scenarioKey = ref(readScenarioFromUrl());
    const payerOpen = ref(false);
    const itemsOpen = ref(false); // на телефоне список товаров свёрнут, на компьютере всегда открыт

    onMounted(async () => {
      try {
        const res = await fetch('data/order.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        order.value = await res.json();
        hideBoot();
      } catch (e) {
        loadError.value = 'Не удалось загрузить данные заявки. Обновите страницу.';
        hideBoot();
        console.error(e);
      }
    });

    watch(scenarioKey, (key) => {
      const url = new URL(location.href);
      if (key === DEFAULT_SCENARIO) url.searchParams.delete('state');
      else url.searchParams.set('state', key);
      history.replaceState(null, '', url);
    });

    const scenario = computed(() => findScenario(scenarioKey.value));
    const steps = computed(() => stepStates(scenario.value));
    const payment = computed(() => PAYMENT_STATUSES[scenario.value.payment]);
    const pendingLabel = computed(() => PENDING_ITEM_LABELS[scenario.value.pending]);
    // Позиция ещё в работе (ждёт подбора / ищем у поставщиков) — показываем анимацию ожидания
    const isWaiting = computed(() => ['waiting', 'searching'].includes(scenario.value.pending));

    const check = computed(() => (order.value ? validateOrder(order.value) : { problems: [], sum: 0 }));

    // Позиции с учётом сценария: в сценарии «Заявка получена» предложений ещё нет.
    const items = computed(() => {
      if (!order.value) return [];
      return order.value.items.map((it) => {
        const offered = scenario.value.items === 'data' && it.status === 'matched';
        return { ...it, offered };
      });
    });

    const offeredItems = computed(() => items.value.filter((i) => i.offered));
    const pendingItems = computed(() => items.value.filter((i) => !i.offered));
    const pendingIds = computed(() => pendingItems.value.map((i) => i.id).join(', №'));
    const totalKopecks = computed(() => offeredItems.value.reduce((s, i) => s + i.lineTotalKopecks, 0));

    const invoiceAvailable = computed(() => scenario.value.invoice !== 'none');

    // Нижняя навигация: разделы страницы и подсветка текущего при прокрутке.
    const NAV = [
      { id: 'status', label: 'Статус', icon: 'status' },
      { id: 'items', label: 'Товары', icon: 'items' },
      { id: 'invoice', label: 'Счёт', icon: 'invoice' },
      { id: 'payer', label: 'Реквизиты', icon: 'payer' },
    ];
    const activeSection = ref('status');
    function navBadge(id) {
      if (id === 'status') return !!scenario.value.action;
      if (id === 'invoice') return scenario.value.payment === 'awaiting';
      return false;
    }
    function scrollToSection(id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'payer') payerOpen.value = true;
      if (id === 'items') itemsOpen.value = true;
      const bar = document.querySelector('.stepbar')?.offsetHeight || 0;
      const top = el.getBoundingClientRect().top + window.scrollY - bar - 12;
      window.scrollTo({ top, behavior: 'smooth' });
      activeSection.value = id;
      // Подсветить блок, к которому прокрутили, чтобы было видно, куда смотреть.
      const distance = Math.abs(window.scrollY - top);
      setTimeout(() => flash(el), Math.min(700, 150 + distance / 4));
      lockUntil = Date.now() + 900; // не перебивать выбор, пока идёт плавная прокрутка
    }
    let lockUntil = 0;
    function flash(el) {
      el.classList.remove('card--flash');
      void el.offsetWidth; // перезапуск анимации при повторном нажатии
      el.classList.add('card--flash');
      el.addEventListener('animationend', () => el.classList.remove('card--flash'), { once: true });
    }
    function updateActive() {
      if (Date.now() < lockUntil) return;
      // На широком экране правая колонка закреплена и видна всегда,
      // поэтому по прокрутке переключаем только разделы основной колонки.
      const wide = window.matchMedia('(min-width: 1021px)').matches;
      const sections = wide ? NAV.filter((n) => n.id === 'status' || n.id === 'items') : NAV;
      // Активный раздел — последний, чей верх прошёл треть экрана.
      const line = (document.querySelector('.stepbar')?.offsetHeight || 0) + window.innerHeight / 4;
      // Порядок блоков на телефоне отличается от порядка в разметке,
      // поэтому берём раздел, чей верх ближе всего сверху к линии.
      let current = sections[0].id;
      let best = -Infinity;
      for (const n of sections) {
        const top = document.getElementById(n.id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line && top > best) { best = top; current = n.id; }
      }
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
        // В самом низу страницы подсвечиваем последний видимый раздел.
        // В самом низу — самый нижний видимый раздел.
        let lowest = -Infinity;
        for (const n of sections) {
          const r = document.getElementById(n.id)?.getBoundingClientRect();
          if (r && r.top < window.innerHeight && r.bottom > 0 && r.top > lowest) { lowest = r.top; current = n.id; }
        }
      }
      activeSection.value = current;
    }
    onMounted(() => window.addEventListener('scroll', updateActive, { passive: true }));
    onBeforeUnmount(() => window.removeEventListener('scroll', updateActive));

    // Тема: светлая/тёмная. По умолчанию — как в системе; выбор пользователя запоминаем.
    const theme = ref(document.documentElement.getAttribute('data-theme') || 'light');
    function applyTheme(t) {
      theme.value = t;
      document.documentElement.setAttribute('data-theme', t);
    }
    function toggleTheme() {
      const next = theme.value === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('theme', next); } catch { /* хранилище недоступно */ }
    }
    const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)');
    systemDark?.addEventListener?.('change', (e) => {
      let saved = null;
      try { saved = localStorage.getItem('theme'); } catch { /* ignore */ }
      if (!saved) applyTheme(e.matches ? 'dark' : 'light');
    });

    // Копирование номера заявки в буфер обмена.
    const copied = ref(false);
    let copiedTimer = null;
    async function copyNumber() {
      const text = order.value.number;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Запасной вариант для старых браузеров и небезопасного контекста.
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      copied.value = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => { copied.value = false; }, 2000);
    }

    // Панель этапов: переключение состояний (демо).
    const scenarioIndex = computed(() => SCENARIOS.findIndex((x) => x.key === scenario.value.key));
    function shiftScenario(d) {
      const i = Math.min(SCENARIOS.length - 1, Math.max(0, scenarioIndex.value + d));
      scenarioKey.value = SCENARIOS[i].key;
    }
    function goStep(stepKey) {
      // У этапа «Согласование» два состояния: «нужно решение» и «ожидает оплаты». Повторное нажатие переключает их.
      if (stepKey === 'agreement' && scenarioKey.value === 'agreement') { scenarioKey.value = 'awaiting_payment'; return; }
      scenarioKey.value = SCENARIOS.find((x) => x.step === stepKey && !x.stepDone)?.key
        || SCENARIOS.find((x) => x.step === stepKey).key;
    }
    const stepCaption = computed(() => {
      const sc = scenario.value;
      if (sc.cancelled) return 'Заявка отменена';
      if (sc.payment === 'awaiting') return 'Согласовано · ждём оплату';
      const cur = steps.value.find((x) => x.state === 'current') || steps.value[steps.value.length - 1];
      if (cur.key === 'matching') return `${cur.title} · ${offeredItems.value.length} из ${items.value.length}`;
      if (cur.key === 'agreement') return `${cur.title} · нужно ваше решение`;
      return cur.title;
    });

    function go(key) {
      scenarioKey.value = key;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function onActionButton(btn) {
      if (btn.download) {
        document.getElementById('invoice-link')?.click();
        return;
      }
      if (btn.goTo) go(btn.goTo);
    }

    return {
      order, loadError, scenarioKey, scenario, steps, payment, pendingLabel,
      items, offeredItems, pendingItems, isWaiting, pendingIds, totalKopecks, check,
      invoiceAvailable, payerOpen, itemsOpen, SCENARIOS, INVOICE_URL,
      NAV, activeSection, scenarioIndex, shiftScenario, goStep, stepCaption, navBadge, scrollToSection, copied, copyNumber, theme, toggleTheme,
      formatMoney, formatQty, plural, go, onActionButton,
    };
  },
}).mount('#app');
