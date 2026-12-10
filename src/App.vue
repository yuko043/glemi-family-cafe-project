<script setup>
import { ref, computed, watch } from 'vue';
import { products } from './data/products';
import ProductCard from './components/ProductCard.vue';
import CartItem from './components/CartItem.vue';
import cafeLogo from './assets/cafe/лого.jpg';
import cafeInterior1 from './assets/cafe/інтер\'єр 1.jpg';
import cafeInterior2 from './assets/cafe/інтер\'єр 2.jpg';

// ПОШУК І ФІЛЬТРИ

const searchQuery = ref('');
const selectedCategory = ref('Усі');

const filteredProducts = computed(() => {
  return products.filter(p => {
    const nameMatch = p.name.toLowerCase()
      .includes(searchQuery.value.toLowerCase());

    const categoryMatch =
      selectedCategory.value === 'Усі' ||
      p.category === selectedCategory.value;

    return nameMatch && categoryMatch;
  });
});

// КОШИК

const cart = ref([]);

try {
  const saved = JSON.parse(localStorage.getItem('glemi-cart') || '[]');
  if (Array.isArray(saved)) cart.value = saved;
} catch (e) {
  console.error(e);
}

watch(cart, value => {
  localStorage.setItem('glemi-cart', JSON.stringify(value));
}, { deep: true });

const cartCount = computed(() =>
  cart.value.reduce((s, p) => s + p.quantity, 0)
);

const cartTotal = computed(() =>
  cart.value.reduce((s, p) => s + p.price * p.quantity, 0)
);

function addToCart(product) {
  const item = cart.value.find(p => p.id === product.id);

  if (item) item.quantity++;
  else cart.value.push({ ...product, quantity: 1 });
}

function increaseQuantity(id) {
  const item = cart.value.find(p => p.id === id);
  if (item) item.quantity++;
}

function decreaseQuantity(id) {
  const item = cart.value.find(p => p.id === id);

  if (item && item.quantity > 1) item.quantity--;
  else removeFromCart(id);
}

function removeFromCart(id) {
  cart.value = cart.value.filter(p => p.id !== id);
}

// БАЗА КЛІЄНТІВ

const customers = ref({});

function loadCustomers() {
  try {
    customers.value = JSON.parse(
      localStorage.getItem('glemi-customers') || '{}'
    );
  } catch {
    customers.value = {};
  }
}

function saveCustomers() {
  localStorage.setItem(
    'glemi-customers',
    JSON.stringify(customers.value)
  );
}

function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');

  if (digits.startsWith('380') && digits.length === 12) {
    return '+' + digits;
  }

  if (digits.startsWith('0') && digits.length === 10) {
    return '+38' + digits;
  }

  if (digits.startsWith('38') && digits.length === 12) {
    return '+' + digits;
  }

  return digits ? '+' + digits : '';
}

function getCustomer(phone) {
  const normalized = normalizePhone(phone);

  return Object.values(customers.value).find(
    c => normalizePhone(c.phone) === normalized
  ) || null;
}

function cashback(amount) {
  return Math.round(amount * 3) / 100;
}

// ОСОБИСТИЙ КАБІНЕТ

const showAccount = ref(false);
const accountPhoneInput = ref('');
const accountSearched = ref(false);
const accountCustomer = ref(null);

function openAccount() {
  loadCustomers();

  accountPhoneInput.value = customerPhone.value;
  accountCustomer.value = null;
  accountSearched.value = false;

  showAccount.value = true;
}

function closeAccount() {
  showAccount.value = false;
  accountCustomer.value = null;
  accountSearched.value = false;
}

function searchAccount() {
  loadCustomers();

  const phone = normalizePhone(accountPhoneInput.value);

  if (!/^\+380\d{9}$/.test(phone)) {
    alert('Введи правильний номер у форматі +380XXXXXXXXX');
    return;
  }

  accountCustomer.value = getCustomer(phone);
  accountSearched.value = true;
}

