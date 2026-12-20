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
    text: 'Счёт появится после подбора товаров.',
  },
  unpaid: {
    title: 'Не оплачено', tone: 'muted',
    text: 'Счёт выставлен на подобранные позиции. Неподобранная позиция в него не входит: её стоимость выставим отдельно после подбора.',
  },
  awaiting: {
    title: 'Ожидает оплаты', tone: 'warning',
    text: 'Комплектацию начнём после поступления оплаты.',
  },
  paid: {
    title: 'Оплачено', tone: 'success',
    text: 'Оплата по счёту поступила.',
  },
  cancelled: {
    title: 'Оплата не требуется', tone: 'muted',
    text: 'Заявка отменена, счёт аннулирован.',
  },
};

// Как показывать неподобранную позицию в разных сценариях.
export const PENDING_ITEM_LABELS = {
  waiting:   { chip: 'Ожидает подбора',  text: 'Цена и срок появятся после подбора' },
  searching: { chip: 'Ищем у поставщиков', text: 'Цена и срок появятся после подбора' },
  decision:  { chip: 'Нужно ваше решение', text: 'Поставщик пока не найден' },
  separate:  { chip: 'Не входит в этот счёт', text: 'Подбираем отдельно, пришлём дополнительное предложение' },
  cancelled: { chip: 'Отменено', text: 'Заявка отменена' },
};

// mode позиций:
//   'none'    — ни одна позиция ещё не подобрана (видим только исходную заявку);
//   'data'    — позиции как в учебных данных (9 подобраны, 1 ожидает).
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
    lead: 'Менеджер получил ваш список из 10 позиций и начинает подбор у поставщиков.',
    next: 'Подберём товары, уточним цены и сроки отгрузки. Вы увидите предложение по каждой позиции на этой странице.',
    action: null,
  },
  {
    key: 'matching',
    label: 'Подбор: 9 из 10',
    hint: 'учебные данные',
    step: 'matching',
    payment: 'unpaid',
    items: 'data',
    pending: 'searching',
    invoice: 'final',
    headline: 'Подбираем товары: 9 из 10 готовы',
    lead: 'Девять позиций подобраны, цены и сроки известны. Для одной позиции ещё ищем подходящий товар у поставщиков.',
    next: 'Когда подберём последнюю позицию, попросим вас подтвердить заказ. Общая сумма заявки увеличится на её стоимость, счёт на неё выставим отдельно.',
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
    headline: 'Проверьте предложение и подтвердите заказ',
    lead: 'Девять позиций подобраны. Для позиции «Тройник DN160/110 45°» поставщик пока не найден.',
    next: 'После подтверждения выставим счёт к оплате. Комплектацию начнём после поступления оплаты.',
    action: {
      title: 'Нужно ваше решение',
      text: 'Подтвердить заказ из 9 подобранных позиций (позицию №10 подберём отдельно) или подождать, пока найдём её у поставщиков.',
      buttons: [
        { label: 'Подтвердить 9 позиций', primary: true, goTo: 'awaiting_payment' },
        { label: 'Подождать подбор', goTo: 'matching' },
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
    headline: 'Заказ подтверждён, ожидаем оплату',
    lead: 'Счёт на 9 позиций готов. Позицию №10 подбираем отдельно, она не входит в этот счёт.',
    next: 'После поступления оплаты начнём комплектацию. Сроки отгрузки считаются от даты оплаты.',
    action: {
      title: 'Оплатите счёт',
      text: 'Скачайте счёт и передайте его в бухгалтерию. Статус обновится, когда оплата поступит.',
      buttons: [{ label: 'Скачать счёт PDF', primary: true, download: true }],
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
    headline: 'Оплата получена, комплектуем заказ',
    lead: 'Собираем товары от поставщиков на складе.',
    next: 'Позиции со сроком 2–3 рабочих дня будут готовы раньше, со сроком 5–7 рабочих дней позже. Сообщим, когда заказ будет отгружен.',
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
    next: 'Проверьте количество и комплектность при получении.',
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
    lead: 'Все позиции этого заказа доставлены.',
    next: 'Предложение по позиции №10 придёт отдельно.',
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
    lead: 'Заявка отменена, счёт аннулирован.',
    next: 'Если нужно, создайте новую заявку или напишите менеджеру.',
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
