export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function serializeBook(book) {
  if (!book) return null;
  const b = typeof book.toObject === 'function' ? book.toObject() : book;
  const totalCopies = Number(b.totalCopies) || 0;
  const loansOut = Number(b.loansOut) || 0;
  return {
    id: b._id ? b._id.toString() : b.id,
    googleBookId: b.googleBookId,
    title: b.title || 'Untitled',
    authors: b.authors || [],
    description: b.description || '',
    categories: b.categories || [],
    publisher: b.publisher || '',
    publishedDate: b.publishedDate || '',
    pageCount: Number(b.pageCount) || 0,
    coverImageUrl: b.coverImageUrl || '',
    previewLink: b.previewLink || '',
    infoLink: b.infoLink || '',
    isbn: b.isbn || '',
    language: b.language || '',
    priceAmount: Number(b.priceAmount) || 0,
    priceCurrency: b.priceCurrency || 'USD',
    priceAvailable: Boolean(b.priceAvailable),
    saleAvailability: b.saleAvailability || '',
    averageRating: Number(b.averageRating) || 0,
    ratingsCount: Number(b.ratingsCount) || 0,
    totalCopies,
    loansOut,
    availableCopies: Math.max(0, totalCopies - loansOut),
    source: b.source || 'google',
  };
}

export function serializeBooking(booking, now = new Date()) {
  if (!booking) return null;
  const b = typeof booking.toObject === 'function' ? booking.toObject() : booking;
  const book = b.book ? serializeBook(b.book) : null;
  const due = b.dueDate ? new Date(b.dueDate) : null;
  const isOverdue = b.status === 'active' && due && due < now;
  const daysLeft = due ? Math.ceil((due - now) / 86400000) : null;
  return {
    id: b._id.toString(),
    bookId: book?.id || null,
    title: book?.title || 'Untitled',
    authors: book?.authors || [],
    coverImageUrl: book?.coverImageUrl || '',
    status: b.status,
    requestDate: b.requestDate,
    dueDate: b.dueDate,
    returnedAt: b.returnedAt,
    note: b.note || '',
    isOverdue: Boolean(isOverdue),
    daysLeft,
    book,
  };
}

export function serializeOrder(order) {
  if (!order) return null;
  const o = typeof order.toObject === 'function' ? order.toObject() : order;
  return {
    id: o._id.toString(),
    orderNumber: o.orderNumber,
    status: o.status,
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    total: o.total,
    currency: o.currency,
    placedAt: o.placedAt,
    items: (o.items || []).map((item) => ({
      id: item._id ? item._id.toString() : null,
      bookId: item.book ? item.book.toString() : null,
      title: item.title,
      authors: item.authors || [],
      coverImageUrl: item.coverImageUrl || '',
      unitPrice: item.unitPrice,
      currency: item.currency,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
  };
}