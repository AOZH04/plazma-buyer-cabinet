// Модель статусов кабинета покупателя.
//
// Два независимых трека:
//   1) обработка заявки (что делает компания с заявкой);
//   2) оплата (что происходит с деньгами).
// Сценарий (scenario) — это снимок обоих треков плюс состояние позиций
// в конкретный момент. В прототипе сценарии переключаются демо-панелью,
// в реальной системе сценарий приходил бы с сервера.

export const PROCESS_STEPS = [
  { key: 'received',   title: 'Заявка получена' },
  { key: 'matching',   title: 'Подбор товаров' },
  { key: 'agreement',  title: 'Согласование' },
  { key: 'assembling', title: 'Комплектация' },
  { key: 'shipped',    title: 'Отгрузка' },
  { key: 'completed',  title: 'Заказ получен' },
];

export const PAYMENT_STATUSES = {
  not_invoiced: {
    title: 'Счёт ещё не выставлен', tone: 'muted',
    text: 'Счёт появится после подбора.',
  },
  unpaid: {
    title: 'Не оплачено', tone: 'muted',
    text: 'Счёт только на подобранные позиции. Остальные выставим отдельно.',
  },
  awaiting: {
    title: 'Ожидает оплаты', tone: 'warning',
    text: 'Комплектация начнётся после оплаты.',
  },
  paid: {
    title: 'Оплачено', tone: 'success',
    text: 'Оплата получена.',
  },
  cancelled: {
    title: 'Оплата не требуется', tone: 'muted',
    text: 'Оплачивать ничего не нужно.',
  },
};

// Как показывать неподобранную позицию в разных сценариях.
export const PENDING_ITEM_LABELS = {
  waiting:   { chip: 'Ждёт подбора', text: 'Цена и срок — после подбора' },
  searching: { chip: 'Ищем у поставщиков', text: 'Цена и срок — после подбора' },
  decision:  { chip: 'Нужно решение', text: 'Поставщик пока не найден' },
  separate:  { chip: 'Вне этого счёта', text: 'Пришлём отдельное предложение' },
  cancelled: { chip: 'Отменено', text: '' },
};

// mode позиций:
//   'none'    — ни одна позиция ещё не подобрана (видим только исходную заявку);
//   'data'    — позиции как в данных задания (9 подобраны, 1 ожидает).
export const SCENARIOS = [
  {
    key: 'received',
    label: 'Заявка получена',
    step: 'received',
    payment: 'not_invoiced',
    items: 'none',
    pending: 'waiting',
    invoice: 'none',
    headline: 'Заявка получена',
    lead: 'Менеджер начал подбор 10 позиций у поставщиков.',
    next: 'Цены и сроки по каждой позиции появятся здесь.',
    action: null,
  },
  {
    key: 'matching',
    label: 'Подбор: 9 из 10',
    hint: 'исходные данные',
    step: 'matching',
    payment: 'unpaid',
    items: 'data',
    pending: 'searching',
    invoice: 'final',
    headline: 'Подобрано 9 из 10 позиций',
    lead: 'Цены и сроки по 9 позициям готовы. Последнюю ищем у поставщиков.',
    next: 'После подбора попросим подтвердить заказ. Позицию №10 выставим отдельным счётом.',
    action: null,
  },
  {
    key: 'agreement',
    label: 'Нужно решение',
    step: 'agreement',
    payment: 'unpaid',
    items: 'data',
    pending: 'decision',
    invoice: 'final',
    headline: 'Подтвердите заказ',
    lead: 'Для позиции №10 «Тройник DN160/110 45°» поставщик пока не найден.',
    next: 'После подтверждения — оплата, затем комплектация.',
    action: {
      title: 'Нужно ваше решение',
      text: 'Подтвердить 9 позиций сейчас или дождаться подбора №10.',
      buttons: [
        { label: 'Подтвердить 9 позиций', primary: true, goTo: 'awaiting_payment' },
        { label: 'Ждать подбор', goTo: 'matching' },
      ],
    },
  },
  {
    key: 'awaiting_payment',
    label: 'Ожидает оплаты',
    step: 'agreement',
    stepDone: true,
    payment: 'awaiting',
    items: 'data',
    pending: 'separate',
    invoice: 'final',
    headline: 'Ожидаем оплату',
    lead: 'Заказ на 9 позиций подтверждён. Позицию №10 подбираем отдельно.',
    next: 'Комплектация начнётся после оплаты. Сроки отгрузки — от даты оплаты.',
    action: {
      title: 'Оплатите счёт',
      text: 'Статус обновится, когда оплата поступит.',
      buttons: [{ label: 'Скачать счёт', primary: true, download: true }],
    },
  },
  {
    key: 'assembling',
    label: 'Оплачено, комплектация',
    step: 'assembling',
    payment: 'paid',
    items: 'data',
    pending: 'separate',
    invoice: 'final',
    headline: 'Комплектуем заказ',
    lead: 'Оплата получена, собираем товары на складе.',
    next: 'Позиции 1–7 будут готовы через 2–3 рабочих дня, 8–9 — через 5–7.',
    action: null,
  },
  {
    key: 'shipped',
    label: 'Отгружено',
    step: 'shipped',
    payment: 'paid',
    items: 'data',
    pending: 'separate',
    invoice: 'final',
    headline: 'Заказ отгружен',
    lead: 'Товары переданы в доставку.',
    next: 'При получении проверьте количество и комплектность.',
    action: null,
  },
  {
    key: 'completed',
    label: 'Получено',
    step: 'completed',
    stepDone: true,
    payment: 'paid',
    items: 'data',
    pending: 'separate',
    invoice: 'final',
    headline: 'Заказ получен',
    lead: 'Все 9 позиций доставлены.',
    next: 'Предложение по позиции №10 пришлём отдельно.',
    action: null,
  },
  {
    key: 'cancelled',
    label: 'Отменена',
    step: null,
    cancelled: true,
    payment: 'cancelled',
    items: 'data',
    pending: 'cancelled',
    invoice: 'none',
    headline: 'Заявка отменена',
    lead: 'Обработка остановлена, счёт аннулирован.',
    next: 'Нужна новая заявка — напишите менеджеру.',
    action: null,
  },
];

export const DEFAULT_SCENARIO = 'matching';

export function findScenario(key) {
  return SCENARIOS.find((s) => s.key === key) || SCENARIOS.find((s) => s.key === DEFAULT_SCENARIO);
}

// Состояние каждого шага: done | current | upcoming
export function stepStates(scenario) {
  if (scenario.cancelled) {
    return PROCESS_STEPS.map((s) => ({ ...s, state: 'cancelled' }));
  }
  const idx = PROCESS_STEPS.findIndex((s) => s.key === scenario.step);
  return PROCESS_STEPS.map((s, i) => {
    let state = 'upcoming';
    if (i < idx || (i === idx && scenario.stepDone)) state = 'done';
    else if (i === idx) state = 'current';
    return { ...s, state };
  });
}
