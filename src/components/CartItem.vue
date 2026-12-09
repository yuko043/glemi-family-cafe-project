<script setup>
defineProps({
  item: {
    type: Object,
    required: true,
  },
});

defineEmits(['increase', 'decrease', 'remove']);
</script>

<template>
  <div class="cart-item">
    <div class="cart-item-info">
      <h3>{{ item.name }}</h3>

      <p>{{ item.price }} грн за шт.</p>

      <div class="quantity-controls">
        <button type="button" @click="$emit('decrease', item.id)">−</button>

        <span>{{ item.quantity }}</span>

        <button type="button" @click="$emit('increase', item.id)">+</button>
      </div>
    </div>

    <div class="cart-item-price">
      <strong> {{ item.price * item.quantity }} грн </strong>

      <button
        type="button"
        class="remove-button"
        @click="$emit('remove', item.id)"
      >
        Видалити
      </button>
    </div>
  </div>
</template>