function logoutAccount() {
  accountCustomer.value = null;
  accountSearched.value = false;
  accountPhoneInput.value = '';
}

// ФОРМА ЗАМОВЛЕННЯ

const customerName = ref('');
const customerPhone = ref('');
const pickupDate = ref('');
const pickupTime = ref('');
const orderType = ref('У закладі');
const useBonuses = ref(false);

const today = new Date(
  Date.now() - new Date().getTimezoneOffset() * 60000
).toISOString().slice(0, 10);

const formCustomer = computed(() => {
  return customerPhone.value
    ? getCustomer(customerPhone.value)
    : null;
});

const availableBonuses = computed(() =>
  Number(formCustomer.value?.cashback || 0)
);

const bonusToUse = computed(() => {
  if (!useBonuses.value) return 0;

  return Math.min(availableBonuses.value, cartTotal.value);
});

const amountToPay = computed(() =>
  Math.max(0, cartTotal.value - bonusToUse.value)
);

const cashbackPreview = computed(() =>
  cashback(amountToPay.value)
);

// НОМЕР ЗАМОВЛЕННЯ

const orderNumber = ref(
  Number(localStorage.getItem('glemi-order-number') || 0)
);

const orderConfirmation = ref(null);

// ОФОРМЛЕННЯ ЗАМОВЛЕННЯ

function submitOrder() {
  if (!cart.value.length) return;

  const phone = normalizePhone(customerPhone.value);

  if (!/^\+380\d{9}$/.test(phone)) {
    alert('Перевір номер телефону!');
    return;
  }

  if (!customerName.value.trim()) {
    alert("Введи своє ім'я!");
    return;
  }

  if (!pickupDate.value || !pickupTime.value) {
    alert('Вкажи дату та час!');
    return;
  }

  if (pickupDate.value < today) {
    alert('Дата не може бути в минулому!');
    return;
  }

  loadCustomers();

  let customer = getCustomer(phone);

  if (!customer) {
    customer = {
      phone,
      name: customerName.value.trim(),
      cashback: 0,
      orders: [],
      createdAt: new Date().toISOString()
    };
  }

  const used = Math.min(
    Number(customer.cashback || 0),
    bonusToUse.value
  );

  const paid = Math.max(0, cartTotal.value - used);
  const earned = cashback(paid);

  customer.name = customerName.value.trim();
  customer.cashback = Math.round(
    (Number(customer.cashback || 0) - used + earned) * 100
  ) / 100;

  orderNumber.value++;

  localStorage.setItem(
    'glemi-order-number',
    orderNumber.value
  );

  const order = {
    number: `GLEMI-${String(orderNumber.value).padStart(3, '0')}`,
    name: customer.name,
    phone,
    date: pickupDate.value,
    time: pickupTime.value,
    type: orderType.value,
    items: cart.value.map(p => ({ ...p })),
    total: cartTotal.value,
    usedBonuses: used,
    paid,
    cashbackEarned: earned,
    createdAt: new Date().toISOString()
  };

  if (!Array.isArray(customer.orders)) {
    customer.orders = [];
  }

  customer.orders.unshift(order);

  customers.value[phone] = customer;
  saveCustomers();

  orderConfirmation.value = {
    ...order,
    balance: customer.cashback
  };

  if (
    accountCustomer.value &&
    normalizePhone(accountCustomer.value.phone) === phone
  ) {
    accountCustomer.value = { ...customer };
  }

  cart.value = [];
  customerName.value = '';
  customerPhone.value = '';
  pickupDate.value = '';
  pickupTime.value = '';
  orderType.value = 'У закладі';
  useBonuses.value = false;

  setTimeout(() => {
    document.querySelector('.order-success')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  }, 100);
}

function closeConfirmation() {
  orderConfirmation.value = null;
}
</script>

