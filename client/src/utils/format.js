export function formatPrice(book) {
  if (!book) return '';
  if (!book.priceAvailable) return 'Price not listed';
  if (Number(book.priceAmount) === 0) return 'Free';
  return `${book.priceCurrency || 'USD'} ${Number(book.priceAmount).toFixed(2)}`;
}

export function formatMoney(amount, currency = 'USD') {
  return `${currency} ${Number(amount).toFixed(2)}`;
}

export function availabilityLabel(book) {
  if (!book) return '';
  if (book.availableCopies > 0) {
    return `${book.availableCopies} of ${book.totalCopies} ${book.totalCopies === 1 ? 'copy' : 'copies'} available`;
  }
  return 'All copies on loan';
}

export function coverInitial(book) {
  return (book?.title?.trim()?.[0] || 'L').toUpperCase();
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}