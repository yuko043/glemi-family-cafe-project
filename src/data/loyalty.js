// СХОВИЩЕ КЛІЄНТІВ GLEMI

const STORAGE_KEY = 'glemi-customers';

// Нормалізація номера телефону
export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');

  if (digits.length === 12 && digits.startsWith('380')) {
    return '+' + digits;
  }

  if (digits.length === 10 && digits.startsWith('0')) {
    return '+38' + digits;
  }

  return '';
}

// Завантаження клієнтів
export function loadCustomers() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return {};

    const customers = JSON.parse(saved);

    if (
      !customers ||
      typeof customers !== 'object' ||
      Array.isArray(customers)
    ) {
      return {};
    }

    return customers;
  } catch (error) {
    console.error('Помилка завантаження клієнтів:', error);
    return {};
  }
}

// Збереження клієнтів
export function saveCustomers(customers) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(customers));
}

// Пошук або створення профілю
export function getOrCreateCustomer(customers, phone, name = '') {
  const normalizedPhone = normalizePhone(phone);

  if (!normalizedPhone) return null;

  if (!customers[normalizedPhone]) {
    customers[normalizedPhone] = {
      phone: normalizedPhone,
      name: name.trim(),
      cashback: 0,
      orders: [],
      createdAt: new Date().toISOString(),
    };
  } else if (name.trim()) {
    customers[normalizedPhone].name = name.trim();
  }

  return customers[normalizedPhone];
}

// Нарахування кешбеку 3%
export function calculateCashback(total) {
  return Math.round(total * 3) / 100;
}