<template>
  <div class="site">

    <!-- ШАПКА -->
    <header class="header">
      <a href="#home" class="logo logo-brand" aria-label="GLEMI Family Cafe — на головну">
        <img :src="cafeLogo" alt="Логотип GLEMI Family Cafe" />
      </a>

      <nav>
        <a href="#home">Головна</a>
        <a href="#menu">Меню</a>
        <a href="#cart">Кошик</a>
      </nav>

      <div class="header-actions">
        <button
          type="button"
          class="account-button"
          @click="openAccount"
        >
          💛 Моя картка
        </button>

        <a href="#cart" class="cart-link">
          🛒 Кошик <span>{{ cartCount }}</span>
        </a>
      </div>
    </header>

    <!-- ГОЛОВНА -->
    <section id="home" class="hero">
      <div class="hero-content">
        <p class="hero-eyebrow">GLEMI FAMILY CAFE</p>
        <h1>Кава, затишок<br />і гарний настрій</h1>
        <p>Місце, де ароматна кава зустрічається з теплом і турботою.</p>
        <a href="#menu" class="main-button">Переглянути меню</a>
      </div>

      <div class="hero-photo-wrap">
        <img
          :src="cafeInterior1"
          alt="Інтер'єр кав'ярні GLEMI Family Cafe"
          class="hero-photo"
        />
        <span class="hero-photo-note">Твій затишний куточок GLEMI ☕</span>
      </div>
    </section>

    <!-- ПРО КАВ'ЯРНЮ -->
    <section class="cafe-story" aria-labelledby="cafe-story-title">
      <div class="cafe-story-copy">
        <p class="section-eyebrow">ТРОХИ ПРО НАС</p>
        <h2 id="cafe-story-title">Тут починаються маленькі моменти щастя</h2>
        <p>
          GLEMI Family Cafe — простір для зустрічей, смачної кави
          та неспішних розмов. Заходь на улюблений напій і
          залишайся заради атмосфери.
        </p>
        <a href="#menu" class="story-link">
          Обрати напій <span aria-hidden="true">→</span>
        </a>
      </div>

      <div class="cafe-gallery">
        <img
          :src="cafeInterior2"
          alt="Затишна зала GLEMI Family Cafe"
        />
      </div>
    </section>

    <!-- МЕНЮ -->
    <main id="menu" class="menu-section">
      <h2>Наше меню</h2>
      <p class="subtitle">Обирай улюблені напої GLEMI</p>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="Знайти напій..."
        class="search-input"
      />

      <div class="filters">
        <button
          v-for="category in ['Усі', 'Кава', 'Не кава']"
          :key="category"
          :class="{ active: selectedCategory === category }"
          @click="selectedCategory = category"
        >
          {{ category }}
        </button>
      </div>

      <p class="results">
        Знайдено товарів: {{ filteredProducts.length }}
      </p>

      <div v-if="filteredProducts.length" class="product-grid">
        <ProductCard
          v-for="product in filteredProducts"
          :key="product.id"
          :product="product"
          @add-to-cart="addToCart"
        />
      </div>

      <div v-else class="empty-message">
        <h3>Нічого не знайдено ☕</h3>
        <p>Спробуй змінити пошук або категорію.</p>
      </div>
    </main>

    <!-- КОШИК -->
    <section id="cart" class="cart-section">
      <h2>Твій кошик 🛒</h2>

      <div v-if="cart.length">
        <CartItem
          v-for="item in cart"
          :key="item.id"
          :item="item"
          @increase="increaseQuantity"
          @decrease="decreaseQuantity"
          @remove="removeFromCart"
        />

        <div class="total">
          <h3>Загальна сума:</h3>
          <strong>{{ cartTotal }} грн</strong>
        </div>

        <!-- ОФОРМЛЕННЯ -->
        <form class="order-form" @submit.prevent="submitOrder">
          <h2>Оформити замовлення</h2>
          <p>Залиш свої дані, і ми підготуємо каву до твого приходу ☕</p>

          <div class="form-group">
            <label for="customerName">Твоє ім'я</label>
            <input
              id="customerName"
              v-model.trim="customerName"
              type="text"
              placeholder="Як до тебе звертатися?"
              minlength="2"
              required
            />
          </div>

          <div class="form-group">
            <label for="customerPhone">Номер телефону</label>
            <input
              id="customerPhone"
              v-model="customerPhone"
              type="tel"
              placeholder="+380XXXXXXXXX"
              required
            />
          </div>

          <div v-if="formCustomer" class="loyalty-checkout">
            <h3>💛 Твоя картка GLEMI</h3>
            <p>
              Доступно бонусів:
              <strong>{{ availableBonuses.toFixed(2) }} грн</strong>
            </p>

            <label class="bonus-checkbox">
              <input
                v-model="useBonuses"
                type="checkbox"
                :disabled="availableBonuses <= 0"
              />
              Використати бонуси для оплати
            </label>
          </div>

          <div class="form-group">
            <label for="orderType">Як отримаєш замовлення?</label>
            <select id="orderType" v-model="orderType">
              <option value="У закладі">У закладі</option>
              <option value="З собою">З собою</option>
            </select>
          </div>

          <div class="form-group">
            <label for="pickupDate">Дата візиту</label>
            <input
              id="pickupDate"
              v-model="pickupDate"
              type="date"
              :min="today"
              required
            />
          </div>

          <div class="form-group">
            <label for="pickupTime">Час, коли прийдеш</label>
            <input
              id="pickupTime"
              v-model="pickupTime"
              type="time"
              required
            />
          </div>

          <div class="checkout-summary">
            <p>
              Сума замовлення:
              <strong>{{ cartTotal.toFixed(2) }} грн</strong>
            </p>

            <p v-if="bonusToUse">
              Використано бонусів:
              <strong>-{{ bonusToUse.toFixed(2) }} грн</strong>
            </p>

            <h3>До оплати: {{ amountToPay.toFixed(2) }} грн</h3>

            <p class="cashback-preview">
              ✨ Після замовлення отримаєш:
              +{{ cashbackPreview.toFixed(2) }} грн
            </p>
          </div>

          <button type="submit" class="order-button">
            Підтвердити замовлення
          </button>
        </form>
      </div>

      <div v-else class="empty-message">
        <h3>Кошик поки порожній 🛍️</h3>
        <p>Додай улюблений напій із нашого меню.</p>
      </div>

      <!-- ПІДТВЕРДЖЕННЯ -->
      <div v-if="orderConfirmation" class="order-success">
        <h2>Дякуємо за замовлення! 💛</h2>
        <p>Твоє замовлення успішно оформлено.</p>

        <div class="order-number">
          № {{ orderConfirmation.number }}
        </div>

        <p><strong>Ім'я:</strong> {{ orderConfirmation.name }}</p>
        <p><strong>Телефон:</strong> {{ orderConfirmation.phone }}</p>
        <p><strong>Дата:</strong> {{ orderConfirmation.date }}</p>
        <p><strong>Час:</strong> {{ orderConfirmation.time }}</p>
        <p><strong>Отримання:</strong> {{ orderConfirmation.type }}</p>

        <h3>Замовлені товари:</h3>
        <p v-for="item in orderConfirmation.items" :key="item.id">
          {{ item.name }} × {{ item.quantity }}
        </p>

        <p>Сума замовлення: {{ orderConfirmation.total }} грн</p>

        <p v-if="orderConfirmation.usedBonuses">
          Використано бонусів:
          {{ orderConfirmation.usedBonuses.toFixed(2) }} грн
        </p>

        <h3>До оплати: {{ orderConfirmation.paid.toFixed(2) }} грн</h3>

        <div class="cashback-result">
          <h3>🎁 Тобі нараховано кешбек!</h3>
          <strong>+{{ orderConfirmation.cashbackEarned.toFixed(2) }} грн</strong>
          <p>
            Твій новий баланс:
            {{ orderConfirmation.balance.toFixed(2) }} грн
          </p>
        </div>

        <div class="confirmation-actions">
          <button type="button" @click="closeConfirmation">
            Закрити
          </button>

          <button
            type="button"
            @click="closeConfirmation(); openAccount()"
          >
            Перейти до моєї картки
          </button>
        </div>
      </div>
    </section>

    <!-- ПІДВАЛ -->
    <footer>
      <h3>GLEMI Family Cafe</h3>
      <p>Кава, затишок і гарний настрій.</p>
    </footer>

    <!-- ОСОБИСТИЙ КАБІНЕТ -->
    <Teleport to="body">
      <div
        v-if="showAccount"
        class="glemi-modal-backdrop"
        @click.self="closeAccount"
      >
        <div class="glemi-modal">
          <button
            type="button"
            class="glemi-modal-close"
            @click="closeAccount"
          >
            ×
          </button>

          <div class="glemi-modal-heading">
            <h2>💛 GLEMI</h2>
            <p>Твоя особиста бонусна картка</p>
          </div>

          <!-- ПОШУК КАРТКИ -->
          <form
            class="glemi-login"
            @submit.prevent="searchAccount"
          >
            <label for="accountPhone">Номер телефону</label>
            <input
              id="accountPhone"
              v-model="accountPhoneInput"
              type="tel"
              placeholder="+380XXXXXXXXX"
              required
            />

            <button type="submit">
              Знайти мою картку
            </button>
          </form>

          <!-- НЕ ЗНАЙДЕНО -->
          <div
            v-if="accountSearched && !accountCustomer"
            class="glemi-account-message"
          >
            <h3>Картку не знайдено 😔</h3>
            <p>За цим номером ще немає оформлених замовлень.</p>
            <p>
              Оформи перше замовлення в GLEMI,
              щоб отримати бонусну картку.
            </p>
          </div>

          <!-- ПОЧАТКОВЕ ВІКНО -->
          <div
            v-if="!accountSearched"
            class="glemi-account-message"
          >
            <h3>Раді тебе бачити!</h3>
            <p>
              Введи номер телефону, який використовувався
              під час оформлення замовлення.
            </p>
            <p>
              Тут ти зможеш переглядати свої бонуси
              та історію покупок.
            </p>
          </div>

          <!-- ПРОФІЛЬ -->
          <div
            v-if="accountSearched && accountCustomer"
            class="glemi-profile"
          >
            <div class="glemi-profile-card">
              <h2>Вітаємо, {{ accountCustomer.name }}! 💛</h2>

              <p>
                <strong>Телефон:</strong>
                {{ accountCustomer.phone }}
              </p>

              <div class="glemi-balance">
                <span>Твій бонусний баланс</span>
                <strong>
                  {{ Number(accountCustomer.cashback || 0).toFixed(2) }} грн
                </strong>
              </div>

              <p>Кешбек: <strong>3%</strong> з кожного замовлення</p>
              <p>
                Усього замовлень:
                <strong>{{ accountCustomer.orders?.length || 0 }}</strong>
              </p>
            </div>

            <h2 class="glemi-history-title">
              Історія замовлень 📋
            </h2>

            <div
              v-if="accountCustomer.orders?.length"
              class="glemi-history"
            >
              <div
                v-for="order in accountCustomer.orders"
                :key="order.number"
                class="glemi-history-item"
              >
                <div class="glemi-history-header">
                  <strong>{{ order.number }}</strong>
                  <strong>{{ Number(order.paid).toFixed(2) }} грн</strong>
                </div>

                <p>{{ order.date }} о {{ order.time }}</p>
                <p>{{ order.type }}</p>

                <div class="glemi-history-products">
                  <p
                    v-for="item in order.items"
                    :key="item.id"
                  >
                    {{ item.name }} × {{ item.quantity }}
                  </p>
                </div>

                <p v-if="order.usedBonuses">
                  Використано бонусів:
                  {{ Number(order.usedBonuses).toFixed(2) }} грн
                </p>

                <p class="glemi-history-cashback">
                  Нараховано:
                  +{{ Number(order.cashbackEarned).toFixed(2) }} грн
                </p>
              </div>
            </div>

            <div v-else class="glemi-account-message">
              Історія замовлень поки порожня.
            </div>

            <button
              type="button"
              class="glemi-logout"
              @click="logoutAccount"
            >
              Вийти з картки
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
.header-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.account-button {
  background: #e0e9ad !important;
  color: #35180f !important;
  border: 1px solid #e0e9ad !important;
  border-radius: 30px !important;
  padding: 12px 20px !important;
  font-size: 16px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  font-family: inherit;
  transition: 0.2s;
}

