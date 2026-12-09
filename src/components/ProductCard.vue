
<script setup>
defineProps({
  product: {
    type: Object,
    required: true
  }
})

defineEmits(['add-to-cart'])
</script>

<template>
  <article class="product-card">
    <div class="product-image">
      <img
        :src="`/images/${product.image}`"
        :alt="product.name"
      >
    </div>

    <div class="product-info">
      <span class="product-category">
        {{ product.category }}
      </span>

      <h3>{{ product.name }}</h3>

      <p>{{ product.description }}</p>

      <span class="product-volume">
        {{ product.volume }}
      </span>

      <div class="product-bottom">
        <strong>{{ product.price }} грн</strong>

        <button
          type="button"
          @click="$emit('add-to-cart', product)"
        >
          Додати +
        </button>
      </div>
    </div>
  </article>
</template>