.account-button:hover {
  background: #d1df91 !important;
  transform: translateY(-2px);
}

.glemi-modal-backdrop {
  position: fixed !important;
  inset: 0 !important;
  z-index: 999999 !important;
  background: rgba(25, 12, 9, 0.76);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  overflow-y: auto;
}

.glemi-modal {
  position: relative;
  background: #fffdf8;
  color: #35180f;
  width: 100%;
  max-width: 700px;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 26px;
  padding: 40px;
  box-sizing: border-box;
  box-shadow: 0 15px 60px rgba(0,0,0,0.3);
  font-family: inherit;
}

.glemi-modal-close {
  position: absolute;
  right: 20px;
  top: 18px;
  width: 48px;
  height: 48px;
  border: none;
  border-radius: 50%;
  background: #35180f;
  color: white;
  font-size: 32px;
  cursor: pointer;
}

.glemi-modal-heading {
  text-align: center;
  margin-bottom: 30px;
}

.glemi-modal-heading h2 {
  font-size: 38px;
  letter-spacing: 5px;
  margin: 10px 0;
}

.glemi-modal-heading p {
  color: #8b7b6c;
  font-size: 18px;
}

.glemi-login {
  background: #f3e9db;
  border-radius: 22px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 30px;
}

.glemi-login label {
  font-weight: 700;
  font-size: 17px;
}

.glemi-login input {
  width: 100%;
  box-sizing: border-box;
  padding: 17px;
  border-radius: 15px;
  border: 1px solid #d9cbbb;
  background: #e8f0ff;
  color: #35180f;
  font-size: 17px;
}

.glemi-login button {
  width: 100%;
  padding: 17px;
  background: #e0e9ad;
  color: #35180f;
  border: none;
  border-radius: 40px;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.glemi-login button:hover {
  background: #d1df91;
}

.glemi-account-message {
  background: #f3e9db;
  border-radius: 22px;
  padding: 28px;
  text-align: center;
  line-height: 1.7;
  font-size: 17px;
  margin-bottom: 20px;
}

.glemi-account-message h3 {
  margin-top: 0;
}

.glemi-profile-card {
  background: #f3e9db;
  padding: 25px;
  border-radius: 22px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}

.glemi-balance {
  background: #e9f0c9;
  padding: 22px;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 20px 0;
}

.glemi-balance strong {
  color: #637d36;
  font-size: 32px;
}

.glemi-history-title {
  margin-top: 30px;
}

.glemi-history-item {
  background: #f3e9db;
  padding: 22px;
  border-radius: 18px;
  margin-bottom: 16px;
  overflow-wrap: anywhere;
}

.glemi-history-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 18px;
}

.glemi-history-item p {
  line-height: 1.6;
}

.glemi-history-products {
  margin: 18px 0;
}

.glemi-history-cashback {
  color: #71873e;
  font-weight: 700;
}

.glemi-logout {
  width: 100%;
  padding: 17px;
  border: none;
  border-radius: 40px;
  background: #35180f;
  color: white;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
  margin-top: 20px;
}

@media (max-width: 600px) {
  .glemi-modal-backdrop {
    padding: 10px;
  }

  .glemi-modal {
    padding: 25px 17px;
    border-radius: 20px;
    max-height: 95vh;
  }

  .glemi-modal-heading h2 {
    font-size: 30px;
  }

  .glemi-login {
    padding: 18px;
  }

  .glemi-history-header {
    font-size: 15px;
  }

  .header-actions {
    width: 100%;
  }
}
</style>